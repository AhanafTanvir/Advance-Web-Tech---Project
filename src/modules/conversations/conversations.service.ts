import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, EntityManager, In, Repository } from "typeorm";

import { AuthUser } from "@/common/interfaces/auth-user.interface";
import { JobApplication } from "@/modules/applications/entities/job-application.entity";
import { Engagement } from "@/modules/engagements/entities/engagement.entity";
import { NotificationsService } from "@/modules/notifications/notifications.service";
import { NotificationType } from "@/modules/notifications/enums/notification-type.enum";
import {
  MembershipRole,
  OrganizationMembership,
} from "@/modules/organizations/entities/organization-membership.entity";
import { Proposal } from "@/modules/proposals/entities/proposal.entity";
import { User } from "@/modules/users/entities/user.entity";
import { CreateMessageDto } from "./dto/create-message.dto";
import { OpenConversationDto } from "./dto/open-conversation.dto";
import { QueryConversationDto } from "./dto/query-conversation.dto";
import { QueryMessageDto } from "./dto/query-message.dto";
import { ConversationParticipant } from "./entities/conversation-participant.entity";
import { Conversation } from "./entities/conversation.entity";
import { Message } from "./entities/message.entity";
import { ConversationContextType } from "./enums/conversation-context-type.enum";

interface ResolvedContext {
  contextType: ConversationContextType;
  contextId: string;
  participantUserIds: string[];
}

@Injectable()
export class ConversationsService {
  constructor(
    @InjectRepository(Conversation)
    private readonly conversations: Repository<Conversation>,

    @InjectRepository(ConversationParticipant)
    private readonly participants: Repository<ConversationParticipant>,

    @InjectRepository(Message)
    private readonly messages: Repository<Message>,

    @InjectRepository(JobApplication)
    private readonly applications: Repository<JobApplication>,

    @InjectRepository(Proposal)
    private readonly proposals: Repository<Proposal>,

    @InjectRepository(Engagement)
    private readonly engagements: Repository<Engagement>,

    @InjectRepository(OrganizationMembership)
    private readonly memberships: Repository<OrganizationMembership>,

    private readonly notificationsService: NotificationsService,
    private readonly dataSource: DataSource,
  ) {}

  private parseContextInput(dto: OpenConversationDto): {
    contextType: ConversationContextType;
    contextId: string;
  } {
    const hasGenericPair =
      dto.contextType !== undefined || dto.contextId !== undefined;
    if (hasGenericPair && (!dto.contextType || !dto.contextId)) {
      throw new BadRequestException(
        "Both contextType and contextId must be provided together",
      );
    }

    const shortcuts: Array<{
      contextType: ConversationContextType;
      contextId: string;
    }> = [];
    if (dto.applicationId) {
      shortcuts.push({
        contextType: ConversationContextType.APPLICATION,
        contextId: dto.applicationId,
      });
    }
    if (dto.proposalId) {
      shortcuts.push({
        contextType: ConversationContextType.PROPOSAL,
        contextId: dto.proposalId,
      });
    }
    if (dto.engagementId) {
      shortcuts.push({
        contextType: ConversationContextType.ENGAGEMENT,
        contextId: dto.engagementId,
      });
    }

    if (shortcuts.length > 1) {
      throw new BadRequestException(
        "Specify only one conversation context (application, proposal, or engagement)",
      );
    }

    if (dto.contextType && dto.contextId) {
      if (
        shortcuts.length === 1 &&
        (shortcuts[0].contextType !== dto.contextType ||
          shortcuts[0].contextId !== dto.contextId)
      ) {
        throw new BadRequestException(
          "Conflicting conversation context parameters provided",
        );
      }
      return { contextType: dto.contextType, contextId: dto.contextId };
    }

    if (shortcuts.length === 1) {
      return shortcuts[0];
    }

    throw new BadRequestException(
      "A conversation context (application, proposal, or engagement) is required",
    );
  }

