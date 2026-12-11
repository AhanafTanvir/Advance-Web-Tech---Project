
import {
  IsDateString,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
  IsNotEmpty
} from "class-validator";

export class UpdateEducationDto {
    @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  institution?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  degree?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  fieldOfStudy?: string | null;

  @IsOptional()
  @IsDateString()
  startDate?: string | null;

  @IsOptional()
  @IsDateString()
  endDate?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  grade?: string | null;

  @IsOptional()
  @IsString()
  description?: string | null;
}
