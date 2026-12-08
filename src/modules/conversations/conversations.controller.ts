import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";

import { JwtGuard } from "@/common/guard/jwt.guard";
import { AuthUser } from "@/common/interfaces/auth-user.interface";
import { ConversationsService } from "./conversations.service";
import { CreateMessageDto } from "./dto/create-message.dto";
import { OpenConversationDto } from "./dto/open-conversation.dto";
import { QueryConversationDto } from "./dto/query-conversation.dto";
import { QueryMessageDto } from "./dto/query-message.dto";
import { ConversationContextType } from "./enums/conversation-context-type.enum";

@ApiTags("Conversations")
@ApiBearerAuth()
@Controller("conversations")
@UseGuards(JwtGuard)
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @Get()
  @ApiOperation({ summary: "List authorized conversations" })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({
    name: "contextType",
    required: false,
    enum: ConversationContextType,
  })
  @ApiResponse({ status: 200, description: "Conversations retrieved" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  findMyConversations(
    @Query() query: QueryConversationDto,
    @Req() req: { user: AuthUser },
  ) {
    return this.conversationsService.findMyConversations(req.user.id, query);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: "Open a conversation from an application, proposal, or engagement",
  })
  @ApiResponse({ status: 201, description: "Conversation opened" })
  @ApiResponse({ status: 400, description: "Bad Request - invalid context" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden - not authorized for context" })
  @ApiResponse({ status: 404, description: "Target context not found" })
  openConversation(
    @Body() dto: OpenConversationDto,
    @Req() req: { user: AuthUser },
  ) {
    return this.conversationsService.openConversation(dto, req.user);
  }

  @Get(":id/messages")
  @ApiOperation({
    summary: "List messages in an authorized conversation (Participant only)",
  })
  @ApiParam({ name: "id", type: "string", format: "uuid" })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiResponse({ status: 200, description: "Messages retrieved" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden - not a participant" })
  @ApiResponse({ status: 404, description: "Conversation not found" })
  listMessages(
    @Param("id", ParseUUIDPipe) id: string,
    @Query() query: QueryMessageDto,
    @Req() req: { user: AuthUser },
  ) {
    return this.conversationsService.listMessages(id, query, req.user.id);
  }

  @Post(":id/messages")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: "Send a message in an authorized conversation (Participant only)",
  })
  @ApiParam({ name: "id", type: "string", format: "uuid" })
  @ApiResponse({ status: 201, description: "Message sent" })
  @ApiResponse({ status: 400, description: "Bad Request - invalid message" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden - not a participant" })
  @ApiResponse({ status: 404, description: "Conversation not found" })
  sendMessage(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: CreateMessageDto,
    @Req() req: { user: AuthUser },
  ) {
    return this.conversationsService.sendMessage(id, dto, req.user.id);
  }
}