  private async resolveContext(
    contextType: ConversationContextType,
    contextId: string,
    user: AuthUser,
  ): Promise<ResolvedContext> {
    if (contextType === ConversationContextType.APPLICATION) {
      const application = await this.applications.findOne({
        where: { id: contextId },
        relations: { job: true },
      });
      if (!application) {
        throw new NotFoundException(
          `Application with ID ${contextId} not found`,
        );
      }

      const ownerMemberships = await this.memberships.find({
        where: {
          organizationId: application.job.organizationId,
          role: MembershipRole.OWNER,
        },
      });
      const ownerUserIds = ownerMemberships.map((m) => m.userId);
      const isApplicant = application.applicantId === user.id;
      const isOrgOwner = ownerUserIds.includes(user.id);

      if (!isApplicant && !isOrgOwner) {
        throw new ForbiddenException(
          "You are not authorized to open a conversation for this application",
        );
      }
      if (ownerUserIds.length === 0) {
        throw new ConflictException(
          "Organization has no owner available for messaging",
        );
      }

      const participantUserIds = Array.from(
        new Set([application.applicantId, ...ownerUserIds]),
      );
      return { contextType, contextId, participantUserIds };
    }

    if (contextType === ConversationContextType.PROPOSAL) {
      const proposal = await this.proposals.findOne({
        where: { id: contextId },
        relations: {
          project: { client: true },
          freelancer: true,
        },
      });
      if (!proposal) {
        throw new NotFoundException(`Proposal with ID ${contextId} not found`);
      }

      const clientUserId = proposal.project.client.id;
      const freelancerUserId = proposal.freelancer.id;

      if (user.id !== clientUserId && user.id !== freelancerUserId) {
        throw new ForbiddenException(
          "You are not authorized to open a conversation for this proposal",
        );
      }

      const participantUserIds = Array.from(
        new Set([clientUserId, freelancerUserId]),
      );
      return { contextType, contextId, participantUserIds };
    }

    const engagement = await this.engagements.findOne({
      where: { id: contextId },
    });
    if (!engagement) {
      throw new NotFoundException(`Engagement with ID ${contextId} not found`);
    }

    if (
      user.id !== engagement.clientUserId &&
      user.id !== engagement.freelancerUserId
    ) {
      throw new ForbiddenException(
        "You are not authorized to open a conversation for this engagement",
      );
    }

    const participantUserIds = Array.from(
      new Set([engagement.clientUserId, engagement.freelancerUserId]),
    );
    return { contextType, contextId, participantUserIds };
  }

  private mapConversation(conversation: Conversation) {
    return {
      id: conversation.id,
      contextType: conversation.contextType,
      contextId: conversation.contextId,
      applicationId: conversation.applicationId,
      proposalId: conversation.proposalId,
      engagementId: conversation.engagementId,
      lastMessageAt: conversation.lastMessageAt,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
      participants: (conversation.participants ?? []).map((p) => ({
        id: p.id,
        userId: p.userId,
        joinedAt: p.joinedAt,
        lastReadAt: p.lastReadAt,
        user: p.user
          ? {
              id: p.user.id,
              fullName: p.user.fullName,
              role: p.user.role,
            }
          : undefined,
      })),
    };
  }

  private mapMessage(message: Message) {
    return {
      id: message.id,
      conversationId: message.conversationId,
      senderUserId: message.senderUserId,
      content: message.content,
      createdAt: message.createdAt,
      updatedAt: message.updatedAt,
      sender: message.sender
        ? {
            id: message.sender.id,
            fullName: message.sender.fullName,
            role: message.sender.role,
          }
        : undefined,
    };
  }

  private async ensureParticipants(
    manager: EntityManager,
    conversationId: string,
    participantUserIds: string[],
  ): Promise<void> {
    const participantRepo = manager.getRepository(ConversationParticipant);
    const existing = await participantRepo.find({
      where: { conversationId },
    });
    const existingUserIds = new Set(existing.map((p) => p.userId));
    const missing = participantUserIds.filter(
      (uid) => !existingUserIds.has(uid),
    );
    if (missing.length > 0) {
      await participantRepo.save(
        missing.map((userId) =>
          participantRepo.create({
            conversationId,
            userId,
            lastReadAt: null,
          }),
        ),
      );
    }
  }

  private async getHydratedConversation(
    conversationId: string,
    manager?: EntityManager,
  ) {
    const repo = manager
      ? manager.getRepository(Conversation)
      : this.conversations;
    const conversation = await repo.findOne({
      where: { id: conversationId },
      relations: {
        participants: { user: true },
      },
    });
    if (!conversation) {
      throw new NotFoundException(
        `Conversation with ID ${conversationId} not found`,
      );
    }
    return this.mapConversation(conversation);
  }

  async openConversation(dto: OpenConversationDto, user: AuthUser) {
    const { contextType, contextId } = this.parseContextInput(dto);
    const resolved = await this.resolveContext(contextType, contextId, user);

    try {
      const conversationId = await this.dataSource.transaction(
        async (manager) => {
          const convRepo = manager.getRepository(Conversation);
          let conversation = await convRepo.findOne({
            where: { contextType: resolved.contextType, contextId: resolved.contextId },
          });

          if (!conversation) {
            conversation = await convRepo.save(
              convRepo.create({
                contextType: resolved.contextType,
                contextId: resolved.contextId,
                applicationId:
                  resolved.contextType === ConversationContextType.APPLICATION
                    ? resolved.contextId
                    : null,
                proposalId:
                  resolved.contextType === ConversationContextType.PROPOSAL
                    ? resolved.contextId
                    : null,
                engagementId:
                  resolved.contextType === ConversationContextType.ENGAGEMENT
                    ? resolved.contextId
                    : null,
                lastMessageAt: null,
              }),
            );
          }

          await this.ensureParticipants(
            manager,
            conversation.id,
            resolved.participantUserIds,
          );

          return conversation.id;
        },
      );

      return this.getHydratedConversation(conversationId);
    } catch (error: unknown) {
      const pgError = error as {
        code?: string;
        driverError?: { code?: string };
      };
      if (
        pgError.code === "23505" ||
        pgError.driverError?.code === "23505"
      ) {
        const existing = await this.conversations.findOne({
          where: {
            contextType: resolved.contextType,
            contextId: resolved.contextId,
          },
        });
        if (existing) {
          return this.getHydratedConversation(existing.id);
        }
      }
      throw error;
    }
  }

