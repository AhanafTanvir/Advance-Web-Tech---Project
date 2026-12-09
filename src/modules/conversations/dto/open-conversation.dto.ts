import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsOptional, IsUUID } from "class-validator";
import { ConversationContextType } from "../enums/conversation-context-type.enum";

export class OpenConversationDto {
  @ApiPropertyOptional({
    enum: ConversationContextType,
    description: "Context type: APPLICATION, PROPOSAL, or ENGAGEMENT",
  })
  @IsOptional()
  @IsEnum(ConversationContextType)
  contextType?: ConversationContextType;

  @ApiPropertyOptional({
    format: "uuid",
    description: "ID of the application, proposal, or engagement",
  })
  @IsOptional()
  @IsUUID("all")
  contextId?: string;

  @ApiPropertyOptional({
    format: "uuid",
    description: "Shortcut for contextType=APPLICATION and contextId",
  })
  @IsOptional()
  @IsUUID("all")
  applicationId?: string;

  @ApiPropertyOptional({
    format: "uuid",
    description: "Shortcut for contextType=PROPOSAL and contextId",
  })
  @IsOptional()
  @IsUUID("all")
  proposalId?: string;

  @ApiPropertyOptional({
    format: "uuid",
    description: "Shortcut for contextType=ENGAGEMENT and contextId",
  })
  @IsOptional()
  @IsUUID("all")
  engagementId?: string;
}
