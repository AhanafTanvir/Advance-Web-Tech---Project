
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";

import { ProposalsService } from "./proposals.service";
import { CreateProposalDto } from "./dto/create-proposal.dto";
// ADDED (before: no status DTO; accept/reject had no body)
import { UpdateProposalStatusDto } from "./dto/update-proposal-status.dto";

import { JwtGuard } from "@/common/guard/jwt.guard";
import { RolesGuard } from "@/common/guard/roles.guard";
import { CurrentUser } from "@/common/decorators/current-user.decorator";

import { Roles } from "@/common/decorators/roles.decorator";
import { Role } from "@/common/enums/role.enum";
import { AuthUser } from "@/common/interfaces/auth-user.interface";

@Controller()
@UseGuards(JwtGuard, RolesGuard)
export class ProposalsController {
  constructor(
    private readonly proposalsService: ProposalsService,
  ) {}

  // 1. Submit a proposal
  @Post("projects/:projectId/proposals")
  @Roles(Role.JOB_SEEKER)
  create(
    @Param("projectId") projectId: string,
    @Body() dto: CreateProposalDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.proposalsService.create(
      projectId,
      dto,
      actor,
    );
  }

  // 2. Get the authenticated user's proposals
  @Get("proposals/me")
  @Roles(Role.JOB_SEEKER)
  findMine(
    @CurrentUser() actor: AuthUser,
  ) {
    return this.proposalsService.findMine(actor);
  }

  // ADDED spec alias (before: only GET /proposals/me existed)
  @Get("proposals/my")
  @Roles(Role.JOB_SEEKER)
  findMineSpec(@CurrentUser() actor: AuthUser) {
    return this.proposalsService.findMine(actor);
  }

  // 3. Get a specific proposal
  @Get("proposals/:proposalId")
  @Roles(Role.JOB_SEEKER, Role.EMPLOYER, Role.ADMIN)
  findOne(
    @Param("proposalId") proposalId: string,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.proposalsService.findOne(
      proposalId,
      actor,
    );
  }

  // 4. Get all proposals submitted to a project
  @Get("projects/:projectId/proposals")
  @Roles(Role.EMPLOYER, Role.ADMIN)
  findByProject(
    @Param("projectId") projectId: string,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.proposalsService.findByProject(
      projectId,
      actor,
    );
  }

  // ADDED spec alias (before: only PATCH /proposals/:id/withdraw existed)
  @Post("proposals/:proposalId/withdraw")
  @Roles(Role.JOB_SEEKER)
  withdrawSpec(
    @Param("proposalId") proposalId: string,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.proposalsService.withdraw(proposalId, actor);
  }

  // ADDED spec route (before: accept/reject lived at /projects/:projectId/proposals/:proposalId/accept|reject)
  @Patch("proposals/:proposalId/status")
  @Roles(Role.JOB_SEEKER, Role.EMPLOYER, Role.ADMIN)
  updateStatus(
    @Param("proposalId") proposalId: string,
    @Body() dto: UpdateProposalStatusDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.proposalsService.updateStatus(proposalId, dto, actor);
  }

  // 5. Withdraw a proposal
  @Patch("proposals/:proposalId/withdraw")
  @Roles(Role.JOB_SEEKER)
  withdraw(
    @Param("proposalId") proposalId: string,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.proposalsService.withdraw(
      proposalId,
      actor,
    );
  }

  // 6. Accept a proposal
  @Patch("projects/:projectId/proposals/:proposalId/accept")
  @Roles(Role.EMPLOYER, Role.ADMIN)
  accept(
    @Param("projectId") projectId: string,
    @Param("proposalId") proposalId: string,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.proposalsService.accept(
      projectId,
      proposalId,
      actor,
    );
  }

  // 7. Reject a proposal
  @Patch("projects/:projectId/proposals/:proposalId/reject")
  @Roles(Role.EMPLOYER, Role.ADMIN)
  reject(
    @Param("projectId") projectId: string,
    @Param("proposalId") proposalId: string,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.proposalsService.reject(
      projectId,
      proposalId,
      actor,
    );
  }
}
