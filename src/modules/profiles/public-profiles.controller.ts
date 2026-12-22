import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
} from "@nestjs/common";
import { ApiOperation, ApiParam, ApiTags } from "@nestjs/swagger";

import { ProfilesService } from "./profiles.service";

@ApiTags("Public Profiles")
@Controller("profiles/public")
export class PublicProfilesController {
  constructor(private readonly profilesService: ProfilesService) {}

  @Get(":userId")
  @ApiOperation({
    summary: "Get a person's public professional profile",
    description:
      "Unauthenticated view limited to public fields. Returns a null profile when the person has not created one.",
  })
  @ApiParam({ name: "userId", type: "string", format: "uuid" })
  findPublicProfile(@Param("userId", ParseUUIDPipe) userId: string) {
    return this.profilesService.findPublicProfile(userId);
  }
}
