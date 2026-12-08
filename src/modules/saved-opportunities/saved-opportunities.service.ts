import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";

import { Job, JobStatus } from "@/modules/jobs/entities/job.entity";
import { Project } from "@/modules/projects/entities/project.entity";
import { ProjectStatus } from "@/modules/projects/enums/project-status.enum";
import { QuerySavedOpportunityDto } from "./dto/query-saved-opportunity.dto";
import { SaveOpportunityDto } from "./dto/save-opportunity.dto";
import { SavedOpportunity } from "./entities/saved-opportunity.entity";
import { SavedOpportunityTargetType } from "./enums/saved-opportunity-target-type.enum";

@Injectable()
export class SavedOpportunitiesService {
  constructor(
    @InjectRepository(SavedOpportunity)
    private readonly savedOpportunities: Repository<SavedOpportunity>,

    @InjectRepository(Job)
    private readonly jobs: Repository<Job>,

    @InjectRepository(Project)
    private readonly projects: Repository<Project>,
  ) {}

  private parseTarget(dto: SaveOpportunityDto): {
    targetType: SavedOpportunityTargetType;
    targetId: string;
  } {
    const hasGenericPair =
      dto.targetType !== undefined || dto.targetId !== undefined;
    if (hasGenericPair && (!dto.targetType || !dto.targetId)) {
      throw new BadRequestException(
        "Both targetType and targetId must be provided together",
      );
    }

    if (dto.jobId && dto.projectId) {
      throw new BadRequestException(
        "Specify only one target opportunity (jobId or projectId)",
      );
    }

    const shortcut = dto.jobId
      ? {
          targetType: SavedOpportunityTargetType.JOB,
          targetId: dto.jobId,
        }
      : dto.projectId
        ? {
            targetType: SavedOpportunityTargetType.PROJECT,
            targetId: dto.projectId,
          }
        : null;

    if (dto.targetType && dto.targetId) {
      if (
        shortcut &&
        (shortcut.targetType !== dto.targetType ||
          shortcut.targetId !== dto.targetId)
      ) {
        throw new BadRequestException(
          "Conflicting target opportunity parameters provided",
        );
      }
      return { targetType: dto.targetType, targetId: dto.targetId };
    }

    if (shortcut) {
      return shortcut;
    }

    throw new BadRequestException(
      "A target opportunity (job or project) is required",
    );
  }

  private mapJobSummary(job: Job) {
    return {
      id: job.id,
      title: job.title,
      jobType: job.jobType,
      location: job.location,
      status: job.status,
      deadline: job.deadline,
      organizationId: job.organizationId,
      organization: job.organization
        ? {
            id: job.organization.id,
            name: job.organization.name,
            location: job.organization.location,
            isVerified: job.organization.isVerified,
          }
        : undefined,
    };
  }

  private mapProjectSummary(project: Project) {
    return {
      id: project.id,
      title: project.title,
      projectType: project.projectType,
      budgetMin: project.budgetMin,
      budgetMax: project.budgetMax,
      currency: project.currency,
      status: project.status,
      deadline: project.deadline,
      client: project.client
        ? {
            id: project.client.id,
            fullName: project.client.fullName,
          }
        : undefined,
    };
  }

  async save(dto: SaveOpportunityDto, userId: string) {
    const { targetType, targetId } = this.parseTarget(dto);

    let opportunitySummary: Record<string, unknown> | undefined;

    if (targetType === SavedOpportunityTargetType.JOB) {
      const job = await this.jobs.findOne({
        where: { id: targetId },
        relations: { organization: true },
      });
      if (!job) {
        throw new NotFoundException(`Job with ID ${targetId} not found`);
      }
      if (job.status !== JobStatus.OPEN) {
        throw new ConflictException("Only open jobs can be saved");
      }
      opportunitySummary = this.mapJobSummary(job);
    } else {
      const project = await this.projects.findOne({
        where: { id: targetId },
        relations: { client: true },
      });
      if (!project) {
        throw new NotFoundException(`Project with ID ${targetId} not found`);
      }
      if (project.status !== ProjectStatus.OPEN) {
        throw new ConflictException("Only open projects can be saved");
      }
      opportunitySummary = this.mapProjectSummary(project);
    }

    const existing = await this.savedOpportunities.findOne({
      where: { userId, targetType, targetId },
    });
    if (existing) {
      throw new ConflictException("Opportunity is already saved");
    }

    try {
      const saved = await this.savedOpportunities.save(
        this.savedOpportunities.create({
          userId,
          targetType,
          targetId,
        }),
      );

      return {
        ...saved,
        opportunity: opportunitySummary,
      };
    } catch (error: unknown) {
      const pgError = error as {
        code?: string;
        driverError?: { code?: string };
      };
      if (
        pgError.code === "23505" ||
        pgError.driverError?.code === "23505"
      ) {
        throw new ConflictException("Opportunity is already saved");
      }
      throw error;
    }
  }

  async findMine(userId: string, query: QuerySavedOpportunityDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const qb = this.savedOpportunities
      .createQueryBuilder("saved")
      .where("saved.userId = :userId", { userId });

    if (query.targetType) {
      qb.andWhere("saved.targetType = :targetType", {
        targetType: query.targetType,
      });
    }

    const [items, total] = await qb
      .orderBy("saved.createdAt", "DESC")
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const jobIds = items
      .filter((item) => item.targetType === SavedOpportunityTargetType.JOB)
      .map((item) => item.targetId);
    const projectIds = items
      .filter((item) => item.targetType === SavedOpportunityTargetType.PROJECT)
      .map((item) => item.targetId);

    const [jobsList, projectsList] = await Promise.all([
      jobIds.length
        ? this.jobs.find({
            where: { id: In(jobIds) },
            relations: { organization: true },
          })
        : Promise.resolve([]),
      projectIds.length
        ? this.projects.find({
            where: { id: In(projectIds) },
            relations: { client: true },
          })
        : Promise.resolve([]),
    ]);

    const jobMap = new Map(jobsList.map((j) => [j.id, this.mapJobSummary(j)]));
    const projectMap = new Map(
      projectsList.map((p) => [p.id, this.mapProjectSummary(p)]),
    );

    const data = items.map((item) => ({
      ...item,
      opportunity:
        item.targetType === SavedOpportunityTargetType.JOB
          ? (jobMap.get(item.targetId) ?? null)
          : (projectMap.get(item.targetId) ?? null),
    }));

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async remove(id: string, userId: string) {
    const saved = await this.savedOpportunities.findOne({ where: { id } });
    if (!saved) {
      throw new NotFoundException(`Saved opportunity with ID ${id} not found`);
    }
    if (saved.userId !== userId) {
      throw new ForbiddenException(
        "You can only remove your own saved opportunities",
      );
    }

    await this.savedOpportunities.delete(saved.id);
    return {
      id: saved.id,
      message: "Saved opportunity removed",
    };
  }
}
