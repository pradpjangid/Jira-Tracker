import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ActivityLog } from './activity-log.entity';

@Injectable()
export class ActivityLogsService {
  constructor(
    @InjectRepository(ActivityLog)
    private readonly logRepository: Repository<ActivityLog>,
  ) {}

  async log(taskId: string, userId: string, action: string, details?: any): Promise<ActivityLog> {
    const log = this.logRepository.create({
      taskId,
      userId,
      action,
      details,
    });
    return this.logRepository.save(log);
  }

  async findByTask(taskId: string): Promise<ActivityLog[]> {
    return this.logRepository.find({
      where: { taskId },
      relations: { user: true },
      order: { createdAt: 'DESC' },
    });
  }
}
