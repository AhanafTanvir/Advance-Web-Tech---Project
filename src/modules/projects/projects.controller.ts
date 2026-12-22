
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";

import { ProjectsService, ProjectQuery } from "./projects.service";

import { CreateProjectDto } from "./dto/create-project.dto";
import { UpdateProjectDto } from "./dto/update-project.dto";

import { JwtGuard } from "@/common/guard/jwt.guard";
import { RolesGuard } from "@/common/guard/roles.guard";
import { CurrentUser } from "@/common/decorators/current-user.decorator";
import { Roles } from "@/common/decorators/roles.decorator";
import { Role } from "@/common/enums/role.enum";
import { AuthUser } from "@/common/interfaces/auth-user.interface";

@Controller("projects")
export class ProjectsController {
  constructor(
    private readonly projectsService: ProjectsService,
  ) {}

  // PUBLIC: Search and list projects
  @Get()
  findAll(@Query() query: ProjectQuery) {
    return this.projectsService.findAll(query);
  }

  // PUBLIC: Get project details
  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.projectsService.findOne(id);
  }

  // EMPLOYER / ADMIN: Create project
  @Post()
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(Role.EMPLOYER, Role.ADMIN)
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateProjectDto,
  ) {
    return this.projectsService.create(user.id, dto);
  }

  // OWNER / ADMIN: Update project
  @Patch(":id")
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(Role.EMPLOYER, Role.ADMIN)
  update(
    @Param("id") id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projectsService.update(id, dto, user);
  }

  // OWNER / ADMIN: Publish a draft project
  @Patch(":id/publish")
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(Role.EMPLOYER, Role.ADMIN)
  publish(
    @Param("id") id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.projectsService.publish(id, user);
  }

  // OWNER / ADMIN: Close project
  @Patch(":id/close")
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(Role.EMPLOYER, Role.ADMIN)
  close(
    @Param("id") id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.projectsService.close(id, user);
  }

  // OWNER / ADMIN: Delete draft project
  @Delete(":id")
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(Role.EMPLOYER, Role.ADMIN)
  remove(
    @Param("id") id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.projectsService.remove(id, user);
  }
}
