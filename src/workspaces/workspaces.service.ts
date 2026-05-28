import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Workspace } from './workspace.entity';
import { WorkspaceMember, WorkspaceMemberRole } from './workspace-member.entity';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { UsersService } from '../users/users.service';

@Injectable()
export class WorkspacesService {
  constructor(
    @InjectRepository(Workspace)
    private readonly workspaceRepository: Repository<Workspace>,
    @InjectRepository(WorkspaceMember)
    private readonly memberRepository: Repository<WorkspaceMember>,
    private readonly usersService: UsersService,
  ) { }

  async create(userId: string, createWorkspaceDto: CreateWorkspaceDto): Promise<Workspace> {
    const workspace = this.workspaceRepository.create({
      ...createWorkspaceDto,
      ownerId: userId,
    });

    const savedWorkspace = await this.workspaceRepository.save(workspace);

    // Automatically add the creator as Workspace Admin
    const member = this.memberRepository.create({
      workspaceId: savedWorkspace.id,
      userId: userId,
      role: WorkspaceMemberRole.ADMIN,
    });
    await this.memberRepository.save(member);

    return savedWorkspace;
  }

  async findAllForUser(userId: string, page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    const [memberships, total] = await this.memberRepository.findAndCount({
      where: { userId },
      relations: { workspace: true },
      take: limit,
      skip,
      order: { createdAt: 'DESC' },
    });

    return {
      data: memberships.map((m) => m.workspace),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string): Promise<Workspace> {
    const workspace = await this.workspaceRepository.findOne({
      where: { id },
      relations: { owner: true },
    });

    if (!workspace) {
      throw new NotFoundException(`Workspace with ID ${id} not found`);
    }

    return workspace;
  }

  async inviteMember(workspaceId: string, inviteMemberDto: InviteMemberDto): Promise<WorkspaceMember> {
    await this.findOne(workspaceId); // Checks if workspace exists

    const user = await this.usersService.findOneByEmail(inviteMemberDto.email);
    if (!user) {
      throw new NotFoundException(`User with email ${inviteMemberDto.email} not found`);
    }

    const existingMember = await this.memberRepository.findOne({
      where: { workspaceId, userId: user.id },
    });
    if (existingMember) {
      throw new ConflictException('User is already a member of this workspace');
    }

    const member = this.memberRepository.create({
      workspaceId,
      userId: user.id,
      role: inviteMemberDto.role || WorkspaceMemberRole.MEMBER,
    });

    return this.memberRepository.save(member);
  }

  async removeMember(workspaceId: string, userId: string): Promise<void> {
    const workspace = await this.findOne(workspaceId);
    if (workspace.ownerId === userId) {
      throw new ForbiddenException('Cannot remove the workspace owner');
    }

    const result = await this.memberRepository.delete({ workspaceId, userId });
    if (result.affected === 0) {
      throw new NotFoundException('Member not found in this workspace');
    }
  }

  async updateMemberRole(
    workspaceId: string,
    userId: string,
    updateMemberRoleDto: UpdateMemberRoleDto,
  ): Promise<WorkspaceMember> {
    const workspace = await this.findOne(workspaceId);
    if (workspace.ownerId === userId) {
      throw new ForbiddenException('Cannot change the workspace role of the owner');
    }

    const member = await this.memberRepository.findOne({
      where: { workspaceId, userId },
    });
    if (!member) {
      throw new NotFoundException('Member not found in this workspace');
    }

    member.role = updateMemberRoleDto.role;
    return this.memberRepository.save(member);
  }

  async findMembers(workspaceId: string): Promise<WorkspaceMember[]> {
    return this.memberRepository.find({
      where: { workspaceId },
      relations: { user: true },
    });
  }

  async isMember(workspaceId: string, userId: string): Promise<boolean> {
    const count = await this.memberRepository.count({
      where: { workspaceId, userId },
    });
    return count > 0;
  }

  async getMemberRole(workspaceId: string, userId: string): Promise<WorkspaceMemberRole | null> {
    const member = await this.memberRepository.findOne({
      where: { workspaceId, userId },
    });
    return member ? member.role : null;
  }
}
