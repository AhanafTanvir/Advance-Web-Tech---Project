import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsDateString, IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, Min, MinLength, IsNumber, Max } from "class-validator";
import { ExperienceLevel, JobStatus, JobType, SalaryPeriod } from "../entities/job.entity";

export class CreateJobDto {
  @ApiProperty({ description: "UUID of the employer's organization" })
  @IsUUID()
  organizationId!: string;

  @ApiProperty({ example: "Software Engineer" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  title!: string;

  @ApiProperty({ example: "Develop REST APIs using NestJS and PostgreSQL." })
  @IsString()
  @MinLength(10)
  description!: string;

  @ApiProperty({ enum: JobType })
  @IsEnum(JobType)
  jobType!: JobType;

  @ApiProperty({ example: "Dhaka" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  location!: string;

  @ApiPropertyOptional({ enum: JobStatus, default: JobStatus.OPEN })
  @IsOptional()
  @IsEnum(JobStatus)
  status?: JobStatus;

  @ApiPropertyOptional({ example: "2027-01-15T17:00:00.000Z" })
  @IsOptional()
  @IsDateString()
  deadline?: string;

  // Added: optional compensation and taxonomy fields.
  @ApiPropertyOptional({ example: 60000 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999999.99)
  salaryMin?: number;

  @ApiPropertyOptional({ example: 90000 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999999.99)
  salaryMax?: number;

  @ApiPropertyOptional({ example: "USD" })
  @IsOptional()
  @IsString()
  @MaxLength(3)
  salaryCurrency?: string;

  @ApiPropertyOptional({ enum: SalaryPeriod })
  @IsOptional()
  @IsEnum(SalaryPeriod)
  salaryPeriod?: SalaryPeriod;

  @ApiPropertyOptional({ enum: ExperienceLevel })
  @IsOptional()
  @IsEnum(ExperienceLevel)
  experienceLevel?: ExperienceLevel;

  @ApiPropertyOptional({ example: "Engineering" })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  category?: string;
}
