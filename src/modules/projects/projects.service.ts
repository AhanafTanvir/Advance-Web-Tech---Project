
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";

import { Project } from "./entities/project.entity";
import { ProjectSkill } from "./entities/project-skill.entity";
import { Skill } from "@/modules/profiles/entities/skill.entity";
import { User } from "@/modules/users/entities/user.entity";

import { CreateProjectDto } from "./dto/create-project.dto";
import { UpdateProjectDto } from "./dto/update-project.dto";

import { ProjectStatus } from "./enums/project-status.enum";
import { ProjectType } from "./enums/project-type.enum";

import { Role } from "@/common/enums/role.enum";
import { AuthUser } from "@/common/interfaces/auth-user.interface";

export interface ProjectQuery {
  q?: string;
  pricingType?: string;
  minBudget?: string;
  maxBudget?: string;
  page?: string;
  limit?: string;
  status?: string;
}

@Injectable()
export class ProjectsService {
  constructor(private readonly dataSource: DataSource) {}

  private assertCanManage(project: Project, actor: AuthUser): void {
    const isAdmin = actor.roles.includes(Role.ADMIN);
    const isOwner = project.client.id === actor.id;

    if (!isAdmin && !isOwner) {
      throw new ForbiddenException(
        "You are not authorized to manage this project",
      );
    }
  }

