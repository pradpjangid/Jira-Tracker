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
} from '@nestjs/common';
import { WorkspacesService } from './workspaces.service';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { WorkspaceGuard } from './guards/workspace.guard';
import { WorkspaceRoles } from './decorators/workspace-roles.decorator';
import { WorkspaceMemberRole } from './workspace-member.entity';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { ApiBearerAuth, ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

@ApiTags('workspaces')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceGuard)
@Controller('workspaces')
export class WorkspacesController {
  constructor(private readonly workspacesService: WorkspacesService) {}

  @ApiOperation({ summary: 'Create workspace' })
  @Post()
  async create(@GetUser('id') userId: string, @Body() createWorkspaceDto: CreateWorkspaceDto) {
    return this.workspacesService.create(userId, createWorkspaceDto);
  }

  @ApiOperation({ summary: 'List user workspaces (paginated)' })
  @Get()
  async findAll(
    @GetUser('id') userId: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ) {
    return this.workspacesService.findAllForUser(userId, page, limit);
  }

  @ApiOperation({ summary: 'Get workspace details' })
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.workspacesService.findOne(id);
  }

  @ApiOperation({ summary: 'List workspace members' })
  @Get(':id/members')
  async findMembers(@Param('id') id: string) {
    return this.workspacesService.findMembers(id);
  }

  @ApiOperation({ summary: 'Invite a user to the workspace' })
  @WorkspaceRoles(WorkspaceMemberRole.ADMIN)
  @Post(':id/members')
  async inviteMember(@Param('id') id: string, @Body() inviteMemberDto: InviteMemberDto) {
    return this.workspacesService.inviteMember(id, inviteMemberDto);
  }

  @ApiOperation({ summary: 'Update member role in the workspace' })
  @WorkspaceRoles(WorkspaceMemberRole.ADMIN)
  @Patch(':id/members/:userId')
  async updateMemberRole(
    @Param('id') id: string,
    @Param('userId') userId: string,
    @Body() updateMemberRoleDto: UpdateMemberRoleDto,
  ) {
    return this.workspacesService.updateMemberRole(id, userId, updateMemberRoleDto);
  }

  @ApiOperation({ summary: 'Remove a member from the workspace' })
  @WorkspaceRoles(WorkspaceMemberRole.ADMIN)
  @Delete(':id/members/:userId')
  async removeMember(@Param('id') id: string, @Param('userId') userId: string) {
    return this.workspacesService.removeMember(id, userId);
  }
}
