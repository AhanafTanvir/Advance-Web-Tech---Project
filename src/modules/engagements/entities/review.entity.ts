import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from "typeorm";

import { User } from "@/modules/users/entities/user.entity";
import { Engagement } from "./engagement.entity";

@Entity({ name: "reviews" })
@Unique("UQ_reviews_engagement_reviewer", ["engagement", "reviewerUser"])
export class Review {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid", name: "engagement_id" })
  engagementId!: string;

  @ManyToOne(() => Engagement, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "engagement_id" })
  engagement!: Engagement;

  @Column({ type: "uuid", name: "reviewer_user_id" })
  reviewerUserId!: string;

  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "reviewer_user_id" })
  reviewerUser!: User;

  @Column({ type: "uuid", name: "reviewee_user_id" })
  revieweeUserId!: string;

  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "reviewee_user_id" })
  revieweeUser!: User;

  @Column({ type: "int" })
  rating!: number;

  @Column({ type: "text", nullable: true })
  comment!: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
