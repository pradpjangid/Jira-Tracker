import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { NotificationsService } from '../../notifications/notifications.service';

@Processor('reminder-queue')
export class ReminderProcessor extends WorkerHost {
  constructor(private readonly notificationsService: NotificationsService) {
    super();
  }

  async process(job: Job<any>): Promise<any> {
    const { userId, taskId, title, dueDate } = job.data;
    const formattedDate = new Date(dueDate).toLocaleString();
    const message = `Reminder: Task "${title}" is due soon on ${formattedDate}`;

    // Create the due reminder notification in database
    return this.notificationsService.create(userId, 'DUE_REMINDER', message, taskId);
  }
}
