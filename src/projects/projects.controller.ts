import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Query,
  ParseIntPipe,
  DefaultValuePipe,
  ForbiddenException,
} from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { WorkspaceGuard } from '../workspaces/guards/workspace.guard';
import { WorkspacesService } from '../workspaces/workspaces.service';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';

@ApiTags('projects')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceGuard)
@Controller('projects')
export class ProjectsController {
  constructor(
    private readonly projectsService: ProjectsService,
    private readonly workspacesService: WorkspacesService,
  ) {}

  @ApiOperation({ summary: 'Create project under workspace' })
  @Post()
  async create(@Body() createProjectDto: CreateProjectDto) {
    return this.projectsService.create(createProjectDto);
  }

  @ApiOperation({ summary: 'List projects in a workspace (paginated)' })
  @Get()
  async findAll(
    @Query('workspaceId') workspaceId: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ) {
    return this.projectsService.findAllForWorkspace(workspaceId, page, limit);
  }

  @ApiOperation({ summary: 'Get project details' })
  @Get(':id')
  async findOne(@Param('id') id: string, @GetUser('id') userId: string, @GetUser('role') globalRole: string) {
    const project = await this.projectsService.findOne(id);

    // Bypass workspace check for system ADMIN
    if (globalRole === 'ADMIN') {
      return project;
    }

    const isMember = await this.workspacesService.isMember(project.workspaceId, userId);
    if (!isMember) {
      throw new ForbiddenException('You are not a member of the workspace this project belongs to');
    }

    return project;
  }
}
