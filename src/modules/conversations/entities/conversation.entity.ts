import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from "typeorm";

import { JobApplication } from "@/modules/applications/entities/job-application.entity";
import { Proposal } from "@/modules/proposals/entities/proposal.entity";
import { Engagement } from "@/modules/engagements/entities/engagement.entity";
import { ConversationContextType } from "../enums/conversation-context-type.enum";
import { ConversationParticipant } from "./conversation-participant.entity";
import { Message } from "./message.entity";

@Entity({ name: "conversations" })
@Unique("UQ_conversations_context", ["contextType", "contextId"])
@Index("IDX_conversations_context", ["contextType", "contextId"])
@Index("IDX_conversations_last_message_at", ["lastMessageAt"])
export class Conversation {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({
    type: "enum",
    enum: ConversationContextType,
    enumName: "conversations_context_type_enum",
    name: "context_type",
  })
  contextType!: ConversationContextType;

  @Column({ type: "uuid", name: "context_id" })
  contextId!: string;

  @Column({ type: "uuid", name: "application_id", nullable: true })
  applicationId!: string | null;

  @ManyToOne(() => JobApplication, { onDelete: "CASCADE", nullable: true })
  @JoinColumn({ name: "application_id" })
  application!: JobApplication | null;

  @Column({ type: "uuid", name: "proposal_id", nullable: true })
  proposalId!: string | null;

  @ManyToOne(() => Proposal, { onDelete: "CASCADE", nullable: true })
  @JoinColumn({ name: "proposal_id" })
  proposal!: Proposal | null;

  @Column({ type: "uuid", name: "engagement_id", nullable: true })
  engagementId!: string | null;

  @ManyToOne(() => Engagement, { onDelete: "CASCADE", nullable: true })
  @JoinColumn({ name: "engagement_id" })
  engagement!: Engagement | null;

  @Column({ type: "timestamptz", name: "last_message_at", nullable: true })
  lastMessageAt!: Date | null;

  @OneToMany(() => ConversationParticipant, (p) => p.conversation)
  participants!: ConversationParticipant[];

  @OneToMany(() => Message, (m) => m.conversation)
  messages!: Message[];

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;

  @UpdateDateColumn({ type: "timestamptz", name: "updated_at" })
  updatedAt!: Date;
}
