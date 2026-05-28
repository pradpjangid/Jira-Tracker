import { SetMetadata } from '@nestjs/common';
import { WorkspaceMemberRole } from '../workspace-member.entity';

export const WORKSPACE_ROLES_KEY = 'workspace_roles';
export const WorkspaceRoles = (...roles: WorkspaceMemberRole[]) => SetMetadata(WORKSPACE_ROLES_KEY, roles);
