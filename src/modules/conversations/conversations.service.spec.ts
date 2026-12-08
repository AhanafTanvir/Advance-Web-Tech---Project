import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import { DataSource } from "typeorm";

import { Role } from "@/common/enums/role.enum";
import { JobApplication } from "@/modules/applications/entities/job-application.entity";
import { Engagement } from "@/modules/engagements/entities/engagement.entity";
import { NotificationType } from "@/modules/notifications/enums/notification-type.enum";
import { NotificationsService } from "@/modules/notifications/notifications.service";
import {
  MembershipRole,
  OrganizationMembership,
} from "@/modules/organizations/entities/organization-membership.entity";
import { Proposal } from "@/modules/proposals/entities/proposal.entity";
import { User } from "@/modules/users/entities/user.entity";
import { ConversationsService } from "./conversations.service";
import { ConversationParticipant } from "./entities/conversation-participant.entity";
import { Conversation } from "./entities/conversation.entity";
import { Message } from "./entities/message.entity";
import { ConversationContextType } from "./enums/conversation-context-type.enum";

const seeker = { id: "seeker-1", roles: [Role.JOB_SEEKER] };
const employer = { id: "employer-1", roles: [Role.EMPLOYER] };
const outsider = { id: "outsider-1", roles: [Role.JOB_SEEKER] };

