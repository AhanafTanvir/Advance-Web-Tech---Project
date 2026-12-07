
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
  createdAt!: Date;
}
