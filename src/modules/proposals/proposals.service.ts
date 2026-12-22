import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";

import { Proposal } from "./entities/proposal.entity";
import { Project } from "@/modules/projects/entities/project.entity";
import { User } from "@/modules/users/entities/user.entity";

import { CreateProposalDto } from "./dto/create-proposal.dto";
import { UpdateProposalStatusDto } from "./dto/update-proposal-status.dto";

// ADDED imports
import { ProposalStatusHistory } from "./entities/proposal-status-history.entity";
import { Engagement, EngagementStatus } from "@/modules/engagements/entities/engagement.entity";
import { ProjectType } from "@/modules/projects/enums/project-type.enum";
import { NotificationsService } from "@/modules/notifications/notifications.service";
import { NotificationType } from "@/modules/notifications/enums/notification-type.enum";

import { ProposalStatus } from "./enums/proposal-status.enum";
import { ProjectStatus } from "@/modules/projects/enums/project-status.enum";
import { Role } from "@/common/enums/role.enum";
import { AuthUser } from "@/common/interfaces/auth-user.interface";



@Injectable()
export class ProposalsService {
  constructor(
    private readonly dataSource: DataSource,
    @Optional()
    private readonly notificationsService?: NotificationsService,
  ) {}

  // Notifications never block the proposal state change itself.
  private async notify(
    input: Parameters<NotificationsService["createNotification"]>[0],
  ): Promise<void> {
    if (!this.notificationsService) return;
    try {
      await this.notificationsService.createNotification(input);
    } catch {
      // Non-blocking notification
    }
  }

  private async recordStatusChange(
  manager: EntityManager,
  proposal: Proposal,
  changedByUserId: string,
  fromStatus: ProposalStatus | null,
  toStatus: ProposalStatus,
  note: string | null = null,
): Promise<void> {
  const historyRepository = manager.getRepository(
    ProposalStatusHistory,
  );

  const history = historyRepository.create({
    proposal,
    changedBy: changedByUserId,
    fromStatus,
    toStatus,
    note,
  });

  await historyRepository.save(history);
}

 
  // AUTHORIZATION HELPERS
  private isAdmin(actor: AuthUser): boolean {
    return actor.roles.includes(Role.ADMIN);
  }

