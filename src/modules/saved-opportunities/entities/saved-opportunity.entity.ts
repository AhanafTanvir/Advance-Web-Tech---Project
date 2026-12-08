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
import { SavedOpportunityTargetType } from "../enums/saved-opportunity-target-type.enum";

@Entity({ name: "saved_opportunities" })
@Unique("UQ_saved_opportunities_user_target", [
  "userId",
  "targetType",
  "targetId",
])
@Index("IDX_saved_opportunities_user_created", ["userId", "createdAt"])
export class SavedOpportunity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid", name: "user_id" })
  userId!: string;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: User;

  @Column({
    type: "enum",
    enum: SavedOpportunityTargetType,
    enumName: "saved_opportunities_target_type_enum",
    name: "target_type",
  })
  targetType!: SavedOpportunityTargetType;

  @Column({ type: "uuid", name: "target_id" })
  targetId!: string;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;
}
