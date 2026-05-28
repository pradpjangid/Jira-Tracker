import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
  ParseIntPipe,
  DefaultValuePipe,
  ForbiddenException,
} from '@nestjs/common';
import { TasksService } from './tasks.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { WorkspaceGuard } from '../workspaces/guards/workspace.guard';
import { WorkspacesService } from '../workspaces/workspaces.service';
import { ProjectsService } from '../projects/projects.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { TaskStatus, TaskPriority } from './task.entity';

@ApiTags('tasks')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceGuard)
@Controller('tasks')
export class TasksController {
  constructor(
    private readonly tasksService: TasksService,
    private readonly projectsService: ProjectsService,
    private readonly workspacesService: WorkspacesService,
    private readonly activityLogsService: ActivityLogsService,
  ) { }

  @ApiOperation({ summary: 'Create task' })
  @Post()
  async create(@GetUser('id') userId: string, @GetUser('role') globalRole: string, @Body() createTaskDto: CreateTaskDto) {
    const project = await this.projectsService.findOne(createTaskDto.projectId);
    if (globalRole !== 'ADMIN') {
      const isMember = await this.workspacesService.isMember(project.workspaceId, userId);
      if (!isMember) {
        throw new ForbiddenException('You are not a member of the workspace this project belongs to');
      }
    }
    return this.tasksService.create(userId, createTaskDto);
  }

  @ApiOperation({ summary: 'List project tasks (paginated)' })
  @Get()
  async findAll(
    @GetUser('id') userId: string,
    @GetUser('role') globalRole: string,
    @Query('projectId') projectId: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('status') status?: TaskStatus,
    @Query('priority') priority?: TaskPriority,
    @Query('assigneeId') assigneeId?: string,
    @Query('parentId') parentId?: string,
  ) {
    const project = await this.projectsService.findOne(projectId);
    if (globalRole !== 'ADMIN') {
      const isMember = await this.workspacesService.isMember(project.workspaceId, userId);
      if (!isMember) {
        throw new ForbiddenException('You are not a member of the workspace this project belongs to');
      }
    }
    return this.tasksService.findProjectTasks(projectId, { status, priority, assigneeId, parentId }, page, limit);
  }

  @ApiOperation({ summary: 'Get task details' })
  @Get(':id')
  async findOne(@Param('id') id: string, @GetUser('id') userId: string, @GetUser('role') globalRole: string) {
    const task = await this.tasksService.findOne(id);
    if (globalRole !== 'ADMIN') {
      const isMember = await this.workspacesService.isMember(task.project.workspaceId, userId);
      if (!isMember) {
        throw new ForbiddenException('You are not a member of the workspace this task belongs to');
      }
    }
    return task;
  }

  @ApiOperation({ summary: 'Update task' })
  @Patch(':id')
  async update(
    @Param('id') id: string,
    @GetUser('id') userId: string,
    @GetUser('role') globalRole: string,
    @Body() updateTaskDto: UpdateTaskDto,
  ) {
    const task = await this.tasksService.findOne(id);
    if (globalRole !== 'ADMIN') {
      const isMember = await this.workspacesService.isMember(task.project.workspaceId, userId);
      if (!isMember) {
        throw new ForbiddenException('You are not a member of the workspace this task belongs to');
      }
    }
    return this.tasksService.update(userId, id, updateTaskDto);
  }

  @ApiOperation({ summary: 'Delete task' })
  @Delete(':id')
  async delete(@Param('id') id: string, @GetUser('id') userId: string, @GetUser('role') globalRole: string) {
    const task = await this.tasksService.findOne(id);
    if (globalRole !== 'ADMIN') {
      const isMember = await this.workspacesService.isMember(task.project.workspaceId, userId);
      if (!isMember) {
        throw new ForbiddenException('You are not a member of the workspace this task belongs to');
      }
    }
    await this.tasksService.delete(id);
    return { success: true };
  }

  @ApiOperation({ summary: 'Get recursive subtask tree' })
  @Get(':id/subtasks')
  async getSubtasksTree(@Param('id') id: string, @GetUser('id') userId: string, @GetUser('role') globalRole: string) {
    const task = await this.tasksService.findOne(id);
    if (globalRole !== 'ADMIN') {
      const isMember = await this.workspacesService.isMember(task.project.workspaceId, userId);
      if (!isMember) {
        throw new ForbiddenException('You are not a member of the workspace this task belongs to');
      }
    }
    return this.tasksService.getSubtasksTree(id);
  }

  @ApiOperation({ summary: 'Get task activity history log' })
  @Get(':id/activity')
  async getActivityLog(@Param('id') id: string, @GetUser('id') userId: string, @GetUser('role') globalRole: string) {
    const task = await this.tasksService.findOne(id);
    if (globalRole !== 'ADMIN') {
      const isMember = await this.workspacesService.isMember(task.project.workspaceId, userId);
      if (!isMember) {
        throw new ForbiddenException('You are not a member of the workspace this task belongs to');
      }
    }
    return this.activityLogsService.findByTask(id);
  }
}
