import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";

import { Role } from "../src/common/enums/role.enum";
import { JwtGuard } from "../src/common/guard/jwt.guard";
import { SavedOpportunityTargetType } from "../src/modules/saved-opportunities/enums/saved-opportunity-target-type.enum";
import { SavedOpportunitiesController } from "../src/modules/saved-opportunities/saved-opportunities.controller";
import { SavedOpportunitiesService } from "../src/modules/saved-opportunities/saved-opportunities.service";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require("supertest");

describe("Saved Opportunities (e2e)", () => {
  let app: INestApplication;

  const mockUser = {
    id: "11111111-1111-4111-8111-111111111111",
    email: "seeker@test.com",
    roles: [Role.JOB_SEEKER],
  };

  const savedId = "22222222-2222-4222-8222-222222222222";
  const jobId = "33333333-3333-4333-8333-333333333333";

  const mockService = {
    findMine: jest.fn().mockResolvedValue({
      data: [
        {
          id: savedId,
          userId: mockUser.id,
          targetType: SavedOpportunityTargetType.JOB,
          targetId: jobId,
        },
      ],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    }),
    save: jest.fn().mockResolvedValue({
      id: savedId,
      userId: mockUser.id,
      targetType: SavedOpportunityTargetType.JOB,
      targetId: jobId,
    }),
    remove: jest.fn().mockResolvedValue({
      id: savedId,
      message: "Saved opportunity removed",
    }),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [SavedOpportunitiesController],
      providers: [{ provide: SavedOpportunitiesService, useValue: mockService }],
    })
      .overrideGuard(JwtGuard)
      .useValue({
        canActivate: (context: any) => {
          const req = context.switchToHttp().getRequest();
          req.user = mockUser;
          return true;
        },
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: {
          enableImplicitConversion: true,
        },
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("GET /saved-opportunities lists saved jobs and projects", async () => {
    await request(app.getHttpServer())
      .get("/saved-opportunities?page=1&limit=10&targetType=JOB")
      .expect(200)
      .expect((res: any) => {
        expect(res.body.data).toHaveLength(1);
        expect(mockService.findMine).toHaveBeenCalledWith(
          mockUser.id,
          expect.objectContaining({
            page: 1,
            limit: 10,
            targetType: SavedOpportunityTargetType.JOB,
          }),
        );
      });
  });

  it("POST /saved-opportunities saves a job or project and rejects extra fields", async () => {
    await request(app.getHttpServer())
      .post("/saved-opportunities")
      .send({ jobId, unexpected: "nope" })
      .expect(400);

    await request(app.getHttpServer())
      .post("/saved-opportunities")
      .send({
        targetType: SavedOpportunityTargetType.JOB,
        targetId: jobId,
      })
      .expect(201)
      .expect((res: any) => {
        expect(res.body.id).toBe(savedId);
        expect(mockService.save).toHaveBeenCalledWith(
          expect.objectContaining({
            targetType: SavedOpportunityTargetType.JOB,
            targetId: jobId,
          }),
          mockUser.id,
        );
      });
  });

  it("DELETE /saved-opportunities/:id removes a saved opportunity and validates UUID", async () => {
    await request(app.getHttpServer())
      .delete("/saved-opportunities/not-a-uuid")
      .expect(400);

    await request(app.getHttpServer())
      .delete(`/saved-opportunities/${savedId}`)
      .expect(200)
      .expect((res: any) => {
        expect(res.body.id).toBe(savedId);
        expect(mockService.remove).toHaveBeenCalledWith(savedId, mockUser.id);
      });
  });
});
