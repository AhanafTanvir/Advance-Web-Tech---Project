import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";

import { User } from "@/modules/users/entities/user.entity";
import { NotificationType } from "../enums/notification-type.enum";

@Entity({ name: "notifications" })
@Index("IDX_notifications_user_created", ["userId", "createdAt"])
@Index("IDX_notifications_user_is_read", ["userId", "isRead"])
export class Notification {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid", name: "user_id" })
  userId!: string;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: User;

  @Column({
    type: "enum",
    enum: NotificationType,
    enumName: "notifications_type_enum",
    default: NotificationType.SYSTEM,
  })
  type!: NotificationType;

  @Column({ type: "varchar", length: 200 })
  title!: string;

  @Column({ type: "text" })
  body!: string;

  @Column({ type: "varchar", length: 50, name: "reference_type", nullable: true })
  referenceType!: string | null;

  @Column({ type: "uuid", name: "reference_id", nullable: true })
  referenceId!: string | null;

  @Column({ type: "boolean", name: "is_read", default: false })
  isRead!: boolean;

  @Column({ type: "timestamptz", name: "read_at", nullable: true })
  readAt!: Date | null;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;
}
