import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";

import { Job, JobStatus, JobType } from "@/modules/jobs/entities/job.entity";
import { Project } from "@/modules/projects/entities/project.entity";
import { ProjectStatus } from "@/modules/projects/enums/project-status.enum";
import { ProjectType } from "@/modules/projects/enums/project-type.enum";
import { SavedOpportunity } from "./entities/saved-opportunity.entity";
import { SavedOpportunityTargetType } from "./enums/saved-opportunity-target-type.enum";
import { SavedOpportunitiesService } from "./saved-opportunities.service";

describe("SavedOpportunitiesService", () => {
  let service: SavedOpportunitiesService;
  let savedRepo: any;
  let jobRepo: any;
  let projectRepo: any;
  let qb: any;

  beforeEach(async () => {
    qb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
    };

    savedRepo = {
      findOne: jest.fn(),
      create: jest.fn((data) => ({ id: "saved-1", createdAt: new Date(), ...data })),
      save: jest.fn(async (data) => data),
      delete: jest.fn().mockResolvedValue({ affected: 1 }),
      createQueryBuilder: jest.fn(() => qb),
    };

    jobRepo = { findOne: jest.fn(), find: jest.fn().mockResolvedValue([]) };
    projectRepo = { findOne: jest.fn(), find: jest.fn().mockResolvedValue([]) };

    const moduleRef = await Test.createTestingModule({
      providers: [
        SavedOpportunitiesService,
        { provide: getRepositoryToken(SavedOpportunity), useValue: savedRepo },
        { provide: getRepositoryToken(Job), useValue: jobRepo },
        { provide: getRepositoryToken(Project), useValue: projectRepo },
      ],
    }).compile();

    service = moduleRef.get(SavedOpportunitiesService);
  });

  it("rejects missing or conflicting target fields", async () => {
    await expect(service.save({}, "user-1")).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      service.save({ targetType: SavedOpportunityTargetType.JOB }, "user-1"),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.save({ jobId: "job-1", projectId: "proj-1" }, "user-1"),
    ).rejects.toThrow(BadRequestException);
  });

  it("saves an open job and prevents duplicates", async () => {
    jobRepo.findOne.mockResolvedValue({
      id: "job-1",
      title: "Backend Engineer",
      jobType: JobType.FULL_TIME,
      location: "Remote",
      status: JobStatus.OPEN,
      deadline: null,
      organizationId: "org-1",
      organization: {
        id: "org-1",
        name: "TechCorp",
        location: "Dhaka",
        isVerified: true,
      },
    });
    savedRepo.findOne.mockResolvedValueOnce(null);

    const saved = await service.save(
      { targetType: SavedOpportunityTargetType.JOB, targetId: "job-1" },
      "user-1",
    );

    expect(saved.targetType).toBe(SavedOpportunityTargetType.JOB);
    expect(saved.opportunity).toEqual(
      expect.objectContaining({ id: "job-1", title: "Backend Engineer" }),
    );

    savedRepo.findOne.mockResolvedValueOnce({ id: "saved-1" });
    await expect(
      service.save({ jobId: "job-1" }, "user-1"),
    ).rejects.toThrow(ConflictException);
  });

  it("rejects missing or closed project", async () => {
    projectRepo.findOne.mockResolvedValueOnce(null);
    await expect(
      service.save({ projectId: "missing" }, "user-1"),
    ).rejects.toThrow(NotFoundException);

    projectRepo.findOne.mockResolvedValueOnce({
      id: "proj-1",
      status: ProjectStatus.CLOSED,
    });
    await expect(
      service.save({ projectId: "proj-1" }, "user-1"),
    ).rejects.toThrow(ConflictException);
  });

  it("lists saved jobs and projects with hydrated summaries", async () => {
    qb.getManyAndCount.mockResolvedValue([
      [
        {
          id: "saved-1",
          userId: "user-1",
          targetType: SavedOpportunityTargetType.JOB,
          targetId: "job-1",
          createdAt: new Date(),
        },
        {
          id: "saved-2",
          userId: "user-1",
          targetType: SavedOpportunityTargetType.PROJECT,
          targetId: "proj-1",
          createdAt: new Date(),
        },
      ],
      2,
    ]);

    jobRepo.find.mockResolvedValue([
      {
        id: "job-1",
        title: "NestJS Dev",
        jobType: JobType.FULL_TIME,
        location: "Remote",
        status: JobStatus.OPEN,
        deadline: null,
        organizationId: "org-1",
      },
    ]);
    projectRepo.find.mockResolvedValue([
      {
        id: "proj-1",
        title: "Landing Page",
        projectType: ProjectType.FIXED_PRICE,
        budgetMin: "10000.00",
        budgetMax: "20000.00",
        currency: "BDT",
        status: ProjectStatus.OPEN,
        deadline: null,
        client: { id: "client-1", fullName: "Client A" },
      },
    ]);

    const res = await service.findMine("user-1", { page: 1, limit: 10 });

    expect(res.total).toBe(2);
    expect(res.data[0].opportunity?.title).toBe("NestJS Dev");
    expect(res.data[1].opportunity?.title).toBe("Landing Page");
  });

  it("allows only the owner to remove a saved opportunity", async () => {
    savedRepo.findOne.mockResolvedValueOnce(null);
    await expect(service.remove("missing", "user-1")).rejects.toThrow(
      NotFoundException,
    );

    savedRepo.findOne.mockResolvedValueOnce({
      id: "saved-1",
      userId: "other-user",
    });
    await expect(service.remove("saved-1", "user-1")).rejects.toThrow(
      ForbiddenException,
    );

    savedRepo.findOne.mockResolvedValueOnce({
      id: "saved-1",
      userId: "user-1",
    });
    const res = await service.remove("saved-1", "user-1");
    expect(res).toEqual({
      id: "saved-1",
      message: "Saved opportunity removed",
    });
    expect(savedRepo.delete).toHaveBeenCalledWith("saved-1");
  });
});
