import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from "typeorm";

import { User } from "@/modules/users/entities/user.entity";
import { Conversation } from "./conversation.entity";

@Entity({ name: "conversation_participants" })
@Unique("UQ_conversation_participants_conv_user", ["conversationId", "userId"])
@Index("IDX_conversation_participants_conversation_id", ["conversationId"])
@Index("IDX_conversation_participants_user_id", ["userId"])
export class ConversationParticipant {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid", name: "conversation_id" })
  conversationId!: string;

  @ManyToOne(() => Conversation, (c) => c.participants, { onDelete: "CASCADE" })
  @JoinColumn({ name: "conversation_id" })
  conversation!: Conversation;

  @Column({ type: "uuid", name: "user_id" })
  userId!: string;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: User;

  @CreateDateColumn({ type: "timestamptz", name: "joined_at" })
  joinedAt!: Date;

  @Column({ type: "timestamptz", name: "last_read_at", nullable: true })
  lastReadAt!: Date | null;
}
