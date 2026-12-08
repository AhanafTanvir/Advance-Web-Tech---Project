import {
  Body,
  Controller,
  Delete,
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
import { QuerySavedOpportunityDto } from "./dto/query-saved-opportunity.dto";
import { SaveOpportunityDto } from "./dto/save-opportunity.dto";
import { SavedOpportunityTargetType } from "./enums/saved-opportunity-target-type.enum";
import { SavedOpportunitiesService } from "./saved-opportunities.service";

@ApiTags("Saved Opportunities")
@ApiBearerAuth()
@Controller("saved-opportunities")
@UseGuards(JwtGuard)
export class SavedOpportunitiesController {
  constructor(
    private readonly savedOpportunitiesService: SavedOpportunitiesService,
  ) {}

  @Get()
  @ApiOperation({ summary: "List saved jobs and projects" })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({
    name: "targetType",
    required: false,
    enum: SavedOpportunityTargetType,
  })
  @ApiResponse({ status: 200, description: "Saved opportunities retrieved" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  findMine(
    @Query() query: QuerySavedOpportunityDto,
    @Req() req: { user: AuthUser },
  ) {
    return this.savedOpportunitiesService.findMine(req.user.id, query);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Save a job or project" })
  @ApiResponse({ status: 201, description: "Opportunity saved" })
  @ApiResponse({ status: 400, description: "Bad Request - invalid target" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 404, description: "Target job or project not found" })
  @ApiResponse({
    status: 409,
    description: "Conflict - opportunity already saved or not open",
  })
  save(@Body() dto: SaveOpportunityDto, @Req() req: { user: AuthUser }) {
    return this.savedOpportunitiesService.save(dto, req.user.id);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Remove a saved opportunity (Owner only)" })
  @ApiParam({ name: "id", type: "string", format: "uuid" })
  @ApiResponse({ status: 200, description: "Saved opportunity removed" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden - not the owner" })
  @ApiResponse({ status: 404, description: "Saved opportunity not found" })
  remove(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() req: { user: AuthUser },
  ) {
    return this.savedOpportunitiesService.remove(id, req.user.id);
  }
}
