import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Notification } from './entities/notification.entity';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { UsersService } from '../users/users.service';
import { PaginationDto } from '../common/dto/pagination.dto';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationRepo: Repository<Notification>,
    private readonly usersService: UsersService,
  ) {}

  // ─── Create ───────────────────────────────────────────────────────────────────

  async create(dto: CreateNotificationDto): Promise<Notification> {
    const notification = this.notificationRepo.create({
      userId: dto.userId,
      title: dto.title,
      body: dto.body ?? null,
      type: dto.type,
      referenceId: dto.referenceId ?? null,
      isRead: false,
    });

    const saved = await this.notificationRepo.save(notification);

    // Attempt FCM push — fire and forget, never block the main flow
    this.pushToDevice(dto.userId, dto.title, dto.body ?? '').catch(() => {
      // Silently fail — push is best effort
    });

    return saved;
  }

  // ─── Find all for user ────────────────────────────────────────────────────────

  async findAllForUser(
    userId: string,
    pagination: PaginationDto,
    unreadOnly = false,
  ): Promise<{ data: Notification[]; total: number; unreadCount: number }> {
    const query = this.notificationRepo
      .createQueryBuilder('notification')
      .where('notification.userId = :userId', { userId });

    if (unreadOnly) {
      query.andWhere('notification.isRead = false');
    }

    const [data, total] = await query
      .orderBy('notification.createdAt', 'DESC')
      .skip(pagination.skip)
      .take(pagination.limit)
      .getManyAndCount();

    const unreadCount = await this.notificationRepo.count({
      where: { userId, isRead: false },
    });

    return { data, total, unreadCount };
  }

  // ─── Mark one as read ─────────────────────────────────────────────────────────

  async markAsRead(id: string, userId: string): Promise<void> {
    const notification = await this.notificationRepo.findOne({
      where: { id, userId },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    await this.notificationRepo.update(id, { isRead: true });
  }

  // ─── Mark all as read ─────────────────────────────────────────────────────────

  async markAllAsRead(userId: string): Promise<void> {
    await this.notificationRepo.update(
      { userId, isRead: false },
      { isRead: true },
    );
  }

  // ─── Delete one ───────────────────────────────────────────────────────────────

  async delete(id: string, userId: string): Promise<void> {
    const notification = await this.notificationRepo.findOne({
      where: { id, userId },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    await this.notificationRepo.delete(id);
  }

  // ─── Delete all read ──────────────────────────────────────────────────────────

  async deleteAllRead(userId: string): Promise<void> {
    await this.notificationRepo.delete({ userId, isRead: true });
  }

  // ─── Unread count ─────────────────────────────────────────────────────────────

  async getUnreadCount(userId: string): Promise<number> {
    return this.notificationRepo.count({
      where: { userId, isRead: false },
    });
  }

  // ─── System broadcast ─────────────────────────────────────────────────────────

  async broadcast(title: string, body: string): Promise<void> {
    // Send a system notification to all active users
    // Done in chunks to avoid memory issues on large user tables
    const batchSize = 100;
    let page = 0;

    while (true) {
      const users = await this.usersService['userRepo']?.find
        ? this.usersService['userRepo'].find({
            where: { status: 'active' },
            skip: page * batchSize,
            take: batchSize,
            select: ['id'],
          })
        : [];

      const resolved = await users;
      if (!resolved || resolved.length === 0) break;

      const notifications = resolved.map((user) =>
        this.notificationRepo.create({
          userId: user.id,
          title,
          body,
          type: 'system',
          isRead: false,
        }),
      );

      await this.notificationRepo.save(notifications);
      page++;

      if (resolved.length < batchSize) break;
    }
  }

  // ─── FCM Push (best effort) ───────────────────────────────────────────────────

  private async pushToDevice(
    userId: string,
    title: string,
    body: string,
  ): Promise<void> {
    const user = await this.usersService.findById(userId);

    if (!user.fcmToken) return;

    // FCM HTTP v1 API call
    // When you add Firebase Admin SDK later, replace this with:
    // await firebaseAdmin.messaging().send({ token, notification: { title, body } })
    // For now this is a placeholder that logs intent
    console.log(
      `[FCM] Push to user ${userId} | token: ${user.fcmToken.slice(0, 10)}... | ${title}`,
    );
  }
}