import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";

import { Engagement } from "./engagement.entity";

export enum MilestoneStatus {
  PENDING = "PENDING",
  SUBMITTED = "SUBMITTED",
  DONE = "DONE",
}

@Entity({ name: "milestones" })
@Index("IDX_milestones_engagement_id", ["engagement"])
export class Milestone {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid", name: "engagement_id" })
  engagementId!: string;

  @ManyToOne(() => Engagement, { onDelete: "CASCADE" })
  @JoinColumn({ name: "engagement_id" })
  engagement!: Engagement;

  @Column({ type: "varchar", length: 200 })
  title!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({ type: "date", name: "due_date" })
  dueDate!: string;

  @Column({
    type: "enum",
    enum: MilestoneStatus,
    enumName: "milestones_status_enum",
    default: MilestoneStatus.PENDING,
  })
  status!: MilestoneStatus;

  @Column({ type: "timestamptz", name: "submitted_at", nullable: true })
  submittedAt!: Date | null;

  @Column({ type: "timestamptz", name: "completed_at", nullable: true })
  completedAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