  async findMyConversations(userId: string, query: QueryConversationDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const qb = this.conversations
      .createQueryBuilder("conversation")
      .innerJoin(
        "conversation.participants",
        "viewerParticipant",
        "viewerParticipant.userId = :userId",
        { userId },
      );

    if (query.contextType) {
      qb.andWhere("conversation.contextType = :contextType", {
        contextType: query.contextType,
      });
    }

    const total = await qb.getCount();
    if (total === 0) {
      return {
        data: [],
        total: 0,
        page,
        limit,
        totalPages: 0,
      };
    }

    const idRows = await qb
      .select("conversation.id", "id")
      .orderBy(
        "COALESCE(conversation.last_message_at, conversation.created_at)",
        "DESC",
      )
      .offset((page - 1) * limit)
      .limit(limit)
      .getRawMany<{ id: string }>();

    const ids = idRows.map((r) => r.id);
    const hydrated = ids.length
      ? await this.conversations.find({
          where: { id: In(ids) },
          relations: { participants: { user: true } },
        })
      : [];

    const byId = new Map(hydrated.map((c) => [c.id, this.mapConversation(c)]));
    const data = ids
      .map((id) => byId.get(id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  private async requireParticipant(
    conversationId: string,
    userId: string,
    manager?: EntityManager,
  ): Promise<{
    conversation: Conversation;
    participant: ConversationParticipant;
  }> {
    const convRepo = manager
      ? manager.getRepository(Conversation)
      : this.conversations;
    const partRepo = manager
      ? manager.getRepository(ConversationParticipant)
      : this.participants;

    const conversation = await convRepo.findOne({
      where: { id: conversationId },
    });
    if (!conversation) {
      throw new NotFoundException(
        `Conversation with ID ${conversationId} not found`,
      );
    }

    const participant = await partRepo.findOne({
      where: { conversationId, userId },
    });
    if (!participant) {
      throw new ForbiddenException(
        "You are not a participant of this conversation",
      );
    }

    return { conversation, participant };
  }

  async listMessages(
    conversationId: string,
    query: QueryMessageDto,
    userId: string,
  ) {
    const { participant } = await this.requireParticipant(conversationId, userId);

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const [items, total] = await this.messages.findAndCount({
      where: { conversationId },
      relations: { sender: true },
      order: { createdAt: "ASC" },
      skip: (page - 1) * limit,
      take: limit,
    });

    participant.lastReadAt = new Date();
    await this.participants.save(participant);
    await this.notificationsService.markConversationNotificationsRead(
      userId,
      conversationId,
    );

    return {
      data: items.map((m) => this.mapMessage(m)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async sendMessage(
    conversationId: string,
    dto: CreateMessageDto,
    userId: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const { conversation, participant } = await this.requireParticipant(
        conversationId,
        userId,
        manager,
      );

      const messageRepo = manager.getRepository(Message);
      const convRepo = manager.getRepository(Conversation);
      const partRepo = manager.getRepository(ConversationParticipant);
      const userRepo = manager.getRepository(User);

      const savedMessage = await messageRepo.save(
        messageRepo.create({
          conversationId,
          senderUserId: userId,
          content: dto.content,
        }),
      );

      conversation.lastMessageAt = savedMessage.createdAt;
      await convRepo.save(conversation);

      participant.lastReadAt = savedMessage.createdAt;
      await partRepo.save(participant);

      const sender = await userRepo.findOne({ where: { id: userId } });
      const allParticipants = await partRepo.find({
        where: { conversationId },
      });

      const recipientIds = allParticipants
        .map((p) => p.userId)
        .filter((uid) => uid !== userId);

      if (recipientIds.length > 0) {
        const preview =
          dto.content.length > 160
            ? `${dto.content.slice(0, 157)}...`
            : dto.content;
        const senderLabel = sender?.fullName ?? "A participant";

        await this.notificationsService.createNotifications(
          recipientIds.map((recipientId) => ({
            userId: recipientId,
            type: NotificationType.NEW_MESSAGE,
            title: `New message from ${senderLabel}`,
            body: preview,
            referenceType: "CONVERSATION",
            referenceId: conversationId,
          })),
          manager,
        );
      }

      const hydrated = await messageRepo.findOne({
        where: { id: savedMessage.id },
        relations: { sender: true },
      });

      return this.mapMessage(hydrated ?? savedMessage);
    });
  }
}
