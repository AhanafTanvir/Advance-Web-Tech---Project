import { ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsEnum, IsInt, IsOptional, Max, Min } from "class-validator";
import { SavedOpportunityTargetType } from "../enums/saved-opportunity-target-type.enum";

export class QuerySavedOpportunityDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 10;

  @ApiPropertyOptional({ enum: SavedOpportunityTargetType })
  @IsOptional()
  @IsEnum(SavedOpportunityTargetType)
  targetType?: SavedOpportunityTargetType;
}
