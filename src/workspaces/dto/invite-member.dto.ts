import { IsEmail, IsNotEmpty, IsEnum, IsOptional } from 'class-validator';
import { WorkspaceMemberRole } from '../workspace-member.entity';

export class InviteMemberDto {
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsEnum(WorkspaceMemberRole)
  @IsOptional()
  role?: WorkspaceMemberRole;
}
