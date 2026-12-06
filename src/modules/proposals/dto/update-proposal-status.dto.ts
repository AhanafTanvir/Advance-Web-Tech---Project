import { IsEnum, IsOptional, IsString, MaxLength } from "class-validator";
import { ProposalStatus } from "../enums/proposal-status.enum";

// NEW FILE — before: accept/reject were two separate routes with no body
export class UpdateProposalStatusDto {
  @IsEnum(ProposalStatus)
  status!: ProposalStatus; // report 5.2: PATCH /proposals/:id/status

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  agreedTerms?: string; // UC-13 optional agreedTerms
}
