import { IsEnum, IsNotEmpty } from 'class-validator';
import { WorkspaceMemberRole } from '../workspace-member.entity';

export class UpdateMemberRoleDto {
  @IsEnum(WorkspaceMemberRole)
  @IsNotEmpty()
  role: WorkspaceMemberRole;
}
