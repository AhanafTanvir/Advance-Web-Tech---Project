import { IsOptional, IsString, MaxLength } from "class-validator";
import { ApiPropertyOptional } from "@nestjs/swagger";

export class UpdateEngagementTermsDto {
  @ApiPropertyOptional({ description: "Agreed engagement terms" })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  agreedTerms?: string;
}
