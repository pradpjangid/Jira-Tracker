import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { WorkspacesService } from '../workspaces.service';
import { WORKSPACE_ROLES_KEY } from '../decorators/workspace-roles.decorator';
import { WorkspaceMemberRole } from '../workspace-member.entity';

@Injectable()
export class WorkspaceGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly workspacesService: WorkspacesService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user) {
      return false;
    }

    // App-level ADMIN bypasses workspace checks
    if (user.role === 'ADMIN') {
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<WorkspaceMemberRole[]>(WORKSPACE_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // Extract workspaceId from params, query, or body
    const workspaceId =
      request.params.workspaceId ||
      request.params.id || // For /workspaces/:id routes
      request.query.workspaceId ||
      request.body.workspaceId;

    if (!workspaceId) {
      // If workspaceId is not present in request parameters, defer checks to services/controllers
      return true;
    }

    const isMember = await this.workspacesService.isMember(workspaceId, user.id);
    if (!isMember) {
      throw new ForbiddenException('You are not a member of this workspace');
    }

    if (requiredRoles && requiredRoles.length > 0) {
      const userRole = await this.workspacesService.getMemberRole(workspaceId, user.id);
      if (!userRole || !requiredRoles.includes(userRole)) {
        throw new ForbiddenException('You do not have the required workspace permissions');
      }
    }

    return true;
  }
}
