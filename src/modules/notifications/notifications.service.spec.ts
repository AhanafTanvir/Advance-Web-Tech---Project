import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";

import { Notification } from "./entities/notification.entity";
import { NotificationType } from "./enums/notification-type.enum";
import { NotificationsService } from "./notifications.service";

describe("NotificationsService", () => {
  let service: NotificationsService;
  let repo: any;
  let qb: any;
  let updateQb: any;

  beforeEach(async () => {
    qb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
    };
    updateQb = {
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue({ affected: 3 }),
    };

    repo = {
      create: jest.fn((data) => ({ id: "notif-1", ...data })),
      save: jest.fn(async (data) => data),
      findOne: jest.fn(),
      count: jest.fn().mockResolvedValue(2),
      createQueryBuilder: jest.fn((alias?: string) =>
        alias ? qb : updateQb,
      ),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: getRepositoryToken(Notification), useValue: repo },
      ],
    }).compile();

    service = moduleRef.get(NotificationsService);
  });

  it("lists notifications for the logged-in user with unread count and filters", async () => {
    const sample = {
      id: "notif-1",
      userId: "user-1",
      type: NotificationType.NEW_MESSAGE,
      title: "New message",
      body: "Hello",
      isRead: false,
    };
    qb.getManyAndCount.mockResolvedValue([[sample], 1]);
    repo.count.mockResolvedValue(1);

    const res = await service.findMine("user-1", {
      page: 1,
      limit: 10,
      isRead: false,
      type: NotificationType.NEW_MESSAGE,
    });

    expect(qb.where).toHaveBeenCalledWith("notification.userId = :userId", {
      userId: "user-1",
    });
    expect(qb.andWhere).toHaveBeenCalledWith(
      "notification.isRead = :isRead",
      { isRead: false },
    );
    expect(qb.andWhere).toHaveBeenCalledWith("notification.type = :type", {
      type: NotificationType.NEW_MESSAGE,
    });
    expect(res).toEqual({
      data: [sample],
      total: 1,
      unreadCount: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    });
  });

  it("throws NotFoundException when marking a missing notification as read", async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.markAsRead("missing-id", "user-1")).rejects.toThrow(
      NotFoundException,
    );
  });

  it("throws ForbiddenException when a non-owner tries to mark a notification as read", async () => {
    repo.findOne.mockResolvedValue({
      id: "notif-1",
      userId: "other-user",
      isRead: false,
    });

    await expect(service.markAsRead("notif-1", "user-1")).rejects.toThrow(
      ForbiddenException,
    );
  });

  it("marks an unread notification as read for its owner", async () => {
    repo.findOne.mockResolvedValue({
      id: "notif-1",
      userId: "user-1",
      isRead: false,
      readAt: null,
    });

    const result = await service.markAsRead("notif-1", "user-1");

    expect(result.isRead).toBe(true);
    expect(result.readAt).toBeInstanceOf(Date);
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  it("returns already-read notification without unnecessary write", async () => {
    const existing = {
      id: "notif-1",
      userId: "user-1",
      isRead: true,
      readAt: new Date("2026-01-01T00:00:00.000Z"),
    };
    repo.findOne.mockResolvedValue(existing);

    const result = await service.markAsRead("notif-1", "user-1");

    expect(result).toBe(existing);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it("marks all unread notifications as read for the logged-in user", async () => {
    const result = await service.markAllAsRead("user-1");

    expect(updateQb.where).toHaveBeenCalledWith(
      "user_id = :userId AND is_read = false",
      { userId: "user-1" },
    );
    expect(result).toEqual({
      updatedCount: 3,
      message: "All notifications marked as read",
    });
  });
});
