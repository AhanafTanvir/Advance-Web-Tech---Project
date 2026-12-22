import { ApiPropertyOptional } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import { IsEnum, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, Min } from "class-validator";
import { ExperienceLevel, JobType } from "../entities/job.entity";

/** Accepts one value, repeated params, or a comma-separated list. */
const toArray = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null || value === "") return undefined;
  if (Array.isArray(value)) return value.flatMap((v) => String(v).split(",")).filter(Boolean);
  return String(value).split(",").map((v) => v.trim()).filter(Boolean);
};

export class QueryJobDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 10 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit = 10;

  // Multi-select since the job board sidebar uses checkboxes.
  @ApiPropertyOptional({ enum: JobType, isArray: true })
  @IsOptional() @Transform(toArray) @IsEnum(JobType, { each: true })
  jobType?: JobType[];

  @ApiPropertyOptional({ enum: ExperienceLevel, isArray: true })
  @IsOptional() @Transform(toArray) @IsEnum(ExperienceLevel, { each: true })
  experienceLevel?: ExperienceLevel[];

  @ApiPropertyOptional({ isArray: true, example: ["Engineering"] })
  @IsOptional() @Transform(toArray) @IsString({ each: true })
  category?: string[];

  @ApiPropertyOptional({ description: "Only listings whose salary range reaches this minimum" })
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0)
  salaryFrom?: number;

  @ApiPropertyOptional({ description: "Only listings whose salary range starts at or below this" })
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0)
  salaryTo?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  location?: string;

  @ApiPropertyOptional({ description: "Search title, description and organization name" })
  @IsOptional() @IsString()
  search?: string;

  @ApiPropertyOptional({ description: "Alternative keyword parameter used in the original prototype" })
  @IsOptional() @IsString()
  q?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  organizationId?: string;
}
