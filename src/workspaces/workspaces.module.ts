import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WorkspacesService } from './workspaces.service';
import { WorkspacesController } from './workspaces.controller';
import { Workspace } from './workspace.entity';
import { WorkspaceMember } from './workspace-member.entity';
import { UsersModule } from '../users/users.module';
import { WorkspaceGuard } from './guards/workspace.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([Workspace, WorkspaceMember]),
    UsersModule,
  ],
  providers: [WorkspacesService, WorkspaceGuard],
  controllers: [WorkspacesController],
  exports: [WorkspacesService, WorkspaceGuard],
})
export class WorkspacesModule {}