describe("ConversationsService", () => {
  let service: ConversationsService;
  let convRepo: any;
  let partRepo: any;
  let msgRepo: any;
  let appRepo: any;
  let proposalRepo: any;
  let engagementRepo: any;
  let membershipRepo: any;
  let userRepo: any;
  let notificationsService: any;
  let dataSource: any;
  let convQb: any;

  beforeEach(async () => {
    convQb = {
      innerJoin: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getCount: jest.fn().mockResolvedValue(0),
      select: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      offset: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([]),
    };

    convRepo = {
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((data) => ({ id: "conv-1", ...data })),
      save: jest.fn(async (data) => ({
        id: data.id ?? "conv-1",
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      })),
      createQueryBuilder: jest.fn(() => convQb),
    };

    partRepo = {
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((data) => ({ id: `part-${data.userId}`, ...data })),
      save: jest.fn(async (data) => data),
    };

    msgRepo = {
      create: jest.fn((data) => ({
        id: "msg-1",
        createdAt: new Date("2026-12-08T12:00:00.000Z"),
        updatedAt: new Date("2026-12-08T12:00:00.000Z"),
        ...data,
      })),
      save: jest.fn(async (data) => data),
      findOne: jest.fn(),
      findAndCount: jest.fn().mockResolvedValue([[], 0]),
    };

    appRepo = { findOne: jest.fn() };
    proposalRepo = { findOne: jest.fn() };
    engagementRepo = { findOne: jest.fn() };
    membershipRepo = { find: jest.fn() };
    userRepo = { findOne: jest.fn() };
    notificationsService = {
      createNotifications: jest.fn().mockResolvedValue([]),
    };

    const manager = {
      getRepository: jest.fn((entity) => {
        if (entity === Conversation) return convRepo;
        if (entity === ConversationParticipant) return partRepo;
        if (entity === Message) return msgRepo;
        if (entity === User) return userRepo;
        return convRepo;
      }),
    };
    dataSource = { transaction: jest.fn((cb) => cb(manager)) };

    const moduleRef = await Test.createTestingModule({
      providers: [
        ConversationsService,
        { provide: getRepositoryToken(Conversation), useValue: convRepo },
        {
          provide: getRepositoryToken(ConversationParticipant),
          useValue: partRepo,
        },
        { provide: getRepositoryToken(Message), useValue: msgRepo },
        { provide: getRepositoryToken(JobApplication), useValue: appRepo },
        { provide: getRepositoryToken(Proposal), useValue: proposalRepo },
        { provide: getRepositoryToken(Engagement), useValue: engagementRepo },
        {
          provide: getRepositoryToken(OrganizationMembership),
          useValue: membershipRepo,
        },
        { provide: NotificationsService, useValue: notificationsService },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();

    service = moduleRef.get(ConversationsService);
  });

  it("rejects missing or conflicting context inputs on openConversation", async () => {
    await expect(service.openConversation({}, seeker)).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      service.openConversation(
        {
          contextType: ConversationContextType.APPLICATION,
        },
        seeker,
      ),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.openConversation(
        {
          applicationId: "app-1",
          proposalId: "prop-1",
        },
        seeker,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("opens a conversation from an application for applicant or org owner and blocks outsiders", async () => {
    appRepo.findOne.mockResolvedValue({
      id: "app-1",
      applicantId: seeker.id,
      job: { id: "job-1", organizationId: "org-1" },
    });
    membershipRepo.find.mockResolvedValue([
      { userId: employer.id, organizationId: "org-1", role: MembershipRole.OWNER },
    ]);

    await expect(
      service.openConversation({ applicationId: "app-1" }, outsider),
    ).rejects.toThrow(ForbiddenException);

    convRepo.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: "conv-1",
        contextType: ConversationContextType.APPLICATION,
        contextId: "app-1",
        applicationId: "app-1",
        proposalId: null,
        engagementId: null,
        lastMessageAt: null,
        participants: [
          { id: "p1", userId: seeker.id, joinedAt: new Date(), lastReadAt: null },
          { id: "p2", userId: employer.id, joinedAt: new Date(), lastReadAt: null },
        ],
      });

    const result = await service.openConversation(
      {
        contextType: ConversationContextType.APPLICATION,
        contextId: "app-1",
      },
      seeker,
    );

    expect(result.contextType).toBe(ConversationContextType.APPLICATION);
    expect(result.contextId).toBe("app-1");
    expect(partRepo.save).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ userId: seeker.id }),
        expect.objectContaining({ userId: employer.id }),
      ]),
    );
  });

  it("opens a conversation from a proposal for freelancer or client", async () => {
    proposalRepo.findOne.mockResolvedValue({
      id: "prop-1",
      freelancer: { id: seeker.id },
      project: { id: "proj-1", client: { id: employer.id } },
    });
    convRepo.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: "conv-1",
        contextType: ConversationContextType.PROPOSAL,
        contextId: "prop-1",
        applicationId: null,
        proposalId: "prop-1",
        engagementId: null,
        lastMessageAt: null,
        participants: [],
      });

    const result = await service.openConversation(
      { proposalId: "prop-1" },
      employer,
    );

    expect(result.contextType).toBe(ConversationContextType.PROPOSAL);
    expect(result.proposalId).toBe("prop-1");
  });

  it("opens a conversation from an engagement and throws NotFoundException if missing", async () => {
    engagementRepo.findOne.mockResolvedValue(null);
    await expect(
      service.openConversation({ engagementId: "missing" }, seeker),
    ).rejects.toThrow(NotFoundException);

    engagementRepo.findOne.mockResolvedValue({
      id: "eng-1",
      clientUserId: employer.id,
      freelancerUserId: seeker.id,
    });
    convRepo.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: "conv-1",
        contextType: ConversationContextType.ENGAGEMENT,
        contextId: "eng-1",
        applicationId: null,
        proposalId: null,
        engagementId: "eng-1",
        lastMessageAt: null,
        participants: [],
      });

    const result = await service.openConversation(
      { engagementId: "eng-1" },
      seeker,
    );
    expect(result.engagementId).toBe("eng-1");
  });

  it("blocks non-participants from listing or sending messages", async () => {
    convRepo.findOne.mockResolvedValue({ id: "conv-1" });
    partRepo.findOne.mockResolvedValue(null);

    await expect(
      service.listMessages("conv-1", { page: 1, limit: 20 }, outsider.id),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.sendMessage("conv-1", { content: "Hi" }, outsider.id),
    ).rejects.toThrow(ForbiddenException);
  });

  it("sends a message, updates lastMessageAt, and notifies other participants", async () => {
    convRepo.findOne.mockResolvedValue({ id: "conv-1", lastMessageAt: null });
    partRepo.findOne.mockResolvedValue({
      id: "part-seeker",
      conversationId: "conv-1",
      userId: seeker.id,
      lastReadAt: null,
    });
    partRepo.find.mockResolvedValue([
      { userId: seeker.id },
      { userId: employer.id },
    ]);
    userRepo.findOne.mockResolvedValue({
      id: seeker.id,
      fullName: "John Seeker",
      role: Role.JOB_SEEKER,
    });
    msgRepo.findOne.mockResolvedValue({
      id: "msg-1",
      conversationId: "conv-1",
      senderUserId: seeker.id,
      content: "Hello employer!",
      createdAt: new Date("2026-12-08T12:00:00.000Z"),
      updatedAt: new Date("2026-12-08T12:00:00.000Z"),
      sender: {
        id: seeker.id,
        fullName: "John Seeker",
        role: Role.JOB_SEEKER,
      },
    });

    const result = await service.sendMessage(
      "conv-1",
      { content: "Hello employer!" },
      seeker.id,
    );

    expect(result.content).toBe("Hello employer!");
    expect(result.sender?.fullName).toBe("John Seeker");
    expect(convRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "conv-1",
        lastMessageAt: expect.any(Date),
      }),
    );
    expect(notificationsService.createNotifications).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          userId: employer.id,
          type: NotificationType.NEW_MESSAGE,
          referenceType: "CONVERSATION",
          referenceId: "conv-1",
        }),
      ],
      expect.any(Object),
    );
  });
});
