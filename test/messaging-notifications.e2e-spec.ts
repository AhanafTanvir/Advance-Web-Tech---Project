import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";

import { JwtGuard } from "../src/common/guard/jwt.guard";
import { Role } from "../src/common/enums/role.enum";
import { ConversationsController } from "../src/modules/conversations/conversations.controller";
import { ConversationsService } from "../src/modules/conversations/conversations.service";
import { ConversationContextType } from "../src/modules/conversations/enums/conversation-context-type.enum";
import { NotificationsController } from "../src/modules/notifications/notifications.controller";
import { NotificationsService } from "../src/modules/notifications/notifications.service";
import { NotificationType } from "../src/modules/notifications/enums/notification-type.enum";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require("supertest");

describe("Messaging & Notifications (e2e)", () => {
  let app: INestApplication;

  const mockUser = {
    id: "11111111-1111-4111-8111-111111111111",
    email: "seeker@test.com",
    roles: [Role.JOB_SEEKER],
  };

  const conversationId = "22222222-2222-4222-8222-222222222222";
  const applicationId = "33333333-3333-4333-8333-333333333333";
  const notificationId = "44444444-4444-4444-8444-444444444444";

  const mockConversationsService = {
    findMyConversations: jest.fn().mockResolvedValue({
      data: [{ id: conversationId, contextType: ConversationContextType.APPLICATION }],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    }),
    openConversation: jest.fn().mockResolvedValue({
      id: conversationId,
      contextType: ConversationContextType.APPLICATION,
      contextId: applicationId,
    }),
    listMessages: jest.fn().mockResolvedValue({
      data: [
        {
          id: "55555555-5555-5555-5555-555555555555",
          conversationId,
          senderUserId: mockUser.id,
          content: "Hello",
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    }),
    sendMessage: jest.fn().mockResolvedValue({
      id: "55555555-5555-5555-5555-555555555555",
      conversationId,
      senderUserId: mockUser.id,
      content: "Hello world",
    }),
  };

  const mockNotificationsService = {
    findMine: jest.fn().mockResolvedValue({
      data: [
        {
          id: notificationId,
          userId: mockUser.id,
          type: NotificationType.NEW_MESSAGE,
          isRead: false,
        },
      ],
      total: 1,
      unreadCount: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    }),
    markAsRead: jest.fn().mockResolvedValue({
      id: notificationId,
      userId: mockUser.id,
      isRead: true,
    }),
    markAllAsRead: jest.fn().mockResolvedValue({
      updatedCount: 2,
      message: "All notifications marked as read",
    }),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [ConversationsController, NotificationsController],
      providers: [
        { provide: ConversationsService, useValue: mockConversationsService },
        { provide: NotificationsService, useValue: mockNotificationsService },
      ],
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

  it("GET /conversations lists authorized conversations", async () => {
    await request(app.getHttpServer())
      .get("/conversations?page=1&limit=10")
      .expect(200)
      .expect((res: any) => {
        expect(res.body.data).toHaveLength(1);
        expect(mockConversationsService.findMyConversations).toHaveBeenCalledWith(
          mockUser.id,
          expect.objectContaining({ page: 1, limit: 10 }),
        );
      });
  });

  it("POST /conversations opens a conversation from an application/proposal/engagement", async () => {
    await request(app.getHttpServer())
      .post("/conversations")
      .send({
        contextType: ConversationContextType.APPLICATION,
        contextId: applicationId,
      })
      .expect(201)
      .expect((res: any) => {
        expect(res.body.id).toBe(conversationId);
        expect(mockConversationsService.openConversation).toHaveBeenCalledWith(
          expect.objectContaining({
            contextType: ConversationContextType.APPLICATION,
            contextId: applicationId,
          }),
          mockUser,
        );
      });
  });

  it("POST /conversations rejects unknown fields via ValidationPipe", async () => {
    await request(app.getHttpServer())
      .post("/conversations")
      .send({ applicationId, extraField: "not-allowed" })
      .expect(400);
  });

  it("GET /conversations/:id/messages lists messages and validates UUID", async () => {
    await request(app.getHttpServer())
      .get("/conversations/not-a-uuid/messages")
      .expect(400);

    await request(app.getHttpServer())
      .get(`/conversations/${conversationId}/messages`)
      .expect(200)
      .expect((res: any) => {
        expect(res.body.data).toHaveLength(1);
      });
  });

  it("POST /conversations/:id/messages rejects blank content and sends trimmed message", async () => {
    await request(app.getHttpServer())
      .post(`/conversations/${conversationId}/messages`)
      .send({ content: "   " })
      .expect(400);

    await request(app.getHttpServer())
      .post(`/conversations/${conversationId}/messages`)
      .send({ content: "  Hello world  " })
      .expect(201)
      .expect(() => {
        expect(mockConversationsService.sendMessage).toHaveBeenCalledWith(
          conversationId,
          { content: "Hello world" },
          mockUser.id,
        );
      });
  });

  it("GET /notifications preserves isRead=false boolean query param", async () => {
    await request(app.getHttpServer())
      .get("/notifications?isRead=false&page=1&limit=10")
      .expect(200)
      .expect((res: any) => {
        expect(res.body.unreadCount).toBe(1);
        expect(mockNotificationsService.findMine).toHaveBeenCalledWith(
          mockUser.id,
          expect.objectContaining({ isRead: false, page: 1, limit: 10 }),
        );
      });
  });

  it("PATCH /notifications/:id/read marks one notification as read", async () => {
    await request(app.getHttpServer())
      .patch(`/notifications/${notificationId}/read`)
      .expect(200)
      .expect((res: any) => {
        expect(res.body.isRead).toBe(true);
        expect(mockNotificationsService.markAsRead).toHaveBeenCalledWith(
          notificationId,
          mockUser.id,
        );
      });
  });

  it("PATCH /notifications/read-all marks all notifications as read", async () => {
    await request(app.getHttpServer())
      .patch("/notifications/read-all")
      .expect(200)
      .expect((res: any) => {
        expect(res.body.updatedCount).toBe(2);
        expect(mockNotificationsService.markAllAsRead).toHaveBeenCalledWith(
          mockUser.id,
        );
      });
  });
});
