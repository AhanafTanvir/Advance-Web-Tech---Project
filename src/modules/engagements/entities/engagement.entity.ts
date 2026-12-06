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

import { Project } from "@/modules/projects/entities/project.entity";
import { User } from "@/modules/users/entities/user.entity";

export enum EngagementStatus {
  ACTIVE = "ACTIVE",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
}

@Entity({ name: "engagements" })
@Index("IDX_engagements_status", ["status"])
export class Engagement {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid", name: "project_id" })
  projectId!: string;

  @ManyToOne(() => Project, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "project_id" })
  project!: Project;

  @Column({ type: "uuid", name: "proposal_id", nullable: true, unique: true })
  proposalId!: string | null;

  @Column({ type: "uuid", name: "client_user_id" })
  clientUserId!: string;

  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "client_user_id" })
  clientUser!: User;

  @Column({ type: "uuid", name: "freelancer_user_id" })
  freelancerUserId!: string;

  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "freelancer_user_id" })
  freelancerUser!: User;

  @Column({
    type: "enum",
    enum: EngagementStatus,
    enumName: "engagements_status_enum",
    default: EngagementStatus.ACTIVE,
  })
  status!: EngagementStatus;

  @Column({ type: "text", name: "agreed_terms", nullable: true })
  agreedTerms!: string | null;

  @Column({
    type: "timestamptz",
    name: "started_at",
    default: () => "now()",
  })
  startedAt!: Date;

  @Column({ type: "timestamptz", name: "completed_at", nullable: true })
  completedAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
