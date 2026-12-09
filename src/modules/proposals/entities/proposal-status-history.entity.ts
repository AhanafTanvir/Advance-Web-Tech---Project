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
import { ProposalStatus } from "../enums/proposal-status.enum";

// NEW FILE — before: no history table existed (report 3.6 requires it)
@Entity({ name: "proposal_status_history" })
@Index("IDX_proposal_status_history_proposal_id", ["proposal"])
@Index("IDX_proposal_status_history_changed_by", ["changedBy"])
export class ProposalStatusHistory {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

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
  fromStatus!: ProposalStatus | null;

  @Column({
    type: "enum",
    enum: ProposalStatus,
    enumName: "proposals_status_enum",
    name: "to_status",
  })
  toStatus!: ProposalStatus;

  @Column({ type: "uuid", name: "changed_by" })
  changedBy!: string;

  @Column({ type: "text", nullable: true })
  note!: string | null;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;
}
