
import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Req,
  UseGuards,
  Delete,
  Param,
  ParseUUIDPipe,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Request } from "express";

import { AuthUser } from "@/common/interfaces/auth-user.interface";
import { JwtGuard } from "@/common/guard/jwt.guard";

import { ProfilesService } from "./profiles.service";
import { CreateProfileDto } from "./dto/create-profile.dto";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { CreateExperienceDto } from "./dto/create-experience.dto";
import { UpdateExperienceDto } from "./dto/update-experience.dto";
import { CreateEducationDto } from "./dto/create-education.dto";
import { UpdateEducationDto } from "./dto/update-education.dto";
import { CreatePortfolioItemDto } from "./dto/create-portfolio-item.dto";
import { UpdatePortfolioItemDto } from "./dto/update-portfolio-item.dto";

type AuthenticatedRequest = Request & {
  user: AuthUser;
};

@ApiTags("Professional Profiles")
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller("profiles")
export class ProfilesController {
  constructor(
    private readonly profilesService: ProfilesService,
  ) {}

  @Post()
  @ApiOperation({
    summary: "Create the authenticated user's professional profile",
  })
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateProfileDto,
  ) {
    return this.profilesService.create(req.user.id, dto);
  }

  @Get("me")
  @ApiOperation({
    summary: "Get the authenticated user's professional profile",
  })
  findMyProfile(@Req() req: AuthenticatedRequest) {
    return this.profilesService.findMyProfile(req.user.id);
  }

  @Patch("me")
  @ApiOperation({
    summary: "Update the authenticated user's professional profile",
  })
  updateMyProfile(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.profilesService.updateMyProfile(req.user.id, dto);
  }

  // EXPERIENCE

  // 1. Create an experience
  @Post("me/experiences")
  createExperience(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateExperienceDto,
  ) {
    return this.profilesService.createExperience(req.user.id, dto);
  }

  // 2. Get all my experiences
  @Get("me/experiences")
  findMyExperiences(@Req() req: AuthenticatedRequest) {
    return this.profilesService.findMyExperiences(req.user.id);
  }

  // 3. Get one experience
  @Get("me/experiences/:experienceId")
  findOneExperience(
    @Req() req: AuthenticatedRequest,
    @Param("experienceId", new ParseUUIDPipe())
    experienceId: string,
  ) {
    return this.profilesService.findOneExperience(
      req.user.id,
      experienceId,
    );
  }

  // 4. Update an experience
  @Patch("me/experiences/:experienceId")
  updateExperience(
    @Req() req: AuthenticatedRequest,
    @Param("experienceId", new ParseUUIDPipe())
    experienceId: string,
    @Body() dto: UpdateExperienceDto,
  ) {
    return this.profilesService.updateExperience(
      req.user.id,
      experienceId,
      dto,
    );
  }

  // 5. Delete an experience
  @Delete("me/experiences/:experienceId")
  deleteExperience(
    @Req() req: AuthenticatedRequest,
    @Param("experienceId", new ParseUUIDPipe()) 
    experienceId: string,
  ) {
    return this.profilesService.deleteExperience(
      req.user.id,
      experienceId,
    );
  }

    // EDUCATION

  // 1. Create an education record
  @Post("me/educations")
  createEducation(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateEducationDto,
  ) {
    return this.profilesService.createEducation(req.user.id, dto);
  }

  // 2. Get all my education records
  @Get("me/educations")
  findMyEducations(@Req() req: AuthenticatedRequest) {
    return this.profilesService.findMyEducations(req.user.id);
  }

  // 3. Get one education record
  @Get("me/educations/:educationId")
  findOneEducation(
    @Req() req: AuthenticatedRequest,
    @Param("educationId", new ParseUUIDPipe())
    educationId: string,
  ) {
    return this.profilesService.findOneEducation(
      req.user.id,
      educationId,
    );
  }

  // 4. Update an education record
  @Patch("me/educations/:educationId")
  updateEducation(
    @Req() req: AuthenticatedRequest,
    @Param("educationId", new ParseUUIDPipe())
    educationId: string,
    @Body() dto: UpdateEducationDto,
  ) {
    return this.profilesService.updateEducation(
      req.user.id,
      educationId,
      dto,
    );
  }

  // 5. Delete an education record
  @Delete("me/educations/:educationId")
  deleteEducation(
    @Req() req: AuthenticatedRequest,
    @Param("educationId", new ParseUUIDPipe())
    educationId: string,
  ) {
    return this.profilesService.deleteEducation(
      req.user.id,
      educationId,
    );
  }

    // PORTFOLIO ITEMS

  // 1. Create a portfolio item
  @Post("me/portfolio")
  createPortfolioItem(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreatePortfolioItemDto,
  ) {
    return this.profilesService.createPortfolioItem(req.user.id, dto);
  }

  // 2. Get all my portfolio items
  @Get("me/portfolio")
  findMyPortfolioItems(@Req() req: AuthenticatedRequest) {
    return this.profilesService.findMyPortfolioItems(req.user.id);
  }

  // 3. Get one portfolio item
  @Get("me/portfolio/:portfolioItemId")
  findOnePortfolioItem(
    @Req() req: AuthenticatedRequest,
    @Param("portfolioItemId", new ParseUUIDPipe())
    portfolioItemId: string,
  ) {
    return this.profilesService.findOnePortfolioItem(
      req.user.id,
      portfolioItemId,
    );
  }

  // 4. Update a portfolio item
  @Patch("me/portfolio/:portfolioItemId")
  updatePortfolioItem(
    @Req() req: AuthenticatedRequest,
    @Param("portfolioItemId", new ParseUUIDPipe())
    portfolioItemId: string,
    @Body() dto: UpdatePortfolioItemDto,
  ) {
    return this.profilesService.updatePortfolioItem(
      req.user.id,
      portfolioItemId,
      dto,
    );
  }

  // 5. Delete a portfolio item
  @Delete("me/portfolio/:portfolioItemId")
  deletePortfolioItem(
    @Req() req: AuthenticatedRequest,
    @Param("portfolioItemId", new ParseUUIDPipe())
    portfolioItemId: string,
  ) {
    return this.profilesService.deletePortfolioItem(
      req.user.id,
      portfolioItemId,
    );
  }

}
