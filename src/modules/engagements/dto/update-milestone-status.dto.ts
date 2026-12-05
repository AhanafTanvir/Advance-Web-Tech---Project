import { IsEnum } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";
import { MilestoneStatus } from "../entities/milestone.entity";

export class UpdateMilestoneStatusDto {
  @ApiProperty({ enum: MilestoneStatus })
  @IsEnum(MilestoneStatus)
  status!: MilestoneStatus;
}
