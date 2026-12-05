
import {
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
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
}
