import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Brackets, DataSource, Repository } from "typeorm";
import { AuthUser } from "../../common/interfaces/auth-user.interface";
import { Role } from "../../common/enums/role.enum";
import { OrganizationsService } from "../organizations/organizations.service";
import { Job, JobStatus } from "./entities/job.entity";
import { CreateJobDto } from "./dto/create-job.dto";
import { UpdateJobDto } from "./dto/update-job.dto";
import { QueryJobDto } from "./dto/query-job.dto";

@Injectable()
export class JobsService {
  constructor(
    @InjectRepository(Job) private readonly jobsRepository: Repository<Job>,
    private readonly organizationsService: OrganizationsService,
    private readonly dataSource: DataSource,
  ) {}

  private async requireOwner(organizationId: string, actor: AuthUser): Promise<void> {
    if (!actor?.id || !actor.roles?.includes(Role.EMPLOYER)) {
      throw new ForbiddenException("An authenticated EMPLOYER is required");
    }
    await this.organizationsService.findOne(organizationId);
    const isOwner = await this.organizationsService.isOrgOwner(actor.id, organizationId);
    if (!isOwner) throw new ForbiddenException("Only the organization owner may manage its jobs");
  }

  private validateDeadline(deadline?: string): void {
    if (deadline && new Date(deadline).getTime() <= Date.now()) {
      throw new BadRequestException("Deadline must be in the future");
    }
  }

  private validateSalary(min?: number | null, max?: number | null): void {
    if (min !== undefined && min !== null && max !== undefined && max !== null && min > max) {
      throw new BadRequestException("Minimum salary cannot be greater than the maximum");
    }
  }

  async create(dto: CreateJobDto, actor: AuthUser): Promise<Job> {
    await this.requireOwner(dto.organizationId, actor);
    this.validateDeadline(dto.deadline);
    this.validateSalary(dto.salaryMin, dto.salaryMax);
    if (dto.status === JobStatus.CLOSED) {
      throw new BadRequestException("A newly created job cannot be CLOSED");
    }
    const job = this.jobsRepository.create({
      organizationId: dto.organizationId,
      title: dto.title,
      description: dto.description,
      jobType: dto.jobType,
      location: dto.location,
      status: dto.status ?? JobStatus.OPEN,
      deadline: dto.deadline ? new Date(dto.deadline) : null,
      salaryMin: dto.salaryMin !== undefined ? String(dto.salaryMin) : null,
      salaryMax: dto.salaryMax !== undefined ? String(dto.salaryMax) : null,
      salaryCurrency: dto.salaryCurrency?.trim().toUpperCase() || null,
      salaryPeriod: dto.salaryPeriod ?? null,
      experienceLevel: dto.experienceLevel ?? null,
      category: dto.category?.trim() || null,
    });
    return this.jobsRepository.save(job);
  }

