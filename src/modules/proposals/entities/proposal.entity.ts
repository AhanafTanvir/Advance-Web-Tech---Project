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
import { ProposalStatus } from "../enums/proposal-status.enum";

@Entity({ name: "proposals" })
@Index(
  "IDX_proposals_project_freelancer_active",
  ["project", "freelancer"],
  {
    unique: true,
    // BEFORE: 'PENDING' — AFTER: 'SUBMITTED' (report 3.6)
    where: `"status" IN ('SUBMITTED', 'ACCEPTED')`,
  },
)
@Index("IDX_proposals_project_accepted", ["project"], {
  unique: true,
  where: `"status" = 'ACCEPTED'`,
})
@Index("IDX_proposals_freelancer_id", ["freelancer"])
export class Proposal {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @ManyToOne(() => Project, {
    onDelete: "RESTRICT",
  })
  @JoinColumn({
    name: "project_id",
    referencedColumnName: "id",
  })
  project!: Project;

  @ManyToOne(() => User, {
    onDelete: "RESTRICT",
  })
  @JoinColumn({
    name: "freelancer_user_id",
    referencedColumnName: "id",
  })
  freelancer!: User;

  @Column({
    name: "cover_letter",
    type: "text",
  })
  coverLetter!: string;

  @Column({
    name: "proposed_amount",
    type: "numeric",
    precision: 12,
    scale: 2,
  })
  proposedAmount!: string;

  // ADDED (was absent): proposed_rate (report 3.6 checks it against pricing type)
  @Column({
    name: "proposed_rate",
    type: "numeric",
    precision: 12,
    scale: 2,
    nullable: true,
  })
  proposedRate!: string | null;

  @Column({
    type: "enum",
    enum: ProposalStatus,
    enumName: "proposals_status_enum",
    // BEFORE: default: ProposalStatus.PENDING
    default: ProposalStatus.SUBMITTED, // AFTER
  })
  status!: ProposalStatus;

  @CreateDateColumn({
    name: "created_at",
    type: "timestamptz",
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: "updated_at",
    type: "timestamptz",
  })
  updatedAt!: Date;
}