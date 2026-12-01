import { ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Organization } from "./entities/organization.entity";
import { DataSource, Repository } from "typeorm";
import {
  MembershipRole,
  OrganizationMembership,
} from "./entities/organization-membership.entity";
import { CreateOrganizationDto } from "./dto/create-organization.dto";
import { UpdateOrganizationDto } from "./dto/update-organization.dto";
import { AddMemberDto } from "./dto/add-member.dto";
import {
  OrganizationVerificationRequest,
  VerificationStatus,
} from "./entities/organization-verification-request.entity";
import { User } from "../users/entities/user.entity";
import { UsersService } from "../users/users.service";
import { Role } from "@/src/common/enums/role.enum";

@Injectable()
export class OrganizationsService {
  constructor(
    @InjectRepository(Organization)
    private readonly orgRepository: Repository<Organization>,

    @InjectRepository(OrganizationMembership)
    private readonly membershipRepository: Repository<OrganizationMembership>,

    @InjectRepository(OrganizationVerificationRequest)
    private readonly verificationRepository: Repository<OrganizationVerificationRequest>,

    private readonly usersService: UsersService,

    private readonly dataSource: DataSource,
  ) {}

  async create(createOrgDto: CreateOrganizationDto, userId: string) {
    return await this.dataSource.transaction(async (manager) => {
      const org = manager.create(Organization, createOrgDto);
      await manager.save(org);

      const membership = manager.create(OrganizationMembership, {
        userId: userId,
        organizationId: org.id,
        role: MembershipRole.OWNER,
      });
      await manager.save(membership);

      await manager.update(User,userId, { role: Role.EMPLOYER });

      return org;
    });
  }

  async findAll(page: number=1, limit: number=10) {
    const skip = (page - 1) * limit;
    const [data, total] = await this.orgRepository.findAndCount({
      skip: skip,
      take: limit,
      order: { createdAt: "DESC" },
    });
    return { data, total, page, limit };
  }

  async findOne(id: string) {
    const org = await this.orgRepository.findOne({ where: {id} });
    if (!org) {
      throw new NotFoundException(`Organiztion with ID ${id} not found`);
    }
    return org;
  }

  async update(id: string, updateOrgDto: UpdateOrganizationDto, userId: string, userRoles: string[]) {
    const org = await this.findOne(id);
    const isAdmin = userRoles.includes(Role.ADMIN);
    const isOwner = await this.isOrgOwner(userId, id);
    if (!isAdmin && !isOwner) {
      throw new ForbiddenException(`You do not have permission to update this organization`);
    }
    Object.assign(org, updateOrgDto);
    return await this.orgRepository.save(org);
  }

  async verify(id: string) {
    const org = await this.findOne(id);
    if (!org.isVerified) {
      org.isVerified = true;
      await this.orgRepository.save(org);
    }

    const latestRequest = await this.verificationRepository.findOne({
      where: {
        organizationId: id,
        status: VerificationStatus.PENDING,
      },
      order: { createdAt: "DESC" },
    });
    if (latestRequest) {
      latestRequest.status = VerificationStatus.APPROVED;
      await this.verificationRepository.save(latestRequest);
    }

    return org;
  }

  async remove(id: string, userId: string, userRoles: string[]) {
    const org = await this.findOne(id);
    const isAdmin = userRoles.includes(Role.ADMIN);
    const isOwner = await this.isOrgOwner(userId, id);
    if (!isAdmin && !isOwner) {
      throw new ForbiddenException(`You do not have permission to remove this organization`);
    }
    await this.orgRepository.remove(org);
    return {
      message: `Organization with ID ${id} has been removed successfully`,
    };
  }

