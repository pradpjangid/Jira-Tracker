import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not, Between } from 'typeorm';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Task, TaskStatus } from '../tasks/task.entity';
import { Notification } from '../notifications/notification.entity';

@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);

  constructor(
    @InjectRepository(Task)
    private readonly taskRepository: Repository<Task>,
    @InjectRepository(Notification)
    private readonly notificationRepository: Repository<Notification>,
    @InjectQueue('reminder-queue')
    private readonly reminderQueue: Queue,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async checkDueTasks() {
    this.logger.log('Scanning for upcoming tasks due in the next 24 hours...');

    const now = new Date();
    const twentyFourHoursLater = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const upcomingTasks = await this.taskRepository.find({
      where: {
        status: Not(TaskStatus.DONE),
        dueDate: Between(now, twentyFourHoursLater),
      },
    });

    this.logger.log(`Found ${upcomingTasks.length} active tasks due soon.`);

    for (const task of upcomingTasks) {
      if (!task.assigneeId) {
        continue;
      }

      // Check if a reminder has already been created for this task/user
      const existingReminder = await this.notificationRepository.findOne({
        where: {
          taskId: task.id,
          userId: task.assigneeId,
          type: 'DUE_REMINDER',
        },
      });

      if (!existingReminder) {
        this.logger.log(`Queuing due reminder for task: "${task.title}" (Assignee: ${task.assigneeId})`);

        await this.reminderQueue.add(
          'send-reminder',
          {
            userId: task.assigneeId,
            taskId: task.id,
            title: task.title,
            dueDate: task.dueDate,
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
    }
  }
}
