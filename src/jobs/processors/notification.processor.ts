import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { NotificationsService } from '../../notifications/notifications.service';

@Processor('notification-queue')
export class NotificationProcessor extends WorkerHost {
  constructor(private readonly notificationsService: NotificationsService) {
    super();
  }

  async process(job: Job<any>): Promise<any> {
    const { userId, type, message, taskId } = job.data;
    // Persist notification in database
    return this.notificationsService.create(userId, type, message, taskId);
  }
}
