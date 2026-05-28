import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Notification } from './notification.entity';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationRepository: Repository<Notification>,
    @InjectQueue('notification-queue')
    private readonly notificationQueue: Queue,
  ) {}

  async create(userId: string, type: string, message: string, taskId?: string): Promise<Notification> {
    const notification = this.notificationRepository.create({
      userId,
      type,
      message,
      taskId,
    });
    return this.notificationRepository.save(notification);
  }

  async sendAsync(userId: string, type: string, message: string, taskId?: string): Promise<void> {
    // Add job to BullMQ queue for async worker processing
    await this.notificationQueue.add(
      'send-notification',
      {
        userId,
        type,
        message,
        taskId,
      },
      {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
      },
    );
  }

  async findAllForUser(userId: string, page = 1, limit = 10) {
    const skip = (page - 1) * limit;
    const [notifications, total] = await this.notificationRepository.findAndCount({
      where: { userId },
      take: limit,
      skip,
      order: { createdAt: 'DESC' },
    });

    return {
      data: notifications,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async markAsRead(id: string, userId: string): Promise<Notification> {
    const notification = await this.notificationRepository.findOne({ where: { id, userId } });
    if (!notification) {
      throw new NotFoundException(`Notification with ID ${id} not found`);
    }
    notification.isRead = true;
    return this.notificationRepository.save(notification);
  }

  async markAllAsRead(userId: string): Promise<void> {
    await this.notificationRepository.update({ userId, isRead: false }, { isRead: true });
  }
}
