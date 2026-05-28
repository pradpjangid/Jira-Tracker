import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Comment } from './comment.entity';
import { CreateCommentDto } from './dto/create-comment.dto';
import { TasksService } from '../tasks/tasks.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class CommentsService {
  constructor(
    @InjectRepository(Comment)
    private readonly commentRepository: Repository<Comment>,
    private readonly tasksService: TasksService,
    private readonly activityLogsService: ActivityLogsService,
    private readonly notificationsService: NotificationsService,
  ) { }

  async create(
    userId: string,
    userName: string,
    taskId: string,
    createCommentDto: CreateCommentDto,
  ): Promise<Comment> {
    const task = await this.tasksService.findOne(taskId);

    const comment = this.commentRepository.create({
      ...createCommentDto,
      taskId,
      userId,
    });

    const savedComment = await this.commentRepository.save(comment);

    // Log Activity
    await this.activityLogsService.log(taskId, userId, 'COMMENT_ADDED', {
      commentId: savedComment.id,
      contentPreview: savedComment.content.substring(0, 50),
    });

    // Notify Task Assignee & Creator (excluding the commenter)
    const notificationMessage = `"${userName}" commented on task: "${task.title}"`;
    if (task.assigneeId && task.assigneeId !== userId) {
      await this.notificationsService.sendAsync(task.assigneeId, 'COMMENT_ADDED', notificationMessage, taskId);
    }
    if (task.creatorId && task.creatorId !== userId && task.creatorId !== task.assigneeId) {
      await this.notificationsService.sendAsync(task.creatorId, 'COMMENT_ADDED', notificationMessage, taskId);
    }

    return savedComment;
  }

  async findAllForTask(taskId: string): Promise<Comment[]> {
    // Verify task exists
    await this.tasksService.findOne(taskId);

    return this.commentRepository.find({
      where: { taskId },
      relations: {
        user: true
      },
      order: { createdAt: 'ASC' },
    });
  }
}
