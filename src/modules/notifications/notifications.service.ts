import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";

import { Notification } from "./entities/notification.entity";
import { NotificationType } from "./enums/notification-type.enum";
import { QueryNotificationDto } from "./dto/query-notification.dto";

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  referenceType?: string | null;
  referenceId?: string | null;
}

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notifications: Repository<Notification>,
  ) {}

  async createNotification(
    input: CreateNotificationInput,
    manager?: EntityManager,
  ): Promise<Notification> {
    const repo = manager
      ? manager.getRepository(Notification)
      : this.notifications;
    const entity = repo.create({
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
      isRead: false,
      readAt: null,
    });
    return repo.save(entity);
  }

  async createNotifications(
    inputs: CreateNotificationInput[],
    manager?: EntityManager,
  ): Promise<Notification[]> {
    if (!inputs.length) return [];
    const repo = manager
      ? manager.getRepository(Notification)
      : this.notifications;
    const entities = inputs.map((input) =>
      repo.create({
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.body,
        referenceType: input.referenceType ?? null,
        referenceId: input.referenceId ?? null,
        isRead: false,
        readAt: null,
      }),
    );
    return repo.save(entities);
  }

  async findMine(userId: string, query: QueryNotificationDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const qb = this.notifications
      .createQueryBuilder("notification")
      .where("notification.userId = :userId", { userId });

    if (query.isRead !== undefined) {
      qb.andWhere("notification.isRead = :isRead", { isRead: query.isRead });
    }
    if (query.type) {
      qb.andWhere("notification.type = :type", { type: query.type });
    }

    const [[data, total], unreadCount] = await Promise.all([
      qb
        .orderBy("notification.createdAt", "DESC")
        .skip((page - 1) * limit)
        .take(limit)
        .getManyAndCount(),
      this.notifications.count({ where: { userId, isRead: false } }),
    ]);

    return {
      data,
      total,
      unreadCount,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async markAsRead(id: string, userId: string): Promise<Notification> {
    const notification = await this.notifications.findOne({ where: { id } });
    if (!notification) {
      throw new NotFoundException(`Notification with ID ${id} not found`);
    }
    if (notification.userId !== userId) {
      throw new ForbiddenException(
        "You can only mark your own notifications as read",
      );
    }

    if (!notification.isRead) {
      notification.isRead = true;
      notification.readAt = new Date();
      return this.notifications.save(notification);
    }

    return notification;
  }

  async markAllAsRead(userId: string) {
    const now = new Date();
    const result = await this.notifications
      .createQueryBuilder()
      .update(Notification)
      .set({ isRead: true, readAt: now })
      .where("user_id = :userId AND is_read = false", { userId })
      .execute();

    return {
      updatedCount: result.affected ?? 0,
      message: "All notifications marked as read",
    };
  }

  /** Clears unread message notifications once their thread is opened. */
  async markConversationNotificationsRead(
    userId: string,
    conversationId: string,
  ) {
    const now = new Date();
    const result = await this.notifications
      .createQueryBuilder()
      .update(Notification)
      .set({ isRead: true, readAt: now })
      .where("user_id = :userId", { userId })
      .andWhere("type = :type", { type: NotificationType.NEW_MESSAGE })
      .andWhere("reference_type = :referenceType", {
        referenceType: "CONVERSATION",
      })
      .andWhere("reference_id = :conversationId", { conversationId })
      .andWhere("is_read = false")
      .execute();

    return { updatedCount: result.affected ?? 0 };
  }
}