  private async getProjectOrFail(
    projectId: string,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<Project> {
    const project = await manager.getRepository(Project).findOne({
      where: { id: projectId },
      relations: {
        client: true,
        projectSkills: {
          skill: true,
        },
      },
    });

    if (!project) {
      throw new NotFoundException("Project not found");
    }

    return project;
  }

  // 1. CREATE PROJECT
  async create(
    clientId: string,
    dto: CreateProjectDto,
  ): Promise<Project> {
    return this.dataSource.transaction(async (manager) => {
      const userRepository = manager.getRepository(User);
      const projectRepository = manager.getRepository(Project);
      const projectSkillRepository = manager.getRepository(ProjectSkill);
      const skillRepository = manager.getRepository(Skill);

      const client = await userRepository.findOne({
        where: { id: clientId },
      });

      if (!client) {
        throw new NotFoundException("Client account not found");
      }

      if (
        dto.budgetMin !== undefined &&
        dto.budgetMax !== undefined &&
        dto.budgetMin > dto.budgetMax
      ) {
        throw new BadRequestException(
          "Minimum budget cannot exceed maximum budget",
        );
      }

      let skills: Skill[] = [];

      if (dto.skillIds?.length) {
        skills = await skillRepository.findByIds(dto.skillIds);

        if (skills.length !== dto.skillIds.length) {
          throw new BadRequestException(
            "One or more provided skill IDs do not exist",
          );
        }
      }

      const project = projectRepository.create({
        client,
        title: dto.title,
        description: dto.description,
        projectType: dto.projectType,
        budgetMin: dto.budgetMin?.toString() ?? null,
        budgetMax: dto.budgetMax?.toString() ?? null,
        currency: dto.currency ?? "BDT",
        deadline: dto.deadline ?? null,
      });

      const savedProject = await projectRepository.save(project);

      if (skills.length > 0) {
        const projectSkills = skills.map((skill) =>
          projectSkillRepository.create({
            project: savedProject,
            skill,
          }),
        );

        await projectSkillRepository.save(projectSkills);
      }

      return this.getProjectOrFail(savedProject.id, manager);
    });
  }

  // 2. GET ALL PROJECTS
  async findAll(query: ProjectQuery) {
    const page = query.page === undefined ? 1 : Number(query.page);
    const limit = query.limit === undefined ? 10 : Number(query.limit);

    if (!Number.isInteger(page) || page < 1) {
      throw new BadRequestException(
        "Page must be a positive integer",
      );
    }

    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException(
        "Limit must be an integer between 1 and 100",
      );
    }

    const queryBuilder = this.dataSource
      .getRepository(Project)
      .createQueryBuilder("project")
      .leftJoinAndSelect("project.client", "client")
      .leftJoinAndSelect("project.projectSkills", "projectSkill")
      .leftJoinAndSelect("projectSkill.skill", "skill");

    if (query.status !== undefined) {
      if (
        !Object.values(ProjectStatus).includes(
          query.status as ProjectStatus,
        )
      ) {
        throw new BadRequestException("Invalid project status");
      }

      queryBuilder.andWhere("project.status = :status", {
        status: query.status,
      });
    }

    if (query.pricingType !== undefined) {
      if (
        !Object.values(ProjectType).includes(
          query.pricingType as ProjectType,
        )
      ) {
        throw new BadRequestException("Invalid pricing type");
      }

      queryBuilder.andWhere(
        "project.projectType = :pricingType",
        { pricingType: query.pricingType },
      );
    }

    if (query.q?.trim()) {
      queryBuilder.andWhere(
        "(project.title ILIKE :q OR project.description ILIKE :q)",
        { q: `%${query.q.trim()}%` },
      );
    }

    if (query.minBudget !== undefined) {
      const minBudget = Number(query.minBudget);

      if (!Number.isFinite(minBudget) || minBudget < 0) {
        throw new BadRequestException(
          "minBudget must be a non-negative number",
        );
      }

      queryBuilder.andWhere(
        "project.budgetMax IS NOT NULL AND project.budgetMax >= :minBudget",
        { minBudget },
      );
    }

    if (query.maxBudget !== undefined) {
      const maxBudget = Number(query.maxBudget);

      if (!Number.isFinite(maxBudget) || maxBudget < 0) {
        throw new BadRequestException(
          "maxBudget must be a non-negative number",
        );
      }

      queryBuilder.andWhere(
        "(project.budgetMin IS NULL OR project.budgetMin <= :maxBudget)",
        { maxBudget },
      );
    }

    if (
      query.minBudget !== undefined &&
      query.maxBudget !== undefined &&
      Number(query.minBudget) > Number(query.maxBudget)
    ) {
      throw new BadRequestException(
        "minBudget cannot exceed maxBudget",
      );
    }

    queryBuilder
      .orderBy("project.createdAt", "DESC")
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await queryBuilder.getManyAndCount();

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // 3. GET SINGLE PROJECT
  async findOne(projectId: string): Promise<Project> {
    return this.getProjectOrFail(projectId);
  }

  // 4. UPDATE PROJECT
  async update(
    projectId: string,
    dto: UpdateProjectDto,
    actor: AuthUser,
  ): Promise<Project> {
    return this.dataSource.transaction(async (manager) => {
      const project = await this.getProjectOrFail(projectId, manager);

      this.assertCanManage(project, actor);

      const minBudget =
        dto.budgetMin !== undefined
          ? dto.budgetMin
          : project.budgetMin === null
            ? null
            : Number(project.budgetMin);

      const maxBudget =
        dto.budgetMax !== undefined
          ? dto.budgetMax
          : project.budgetMax === null
            ? null
            : Number(project.budgetMax);

      if (
        minBudget !== null &&
        maxBudget !== null &&
        minBudget > maxBudget
      ) {
        throw new BadRequestException(
          "Minimum budget cannot exceed maximum budget",
        );
      }

      if (dto.title !== undefined) project.title = dto.title;
      if (dto.description !== undefined) project.description = dto.description;
      if (dto.projectType !== undefined) project.projectType = dto.projectType;

      if (dto.budgetMin !== undefined) {
        project.budgetMin = dto.budgetMin?.toString() ?? null;
      }

      if (dto.budgetMax !== undefined) {
        project.budgetMax = dto.budgetMax?.toString() ?? null;
      }

      if (dto.currency !== undefined && dto.currency !== null) {
        project.currency = dto.currency;
      }

      if (dto.deadline !== undefined) {
        project.deadline = dto.deadline;
      }

      await manager.getRepository(Project).save(project);

      if (dto.skillIds !== undefined) {
        const skillRepository = manager.getRepository(Skill);
        const projectSkillRepository = manager.getRepository(ProjectSkill);
        const skillIds = dto.skillIds ?? [];

        let skills: Skill[] = [];

        if (skillIds.length > 0) {
          skills = await skillRepository.findByIds(skillIds);

          if (skills.length !== skillIds.length) {
            throw new BadRequestException(
              "One or more provided skill IDs do not exist",
            );
          }
        }

        await projectSkillRepository
          .createQueryBuilder()
          .delete()
          .where("project_id = :projectId", { projectId })
          .execute();

        if (skills.length > 0) {
          const associations = skills.map((skill) =>
            projectSkillRepository.create({
              project,
              skill,
            }),
          );

          await projectSkillRepository.save(associations);
        }
      }

      return this.getProjectOrFail(projectId, manager);
    });
  }

  // 5. DELETE DRAFT PROJECT
  async remove(
    projectId: string,
    actor: AuthUser,
  ): Promise<{ message: string }> {
    return this.dataSource.transaction(async (manager) => {
      const project = await this.getProjectOrFail(projectId, manager);

      this.assertCanManage(project, actor);

      if (project.status !== ProjectStatus.DRAFT) {
        throw new BadRequestException(
          "Only draft projects can be deleted",
        );
      }

      await manager.getRepository(Project).remove(project);

      return {
        message: "Draft project deleted successfully",
      };
    });
  }

  // 6. PUBLISH PROJECT
  async publish(
    projectId: string,
    actor: AuthUser,
  ): Promise<Project> {
    return this.dataSource.transaction(async (manager) => {
      const project = await this.getProjectOrFail(projectId, manager);

      this.assertCanManage(project, actor);

      if (project.status !== ProjectStatus.DRAFT) {
        throw new BadRequestException(
          "Only draft projects can be published",
        );
      }

      if (
        project.deadline &&
        new Date(project.deadline).getTime() <= Date.now()
      ) {
        throw new BadRequestException(
          "The project deadline has already passed",
        );
      }

      project.status = ProjectStatus.OPEN;

      await manager.getRepository(Project).save(project);

      return this.getProjectOrFail(projectId, manager);
    });
  }

  // 7. CLOSE PROJECT
  async close(
    projectId: string,
    actor: AuthUser,
  ): Promise<Project> {
    return this.dataSource.transaction(async (manager) => {
      const project = await this.getProjectOrFail(projectId, manager);

      this.assertCanManage(project, actor);

      if (
        project.status === ProjectStatus.COMPLETED ||
        project.status === ProjectStatus.CLOSED
      ) {
        throw new BadRequestException(
          `A ${project.status} project cannot be closed again`,
        );
      }

      project.status = ProjectStatus.CLOSED;

      await manager.getRepository(Project).save(project);

      return this.getProjectOrFail(projectId, manager);
    });
  }
}
