import { Entity, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
import { BaseEntity } from '../common/base.entity';
import { User } from '../users/user.entity';
import { Task } from '../tasks/task.entity';

@Entity('notifications')
export class Notification extends BaseEntity {
  @Column()
  @Index()
  userId: string;

  @ManyToOne(() => User, (user) => user.notifications, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column()
  type: string;

  @Column({ type: 'text' })
  message: string;

  @Column({ default: false })
  @Index()
  isRead: boolean;

  @Column({ nullable: true })
  taskId: string;

  @ManyToOne(() => Task, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'taskId' })
  task: Task;
}
