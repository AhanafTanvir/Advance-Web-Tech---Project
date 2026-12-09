import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsOptional, IsUUID } from "class-validator";
import { SavedOpportunityTargetType } from "../enums/saved-opportunity-target-type.enum";

export class SaveOpportunityDto {
  @ApiPropertyOptional({
    enum: SavedOpportunityTargetType,
    description: "Target type: JOB or PROJECT",
  })
  @IsOptional()
  @IsEnum(SavedOpportunityTargetType)
  targetType?: SavedOpportunityTargetType;

  @ApiPropertyOptional({
    format: "uuid",
    description: "Target job or project UUID",
  })
  @IsOptional()
  @IsUUID("all")
  targetId?: string;

  @ApiPropertyOptional({
    format: "uuid",
    description: "Shortcut for targetType=JOB and targetId",
  })
  @IsOptional()
  @IsUUID("all")
  jobId?: string;

  @ApiPropertyOptional({
    format: "uuid",
    description: "Shortcut for targetType=PROJECT and targetId",
  })
  @IsOptional()
  @IsUUID("all")
  projectId?: string;
}