  async findAll(query: QueryJobDto) {
    const { page, limit, jobType, experienceLevel, category, salaryFrom, salaryTo, location, organizationId } = query;
    const term = (query.search || query.q || "").trim();
    const qb = this.jobsRepository
      .createQueryBuilder("job")
      .leftJoinAndSelect("job.organization", "organization")
      .where("job.status = :status", { status: JobStatus.OPEN })
      .andWhere("(job.deadline IS NULL OR job.deadline > NOW())");
    if (jobType?.length) qb.andWhere("job.jobType IN (:...jobType)", { jobType });
    if (experienceLevel?.length) {
      qb.andWhere("job.experienceLevel IN (:...experienceLevel)", { experienceLevel });
    }
    if (category?.length) qb.andWhere("job.category IN (:...category)", { category });
    if (salaryFrom !== undefined) {
      // Unlisted salaries cannot prove they match, so they are excluded.
      qb.andWhere("(job.salaryMin IS NOT NULL OR job.salaryMax IS NOT NULL)")
        .andWhere("(job.salaryMax IS NULL OR job.salaryMax >= :salaryFrom)", { salaryFrom });
    }
    if (salaryTo !== undefined) {
      qb.andWhere("(job.salaryMin IS NOT NULL OR job.salaryMax IS NOT NULL)")
        .andWhere("(job.salaryMin IS NULL OR job.salaryMin <= :salaryTo)", { salaryTo });
    }
    if (location?.trim()) qb.andWhere("job.location ILIKE :location", { location: `%${location.trim()}%` });
    if (organizationId) qb.andWhere("job.organizationId = :organizationId", { organizationId });
    if (term) {
      qb.andWhere(new Brackets((w) => w.where("job.title ILIKE :term", { term: `%${term}%` })
        .orWhere("job.description ILIKE :term", { term: `%${term}%` })
        .orWhere("organization.name ILIKE :term", { term: `%${term}%` })));
    }
    const [data, total] = await qb.orderBy("job.createdAt", "DESC")
      .skip((page - 1) * limit).take(limit).getManyAndCount();
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  /** Added: counts for the job board filter sidebar. */
  async facets() {
    const base = () => this.jobsRepository
      .createQueryBuilder("job")
      .where("job.status = :status", { status: JobStatus.OPEN })
      .andWhere("(job.deadline IS NULL OR job.deadline > NOW())");

    const group = async (column: string) => {
      const rows = await base()
        .select(`job.${column}`, "value")
        .addSelect("COUNT(*)", "count")
        .andWhere(`job.${column} IS NOT NULL`)
        .groupBy(`job.${column}`)
        .orderBy("count", "DESC")
        .getRawMany<{ value: string; count: string }>();
      return rows.map((row) => ({ value: row.value, count: Number(row.count) }));
    };

    const [total, jobTypes, experienceLevels, categories, salary] = await Promise.all([
      base().getCount(),
      group("jobType"),
      group("experienceLevel"),
      group("category"),
      base()
        .select("MIN(COALESCE(job.salaryMin, job.salaryMax))", "min")
        .addSelect("MAX(COALESCE(job.salaryMax, job.salaryMin))", "max")
        .andWhere("(job.salaryMin IS NOT NULL OR job.salaryMax IS NOT NULL)")
        .getRawOne<{ min: string | null; max: string | null }>(),
    ]);

    return {
      total,
      jobTypes,
      experienceLevels,
      categories,
      salary: salary?.min !== null && salary?.min !== undefined
        ? { min: Number(salary.min), max: Number(salary.max ?? salary.min) }
        : null,
    };
  }

  async findOne(id: string): Promise<Job> {
    const job = await this.jobsRepository.findOne({ where: { id }, relations: { organization: true } });
    if (!job || job.status !== JobStatus.OPEN || (job.deadline && job.deadline.getTime() <= Date.now())) {
      throw new NotFoundException("Open job not found");
    }
    return job;
  }

  private async ownedJob(id: string, actor: AuthUser): Promise<Job> {
    const job = await this.jobsRepository.findOneBy({ id });
    if (!job) throw new NotFoundException("Job not found");
    await this.requireOwner(job.organizationId, actor);
    return job;
  }

  async mine(actor: AuthUser) {
    if (!actor?.id || !actor.roles?.includes(Role.EMPLOYER)) {
      throw new ForbiddenException("EMPLOYER role required");
    }
    // Membership column names come from the TEAM schema and use quoted camelCase.
    const rows: Job[] = await this.dataSource.query(
      `SELECT j.* FROM public.jobs j
       JOIN public.organization_memberships m ON m."organizationId" = j.organization_id
       WHERE m."userId" = $1 AND m.role::text = 'OWNER'
       ORDER BY j.created_at DESC`, [actor.id],
    );
    return rows;
  }

  async update(id: string, dto: UpdateJobDto, actor: AuthUser): Promise<Job> {
    const job = await this.ownedJob(id, actor);
    if (job.status === JobStatus.CLOSED) throw new ConflictException("Closed jobs cannot be edited");
    this.validateDeadline(dto.deadline);
    this.validateSalary(
      dto.salaryMin !== undefined ? dto.salaryMin : job.salaryMin ? Number(job.salaryMin) : null,
      dto.salaryMax !== undefined ? dto.salaryMax : job.salaryMax ? Number(job.salaryMax) : null,
    );
    Object.assign(job, {
      ...dto,
      ...(dto.deadline ? { deadline: new Date(dto.deadline) } : {}),
      ...(dto.salaryCurrency !== undefined
        ? { salaryCurrency: dto.salaryCurrency?.trim().toUpperCase() || null }
        : {}),
      ...(dto.category !== undefined ? { category: dto.category?.trim() || null } : {}),
    });
    return this.jobsRepository.save(job);
  }

  async publish(id: string, actor: AuthUser): Promise<Job> {
    const job = await this.ownedJob(id, actor);
    if (job.status !== JobStatus.DRAFT) throw new ConflictException("Only drafts can be published");
    if (job.deadline && job.deadline.getTime() <= Date.now()) throw new ConflictException("Deadline expired");
    job.status = JobStatus.OPEN;
    return this.jobsRepository.save(job);
  }

  async close(id: string, actor: AuthUser): Promise<Job> {
    const job = await this.ownedJob(id, actor);
    if (job.status === JobStatus.CLOSED) throw new ConflictException("Job already closed");
    job.status = JobStatus.CLOSED;
    return this.jobsRepository.save(job);
  }

  async remove(id: string, actor: AuthUser) {
    const job = await this.ownedJob(id, actor);
    if (job.status !== JobStatus.DRAFT) throw new ConflictException("Only draft jobs can be deleted");
    // RESTRICT any deletion when submitted applications exist; never erase applicant history.
    const count = await this.dataSource.query(
      "SELECT 1 FROM public.job_applications WHERE job_id = $1 LIMIT 1", [id],
    );
    if (count.length) throw new ConflictException("Job with applications cannot be deleted");
    await this.jobsRepository.delete(id);
    return { id, message: "Draft job deleted" };
  }
}
