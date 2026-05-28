import { Controller, Post, Get, Body, Param, UseGuards, ForbiddenException } from '@nestjs/common';
import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TasksService } from '../tasks/tasks.service';
import { WorkspacesService } from '../workspaces/workspaces.service';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';

@ApiTags('comments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('tasks/:taskId/comments')
export class CommentsController {
  constructor(
    private readonly commentsService: CommentsService,
    private readonly tasksService: TasksService,
    private readonly workspacesService: WorkspacesService,
  ) {}

  @ApiOperation({ summary: 'Post comment to task' })
  @Post()
  async create(
    @Param('taskId') taskId: string,
    @GetUser('id') userId: string,
    @GetUser('name') userName: string,
    @GetUser('role') globalRole: string,
    @Body() createCommentDto: CreateCommentDto,
  ) {
    const task = await this.tasksService.findOne(taskId);
    if (globalRole !== 'ADMIN') {
      const isMember = await this.workspacesService.isMember(task.project.workspaceId, userId);
      if (!isMember) {
        throw new ForbiddenException('You are not a member of the workspace this task belongs to');
      }
    }
    return this.commentsService.create(userId, userName, taskId, createCommentDto);
  }

  @ApiOperation({ summary: 'List comments on a task' })
  @Get()
  async findAll(
    @Param('taskId') taskId: string,
    @GetUser('id') userId: string,
    @GetUser('role') globalRole: string,
  ) {
    const task = await this.tasksService.findOne(taskId);
    if (globalRole !== 'ADMIN') {
      const isMember = await this.workspacesService.isMember(task.project.workspaceId, userId);
      if (!isMember) {
        throw new ForbiddenException('You are not a member of the workspace this task belongs to');
      }
    }
    return this.commentsService.findAllForTask(taskId);
  }
}