  private assertProjectOwner(
    project: Project,
    actor: AuthUser,
  ): void {
    if (
      !this.isAdmin(actor) &&
      project.client.id !== actor.id
    ) {
      throw new ForbiddenException(
        "You are not authorized to manage this project's proposals",
      );
    }
  }

  
  // RESPONSE MAPPER
  private mapProposal(proposal: Proposal, actor: AuthUser) {
    const isFreelancer =
      proposal.freelancer.id === actor.id;

    const isProjectOwner =
      proposal.project.client.id === actor.id;

    const canViewEmails =
      proposal.status === ProposalStatus.ACCEPTED &&
      (isFreelancer || isProjectOwner);

    return {
      id: proposal.id,
      coverLetter: proposal.coverLetter,
      proposedAmount: proposal.proposedAmount,
      // ADDED (before: not returned)
      proposedRate: proposal.proposedRate,
      status: proposal.status,
      createdAt: proposal.createdAt,
      updatedAt: proposal.updatedAt,

      project: {
        id: proposal.project.id,
        title: proposal.project.title,
        projectType: proposal.project.projectType,
        budgetMin: proposal.project.budgetMin,
        budgetMax: proposal.project.budgetMax,
        currency: proposal.project.currency,
        status: proposal.project.status,
        deadline: proposal.project.deadline,

        client: {
          id: proposal.project.client.id,
          fullName: proposal.project.client.fullName,
          ...(canViewEmails
            ? { email: proposal.project.client.email }
            : {}),
        },
      },

      freelancer: {
        id: proposal.freelancer.id,
        fullName: proposal.freelancer.fullName,
        ...(canViewEmails
          ? { email: proposal.freelancer.email }
          : {}),
      },
    };
  }

 
  // DATABASE RETRIEVAL HELPERS
  private async getProposalOrFail(
    proposalId: string,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<Proposal> {
    const proposal = await manager
      .getRepository(Proposal)
      .findOne({
        where: { id: proposalId },
        relations: {
          project: {
            client: true,
          },
          freelancer: true,
        },
      });

    if (!proposal) {
      throw new NotFoundException("Proposal not found");
    }

    return proposal;
  }

  // Ordinary project retrieval: no row lock.
  private async getProjectOrFail(
    projectId: string,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<Project> {
    const project = await manager
      .getRepository(Project)
      .findOne({
        where: { id: projectId },
        relations: {
          client: true,
        },
      });

    if (!project) {
      throw new NotFoundException("Project not found");
    }

    return project;
  }

  // Transactional project retrieval:
  // 1. Lock only the project row.
  // 2. Load the client relation separately.
  private async getProjectForUpdateOrFail(
    projectId: string,
    manager: EntityManager,
  ): Promise<Project> {
    const projectRepository = manager.getRepository(Project);

    const lockedProject = await projectRepository.findOne({
      where: { id: projectId },
      lock: {
        mode: "pessimistic_write",
      },
    });

    if (!lockedProject) {
      throw new NotFoundException("Project not found");
    }

    return this.getProjectOrFail(projectId, manager);
  }

  // 1. SUBMIT PROPOSAL
  async create(
    projectId: string,
    dto: CreateProposalDto,
    actor: AuthUser,
  ) {
    const saved = await this.dataSource.transaction(async (manager) => {
      const userRepository = manager.getRepository(User);
      const projectRepository = manager.getRepository(Project);
      const proposalRepository = manager.getRepository(Proposal);

      const freelancer = await userRepository.findOne({
        where: { id: actor.id },
      });

      if (!freelancer || !freelancer.isActive) {
        throw new ForbiddenException(
          "Your account is not active",
        );
      }

      if (freelancer.role !== Role.JOB_SEEKER) {
        throw new ForbiddenException(
          "Only job seekers can submit proposals",
        );
      }

      const project = await projectRepository.findOne({
        where: { id: projectId },
        relations: {
          client: true,
        },
      });

      if (!project) {
        throw new NotFoundException("Project not found");
      }

      if (project.client.id === actor.id) {
        throw new ForbiddenException(
          "You cannot submit a proposal to your own project",
        );
      }

      if (project.status !== ProjectStatus.OPEN) {
        throw new BadRequestException(
          "Proposals can only be submitted to open projects",
        );
      }

      // ADDED (before: no rate check): rate must match the project's pricing type
      if (project.projectType === ProjectType.HOURLY && !dto.proposedRate) {
        throw new BadRequestException(
          "Hourly projects require a proposedRate",
        );
      }
      if (project.projectType === ProjectType.FIXED_PRICE && dto.proposedRate) {
        throw new BadRequestException(
          "Fixed-price projects cannot have a proposedRate",
        );
      }

      const existingProposal = await proposalRepository.findOne({
        where: {
          project: { id: projectId },
          freelancer: { id: actor.id },
          // BEFORE: ProposalStatus.PENDING → AFTER: SUBMITTED
          status: ProposalStatus.SUBMITTED,
        },
      });

      if (existingProposal) {
        throw new ConflictException(
          "You already have a pending proposal for this project",
        );
      }

      const proposal = proposalRepository.create({
        project,
        freelancer,
        coverLetter: dto.coverLetter,
        proposedAmount: dto.proposedAmount.toFixed(2),
        // ADDED (before: no proposedRate)
        proposedRate: dto.proposedRate?.toFixed(2) ?? null,
        // BEFORE: ProposalStatus.PENDING → AFTER: SUBMITTED
        status: ProposalStatus.SUBMITTED,
      });

      const savedProposal = await proposalRepository.save(proposal);

      await this.recordStatusChange(
        manager,
        savedProposal,
        actor.id,
        null,
        ProposalStatus.SUBMITTED,
        "Proposal submitted",
      );

      const result = await this.getProposalOrFail(
        savedProposal.id,
        manager,
      );

      return { proposal: result, mapped: this.mapProposal(result, actor) };
    });

    await this.notify({
      userId: saved.proposal.project.client.id,
      type: NotificationType.PROPOSAL_SUBMITTED,
      title: "New proposal received",
      body: `A freelancer submitted a proposal for "${saved.proposal.project.title}".`,
      referenceType: "PROPOSAL",
      referenceId: saved.proposal.id,
    });

    return saved.mapped;
  }

  
  // 2. GET MY PROPOSALS
  async findMine(actor: AuthUser) {
    const proposals = await this.dataSource
      .getRepository(Proposal)
      .find({
        where: {
          freelancer: { id: actor.id },
        },
        relations: {
          project: {
            client: true,
          },
          freelancer: true,
        },
        order: {
          createdAt: "DESC",
        },
      });

    return proposals.map((proposal) =>
      this.mapProposal(proposal, actor),
    );
  }


  // 3. GET SINGLE PROPOSAL
  async findOne(
    proposalId: string,
    actor: AuthUser,
  ) {
    const proposal = await this.getProposalOrFail(proposalId);

    const isFreelancer =
      proposal.freelancer.id === actor.id;

    const isProjectOwner =
      proposal.project.client.id === actor.id;

    if (
      !this.isAdmin(actor) &&
      !isFreelancer &&
      !isProjectOwner
    ) {
      throw new ForbiddenException(
        "You are not authorized to view this proposal",
      );
    }

    return this.mapProposal(proposal, actor);
  }

 
  // 4. GET ALL PROPOSALS FOR A PROJECT
  async findByProject(
    projectId: string,
    actor: AuthUser,
  ) {
    const project = await this.getProjectOrFail(projectId);

    this.assertProjectOwner(project, actor);

    const proposals = await this.dataSource
      .getRepository(Proposal)
      .find({
        where: {
          project: { id: projectId },
        },
        relations: {
          project: {
            client: true,
          },
          freelancer: true,
        },
        order: {
          createdAt: "DESC",
        },
      });

    return proposals.map((proposal) =>
      this.mapProposal(proposal, actor),
    );
  }


  // 5. WITHDRAW PROPOSAL
  async withdraw(
    proposalId: string,
    actor: AuthUser,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const proposal = await this.getProposalOrFail(
        proposalId,
        manager,
      );

      if (proposal.freelancer.id !== actor.id) {
        throw new ForbiddenException(
          "You can only withdraw your own proposals",
        );
      }

      // BEFORE: ProposalStatus.PENDING → AFTER: SUBMITTED
      if (proposal.status !== ProposalStatus.SUBMITTED) {
        throw new BadRequestException(
          "Only submitted proposals can be withdrawn",
        );
      }

      proposal.status = ProposalStatus.WITHDRAWN;

      await manager.getRepository(Proposal).save(proposal);

      await this.recordStatusChange(
        manager,
        proposal,
        actor.id,
        ProposalStatus.SUBMITTED,
        ProposalStatus.WITHDRAWN,
        "Proposal withdrawn",
      );

      const result = await this.getProposalOrFail(
        proposalId,
        manager,
      );

      return this.mapProposal(result, actor);
    });
  }

  
  // 6. ACCEPT PROPOSAL
  // BEFORE: 3 params — AFTER: added optional agreedTerms (UC-13)
  async accept(
    projectId: string,
    proposalId: string,
    actor: AuthUser,
    agreedTerms?: string,
  ) {
    const accepted = await this.dataSource.transaction(async (manager) => {
      // Lock the project row without joining its client relation.
      const project = await this.getProjectForUpdateOrFail(
        projectId,
        manager,
      );

      this.assertProjectOwner(project, actor);

      if (project.status !== ProjectStatus.OPEN) {
        throw new BadRequestException(
          "Only open projects can accept proposals",
        );
      }

      const proposal = await this.getProposalOrFail(
        proposalId,
        manager,
      );

      if (proposal.project.id !== projectId) {
        throw new BadRequestException(
          "This proposal does not belong to the specified project",
        );
      }

      // BEFORE: ProposalStatus.PENDING → AFTER: SUBMITTED
      if (proposal.status !== ProposalStatus.SUBMITTED) {
        throw new BadRequestException(
          "Only submitted proposals can be accepted",
        );
      }

      proposal.status = ProposalStatus.ACCEPTED;
      project.status = ProjectStatus.IN_PROGRESS;

      await manager.getRepository(Proposal).save(proposal);

      await this.recordStatusChange(
        manager,
        proposal,
        actor.id,
        ProposalStatus.SUBMITTED,
        ProposalStatus.ACCEPTED,
        "Proposal accepted by project owner",
      );

      await manager.getRepository(Project).save(project);

      // ADDED (before: no engagement was created on acceptance)
      const engagement = await manager.getRepository(Engagement).save(
        manager.getRepository(Engagement).create({
          project,
          proposalId: proposal.id,
          clientUserId: project.client.id,
          freelancerUserId: proposal.freelancer.id,
          status: EngagementStatus.ACTIVE,
          agreedTerms: agreedTerms ?? null,
          startedAt: new Date(),
          completedAt: null,
        }),
      );

      // A project is hired once: every other open bid is declined with history.
      const otherProposals = await manager.getRepository(Proposal).find({
        where: {
          project: { id: projectId },
          status: ProposalStatus.SUBMITTED,
        },
        relations: { freelancer: true },
      });
      const declined: Proposal[] = [];
      for (const other of otherProposals) {
        if (other.id === proposalId) continue;
        other.status = ProposalStatus.DECLINED;
        await manager.getRepository(Proposal).save(other);
        await this.recordStatusChange(
          manager,
          other,
          actor.id,
          ProposalStatus.SUBMITTED,
          ProposalStatus.DECLINED,
          "Project filled",
        );
        declined.push(other);
      }

      const result = await this.getProposalOrFail(
        proposalId,
        manager,
      );

      return {
        proposal: result,
        engagement,
        declined,
        mapped: this.mapProposal(result, actor),
      };
    });

    await this.notify({
      userId: accepted.proposal.freelancer.id,
      type: NotificationType.ENGAGEMENT_CREATED,
      title: "Your proposal was accepted",
      body: `You were hired for "${accepted.proposal.project.title}". The engagement is ready.`,
      referenceType: "ENGAGEMENT",
      referenceId: accepted.engagement.id,
    });

    for (const proposal of accepted.declined) {
      await this.notify({
        userId: proposal.freelancer.id,
        type: NotificationType.PROPOSAL_STATUS_CHANGED,
        title: "Proposal declined",
        body: `The project "${accepted.proposal.project.title}" has been filled.`,
        referenceType: "PROPOSAL",
        referenceId: proposal.id,
      });
    }

    return accepted.mapped;
  }


