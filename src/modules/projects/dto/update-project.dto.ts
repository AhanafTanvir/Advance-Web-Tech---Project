
import {
  ArrayUnique,
  IsArray,
  IsDateString,
  IsEnum,
  IsNumber,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from "class-validator";

import { ProjectType } from "../enums/project-type.enum";

export class UpdateProjectDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MinLength(5)
  @MaxLength(200)
  title?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MinLength(20)
  description?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(ProjectType)
  projectType?: ProjectType;

  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsNumber()
  @Min(0)
  budgetMin?: number | null;

  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsNumber()
  @Min(0)
  budgetMax?: number | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(3)
  currency?: string;

  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsDateString()
  deadline?: string | null;

  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsArray()
  @ArrayUnique()
  @IsUUID("4", { each: true })
  skillIds?: string[] | null;
}