  async addMember(
    id: string,
    dto: AddMemberDto,
    actorId: string,
    actorRoles: string[],
  ) {
    await this.findOne(id);

    const isAdmin = actorRoles.includes(Role.ADMIN);
    const isOwner = await this.isOrgOwner(actorId, id);
    if (!isAdmin && !isOwner) {
      throw new ForbiddenException(
        `You do not have permission to add members to this organization`,
      );
    }

    await this.usersService.findByIdOrThrow(dto.userId);

    const existingMembership = await this.membershipRepository.findOne({
      where: {
        userId: dto.userId,
        organizationId: id,
      },
    });
    if (existingMembership) {
      throw new ConflictException(
        `User is already a member of this organization`,
      );
    }

    const membership = this.membershipRepository.create({
      userId: dto.userId,
      organizationId: id,
      role: MembershipRole.MEMBER,
    });

    let saved: OrganizationMembership;
    try {
      saved = await this.membershipRepository.save(membership);
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "23505"
      ) {
        throw new ConflictException(
          `User is already a member of this organization`,
        );
      }
      throw error;
    }

    return {
      message: "Member added successfully",
      membership: {
        id: saved.id,
        userId: saved.userId,
        organizationId: saved.organizationId,
        role: saved.role,
        createdAt: saved.createdAt,
      },
    };
  }

  async removeMember(
    id: string,
    userId: string,
    actorId: string,
    actorRoles: string[],
  ) {
    await this.findOne(id);

    const isAdmin = actorRoles.includes(Role.ADMIN);
    const isOwner = await this.isOrgOwner(actorId, id);
    if (!isAdmin && !isOwner) {
      throw new ForbiddenException(
        `You do not have permission to remove members from this organization`,
      );
    }

    const membership = await this.membershipRepository.findOne({
      where: {
        userId: userId,
        organizationId: id,
      },
    });
    if (!membership) {
      throw new NotFoundException(`Membership not found`);
    }

    if (membership.role === MembershipRole.OWNER && !isAdmin) {
      throw new ForbiddenException(
        `Only an administrator can remove an organization owner`,
      );
    }

    await this.membershipRepository.delete(membership.id);

    return {
      message: "Member removed successfully",
      membership: {
        id: membership.id,
        userId: membership.userId,
        organizationId: membership.organizationId,
        role: membership.role,
      },
    };
  }

  async requestVerification(
    id: string,
    actorId: string,
    actorRoles: string[],
  ) {
    await this.findOne(id);

    const isAdmin = actorRoles.includes(Role.ADMIN);
    const isOwner = await this.isOrgOwner(actorId, id);
    if (!isAdmin && !isOwner) {
      throw new ForbiddenException(
        `You do not have permission to request verification for this organization`,
      );
    }

    const pendingRequest = await this.verificationRepository.findOne({
      where: {
        organizationId: id,
        status: VerificationStatus.PENDING,
      },
    });
    if (pendingRequest) {
      throw new ConflictException(
        `A verification request is already pending for this organization`,
      );
    }

    const verificationRequest = this.verificationRepository.create({
      organizationId: id,
      requestedById: actorId,
      status: VerificationStatus.PENDING,
    });

    return await this.verificationRepository.save(verificationRequest);
  }

  async getVerification(
    id: string,
    actorId: string,
    actorRoles: string[],
  ) {
    await this.findOne(id);

    const isAdmin = actorRoles.includes(Role.ADMIN);
    const isOwner = await this.isOrgOwner(actorId, id);
    if (!isAdmin && !isOwner) {
      throw new ForbiddenException(
        `You do not have permission to view verification requests for this organization`,
      );
    }

    const verificationRequest = await this.verificationRepository.findOne({
      where: { organizationId: id },
      order: { createdAt: "DESC" },
    });
    if (!verificationRequest) {
      throw new NotFoundException(
        `No verification request found for this organization`,
      );
    }

    return verificationRequest;
  }

  async isOrgOwner(userId: string, orgId: string): Promise<boolean> {
    const membership = await this.membershipRepository.findOne({
      where: {
        userId: userId,
        organizationId: orgId,
        role: MembershipRole.OWNER,
      }
    })
    if(membership===null) {
        return false;
    }
    else{
        return true;
    }
  }
}
