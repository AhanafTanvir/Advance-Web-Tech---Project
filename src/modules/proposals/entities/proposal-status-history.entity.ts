
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";

import { Proposal } from "./proposal.entity";
import { User } from "@/modules/users/entities/user.entity";
import { ProposalStatus } from "../enums/proposal-status.enum";

@Entity({ name: "proposal_status_history" })
@Index(
  "IDX_proposal_status_history_proposal_id",
  ["proposal"],
)
@Index(
  "IDX_proposal_status_history_changed_by",
  ["changedBy"],
)
import { User } from "@/modules/users/entities/user.entity";
import { Proposal } from "./proposal.entity";
import { ProposalStatus } from "../enums/proposal-status.enum";

// NEW FILE — before: no history table existed (report 3.6 requires it)
@Entity({ name: "proposal_status_history" })
export class ProposalStatusHistory {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @ManyToOne(() => Proposal, {
    onDelete: "CASCADE",
  })
  @JoinColumn({
    name: "proposal_id",
    referencedColumnName: "id",
  })
  proposal!: Proposal;

  @ManyToOne(() => User, {
    onDelete: "RESTRICT",
  })
  @JoinColumn({
    name: "changed_by",
    referencedColumnName: "id",
  })
  changedBy!: User;

  @Column({
    name: "from_status",
    type: "enum",
    enum: ProposalStatus,
    enumName: "proposals_status_enum",
    nullable: true,
  })
  fromStatus!: ProposalStatus | null;

  @Column({
    name: "to_status",
    type: "enum",
    enum: ProposalStatus,
    enumName: "proposals_status_enum",
  })
  toStatus!: ProposalStatus;

  @Column({
    type: "text",
    nullable: true,
  })
  note!: string | null;

  @CreateDateColumn({
    name: "created_at",
    type: "timestamptz",
  })
  @Column({ type: "uuid", name: "proposal_id" })
  proposalId!: string;

  @ManyToOne(() => Proposal, { onDelete: "CASCADE" })
  @JoinColumn({ name: "proposal_id" })
  proposal!: Proposal;

  @Column({
    type: "enum",
    enum: ProposalStatus,
    enumName: "proposals_status_enum",
    name: "from_status",
    nullable: true,
  })
  fromStatus!: ProposalStatus | null; // null on first SUBMITTED

  @Column({
    type: "enum",
    enum: ProposalStatus,
    enumName: "proposals_status_enum",
    name: "to_status",
  })
  toStatus!: ProposalStatus;

  @Column({ type: "uuid", name: "changed_by", nullable: true })
  changedBy!: string | null;

  @ManyToOne(() => User, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "changed_by" })
  changedByUser!: User | null;

  @Column({ type: "text", nullable: true })
  note!: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
