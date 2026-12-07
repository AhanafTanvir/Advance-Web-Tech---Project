
import {
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  IsOptional, // ADDED: proposedRate is optional
} from "class-validator";

export class CreateProposalDto {
  @IsString()
  @MinLength(20)
  @MaxLength(5000)
  coverLetter!: string;

  @IsNumber({
    maxDecimalPlaces: 2,
  })
  @Min(0.01)
  @Max(9999999999.99)
  proposedAmount!: number;

  // ADDED (was absent): report 3.6 requires proposed_rate for hourly projects
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  proposedRate?: number;
}
