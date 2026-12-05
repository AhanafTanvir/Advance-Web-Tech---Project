import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";

import { AuthUser } from "@/common/interfaces/auth-user.interface";
import { JwtGuard } from "@/common/guard/jwt.guard";

import { EngagementsService } from "./engagements.service";
import { UpdateEngagementTermsDto } from "./dto/update-engagement-terms.dto";
import { CreateMilestoneDto } from "./dto/create-milestone.dto";
import { UpdateMilestoneStatusDto } from "./dto/update-milestone-status.dto";
import { CreateReviewDto } from "./dto/create-review.dto";

@ApiTags("Engagements")
@ApiBearerAuth()
@Controller()
@UseGuards(JwtGuard)
export class EngagementsController {
  constructor(private readonly engagementsService: EngagementsService) {}

  @Get("engagements")
  @ApiOperation({ summary: "List engagements the logged-in user participates in" })
  findMine(@Req() req: { user: AuthUser }) {
    return this.engagementsService.findMine(req.user);
  }

  @Get("engagements/:id")
  @ApiOperation({ summary: "Get one engagement with milestones and reviews" })
  findOne(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() req: { user: AuthUser },
  ) {
    return this.engagementsService.findOne(id, req.user);
  }

  @Patch("engagements/:id/terms")
  @ApiOperation({ summary: "Record or update agreed engagement terms" })
  updateTerms(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateEngagementTermsDto,
    @Req() req: { user: AuthUser },
  ) {
    return this.engagementsService.updateTerms(id, dto, req.user);
  }

  @Post("engagements/:id/milestones")
  @ApiOperation({ summary: "Add a milestone to an active engagement" })
  addMilestone(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: CreateMilestoneDto,
    @Req() req: { user: AuthUser },
  ) {
    return this.engagementsService.addMilestone(id, dto, req.user);
  }

  @Patch("milestones/:id")
  @ApiOperation({ summary: "Update a milestone status" })
  updateMilestone(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateMilestoneStatusDto,
    @Req() req: { user: AuthUser },
  ) {
    return this.engagementsService.updateMilestone(id, dto, req.user);
  }

  @Delete("milestones/:id")
  @ApiOperation({ summary: "Delete a pending milestone" })
  removeMilestone(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() req: { user: AuthUser },
  ) {
    return this.engagementsService.removeMilestone(id, req.user);
  }

  @Patch("engagements/:id/complete")
  @ApiOperation({ summary: "Mark an engagement complete" })
  complete(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() req: { user: AuthUser },
  ) {
    return this.engagementsService.complete(id, req.user);
  }

  @Post("engagements/:id/reviews")
  @ApiOperation({ summary: "Submit an eligible review for a completed engagement" })
  createReview(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: CreateReviewDto,
    @Req() req: { user: AuthUser },
  ) {
    return this.engagementsService.createReview(id, dto, req.user);
  }
}