  // 7. REJECT PROPOSAL
  async reject(
    projectId: string,
    proposalId: string,
    actor: AuthUser,
  ) {
    const declined = await this.dataSource.transaction(async (manager) => {
      const project = await this.getProjectOrFail(
        projectId,
        manager,
      );

      this.assertProjectOwner(project, actor);

      const proposal = await this.getProposalOrFail(
        proposalId,
        manager,
      );

      if (proposal.project.id !== projectId) {
        throw new BadRequestException(
          "This proposal does not belong to the specified project",
        );
      }

      // BEFORE: ProposalStatus.PENDING → AFTER: SUBMITTED
      if (proposal.status !== ProposalStatus.SUBMITTED) {
        throw new BadRequestException(
          "Only submitted proposals can be declined",
        );
      }

      // BEFORE: ProposalStatus.REJECTED → AFTER: DECLINED
      proposal.status = ProposalStatus.DECLINED;

      await manager.getRepository(Proposal).save(proposal);

      await this.recordStatusChange(
        manager,
        proposal,
        actor.id,
        ProposalStatus.SUBMITTED,
        ProposalStatus.DECLINED,
        "Proposal declined",
      );

      const result = await this.getProposalOrFail(
        proposalId,
        manager,
      );

      return { proposal: result, mapped: this.mapProposal(result, actor) };
    });

    await this.notify({
      userId: declined.proposal.freelancer.id,
      type: NotificationType.PROPOSAL_STATUS_CHANGED,
      title: "Proposal declined",
      body: `Your proposal for "${declined.proposal.project.title}" was declined.`,
      referenceType: "PROPOSAL",
      referenceId: declined.proposal.id,
    });

    return declined.mapped;
  }

  // ADDED (before: only accept/reject/withdraw as separate methods)
  // report 5.2: PATCH /proposals/:id/status
  async updateStatus(
    proposalId: string,
    dto: UpdateProposalStatusDto,
    actor: AuthUser,
  ) {
    const proposal = await this.getProposalOrFail(proposalId);

    switch (dto.status) {
      case ProposalStatus.ACCEPTED:
        return this.accept(
          proposal.project.id,
          proposalId,
          actor,
          dto.agreedTerms,
        );
      case ProposalStatus.DECLINED:
        return this.reject(proposal.project.id, proposalId, actor);
      case ProposalStatus.WITHDRAWN:
        return this.withdraw(proposalId, actor);
      default:
        throw new BadRequestException("Unsupported status transition");
    }
  }
}
