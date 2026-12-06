import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";

import { User } from "@/modules/users/entities/user.entity";
import { Proposal } from "./proposal.entity";
import { ProposalStatus } from "../enums/proposal-status.enum";

// NEW FILE — before: no history table existed (report 3.6 requires it)
@Entity({ name: "proposal_status_history" })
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
