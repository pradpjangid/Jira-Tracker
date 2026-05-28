import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Task, TaskStatus, TaskPriority } from './task.entity';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { ProjectsService } from '../projects/projects.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task)
    private readonly taskRepository: Repository<Task>,
    private readonly projectsService: ProjectsService,
    private readonly activityLogsService: ActivityLogsService,
    private readonly notificationsService: NotificationsService,
  ) { }

  async create(creatorId: string, createTaskDto: CreateTaskDto): Promise<Task> {
    // Verify project exists
    const project = await this.projectsService.findOne(createTaskDto.projectId);

    // Verify parent task exists and is in the same project
    if (createTaskDto.parentId) {
      const parentTask = await this.taskRepository.findOne({ where: { id: createTaskDto.parentId } });
      if (!parentTask) {
        throw new NotFoundException(`Parent task with ID ${createTaskDto.parentId} not found`);
      }
      if (parentTask.projectId !== createTaskDto.projectId) {
        throw new BadRequestException('Parent task must belong to the same project');
      }
    }

    const task = this.taskRepository.create({
      ...createTaskDto,
      creatorId,
      dueDate: createTaskDto.dueDate ? new Date(createTaskDto.dueDate) : null,
    }) as Task;

    const savedTask = await this.taskRepository.save(task);

    // Log Activity
    await this.activityLogsService.log(savedTask.id, creatorId, 'TASK_CREATED', {
      title: savedTask.title,
    });

    // Notify assignee if set
    if (savedTask.assigneeId) {
      await this.notificationsService.sendAsync(
        savedTask.assigneeId,
        'TASK_ASSIGNMENT',
        `You have been assigned to task: "${savedTask.title}"`,
        savedTask.id,
      );
    }

    return savedTask;
  }

  async update(userId: string, id: string, updateTaskDto: UpdateTaskDto): Promise<Task> {
    const task = await this.findOne(id);

    const changes: any = {};
    const oldAssigneeId = task.assigneeId;
    const oldStatus = task.status;

    if (updateTaskDto.title && updateTaskDto.title !== task.title) {
      changes.title = { old: task.title, new: updateTaskDto.title };
      task.title = updateTaskDto.title;
    }

    if (updateTaskDto.description !== undefined && updateTaskDto.description !== task.description) {
      changes.description = { old: task.description, new: updateTaskDto.description };
      task.description = updateTaskDto.description;
    }

    if (updateTaskDto.status && updateTaskDto.status !== task.status) {
      changes.status = { old: task.status, new: updateTaskDto.status };
      task.status = updateTaskDto.status;
    }

    if (updateTaskDto.priority && updateTaskDto.priority !== task.priority) {
      changes.priority = { old: task.priority, new: updateTaskDto.priority };
      task.priority = updateTaskDto.priority;
    }

    if (updateTaskDto.dueDate !== undefined) {
      const newDate = updateTaskDto.dueDate ? new Date(updateTaskDto.dueDate) : null;
      const oldTime = task.dueDate ? task.dueDate.getTime() : null;
      const newTime = newDate ? newDate.getTime() : null;
      if (oldTime !== newTime) {
        changes.dueDate = { old: task.dueDate, new: newDate };
        task.dueDate = newDate;
      }
    }

    if (updateTaskDto.assigneeId !== undefined && updateTaskDto.assigneeId !== task.assigneeId) {
      changes.assigneeId = { old: task.assigneeId, new: updateTaskDto.assigneeId };
      task.assigneeId = updateTaskDto.assigneeId;
    }

    const updatedTask = await this.taskRepository.save(task);

    // Log Activity for each change
    if (Object.keys(changes).length > 0) {
      await this.activityLogsService.log(updatedTask.id, userId, 'TASK_UPDATED', changes);
    }

    // Process Async Notifications based on changes
    // 1. Assignee changed
    if (updateTaskDto.assigneeId && updateTaskDto.assigneeId !== oldAssigneeId) {
      await this.notificationsService.sendAsync(
        updateTaskDto.assigneeId,
        'TASK_ASSIGNMENT',
        `You have been assigned to task: "${updatedTask.title}"`,
        updatedTask.id,
      );
    }

    // 2. Status changed
    if (updateTaskDto.status && updateTaskDto.status !== oldStatus) {
      const statusMessage = `Task "${updatedTask.title}" status changed to ${updatedTask.status}`;
      // Notify Assignee
      if (updatedTask.assigneeId && updatedTask.assigneeId !== userId) {
        await this.notificationsService.sendAsync(
          updatedTask.assigneeId,
          updatedTask.status === TaskStatus.DONE ? 'TASK_COMPLETION' : 'TASK_UPDATED',
          statusMessage,
          updatedTask.id,
        );
      }
      // Notify Creator
      if (updatedTask.creatorId && updatedTask.creatorId !== userId) {
        await this.notificationsService.sendAsync(
          updatedTask.creatorId,
          updatedTask.status === TaskStatus.DONE ? 'TASK_COMPLETION' : 'TASK_UPDATED',
          statusMessage,
          updatedTask.id,
        );
      }
    }

    return updatedTask;
  }

  async findOne(id: string): Promise<Task> {
    const task = await this.taskRepository.findOne({
      where: { id },
      relations: { assignee: true, creator: true, project: true },
    });

    if (!task) {
      throw new NotFoundException(`Task with ID ${id} not found`);
    }

    return task;
  }

  async findProjectTasks(
    projectId: string,
    filters: { status?: TaskStatus; priority?: TaskPriority; assigneeId?: string; parentId?: string },
    page = 1,
    limit = 10,
  ) {
    const skip = (page - 1) * limit;

    const queryBuilder = this.taskRepository.createQueryBuilder('task');
    queryBuilder.where('task.projectId = :projectId', { projectId });

    if (filters.status) {
      queryBuilder.andWhere('task.status = :status', { status: filters.status });
    }

    if (filters.priority) {
      queryBuilder.andWhere('task.priority = :priority', { priority: filters.priority });
    }

    if (filters.assigneeId) {
      queryBuilder.andWhere('task.assigneeId = :assigneeId', { assigneeId: filters.assigneeId });
    }

    if (filters.parentId !== undefined) {
      if (filters.parentId === null || filters.parentId === 'null') {
        queryBuilder.andWhere('task.parentId IS NULL');
      } else {
        queryBuilder.andWhere('task.parentId = :parentId', { parentId: filters.parentId });
      }
    }

    queryBuilder
      .orderBy('task.createdAt', 'DESC')
      .take(limit)
      .skip(skip);

    const [tasks, total] = await queryBuilder.getManyAndCount();

    return {
      data: tasks,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getSubtasksRecursive(taskId: string): Promise<Task[]> {
    const rawTasks = await this.taskRepository.query(
      `WITH RECURSIVE subtask_cte AS (
        SELECT id, title, description, status, priority, "dueDate", "projectId", "assigneeId", "creatorId", "parentId", "createdAt", "updatedAt"
        FROM tasks
        WHERE "parentId" = $1
        UNION ALL
        SELECT t.id, t.title, t.description, t.status, t.priority, t."dueDate", t."projectId", t."assigneeId", t."creatorId", t."parentId", t."createdAt", t."updatedAt"
        FROM tasks t
        INNER JOIN subtask_cte s ON t."parentId" = s.id
      )
      SELECT * FROM subtask_cte;`,
      [taskId],
    );
    return rawTasks;
  }

  async getSubtasksTree(taskId: string): Promise<any> {
    const task = await this.findOne(taskId);
    const descendants = await this.getSubtasksRecursive(taskId);

    // Build the tree in O(N) memory/time
    const taskMap = new Map<string, any>();
    taskMap.set(task.id, { ...task, subtasks: [] });

    for (const d of descendants) {
      taskMap.set(d.id, {
        id: d.id,
        title: d.title,
        description: d.description,
        status: d.status,
        priority: d.priority,
        dueDate: d.dueDate,
        projectId: d.projectId,
        assigneeId: d.assigneeId,
        creatorId: d.creatorId,
        parentId: d.parentId,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
        subtasks: [],
      });
    }

    const tree = taskMap.get(task.id);

    for (const d of descendants) {
      const parentNode = taskMap.get(d.parentId);
      if (parentNode) {
        parentNode.subtasks.push(taskMap.get(d.id));
      }
    }

    return tree;
  }

  async delete(id: string): Promise<void> {
    const result = await this.taskRepository.delete(id);
    if (result.affected === 0) {
      throw new NotFoundException(`Task with ID ${id} not found`);
    }
  }
}
