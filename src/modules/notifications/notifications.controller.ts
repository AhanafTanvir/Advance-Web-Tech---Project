import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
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
import { QueryNotificationDto } from "./dto/query-notification.dto";
import { NotificationType } from "./enums/notification-type.enum";
import { NotificationsService } from "./notifications.service";

@ApiTags("Notifications")
@ApiBearerAuth()
@Controller("notifications")
@UseGuards(JwtGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: "List the logged-in user's notifications" })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({ name: "isRead", required: false, type: Boolean })
  @ApiQuery({ name: "type", required: false, enum: NotificationType })
  @ApiResponse({ status: 200, description: "Notifications retrieved" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  findMine(
    @Query() query: QueryNotificationDto,
    @Req() req: { user: AuthUser },
  ) {
    return this.notificationsService.findMine(req.user.id, query);
  }

  @Patch("read-all")
  @ApiOperation({ summary: "Mark all notifications as read" })
  @ApiResponse({ status: 200, description: "All notifications marked as read" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  markAllAsRead(@Req() req: { user: AuthUser }) {
    return this.notificationsService.markAllAsRead(req.user.id);
  }

  @Patch(":id/read")
  @ApiOperation({ summary: "Mark one notification as read (Owner only)" })
  @ApiParam({ name: "id", type: "string", format: "uuid" })
  @ApiResponse({ status: 200, description: "Notification marked as read" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden - not notification owner" })
  @ApiResponse({ status: 404, description: "Notification not found" })
  markAsRead(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() req: { user: AuthUser },
  ) {
    return this.notificationsService.markAsRead(id, req.user.id);
  }
}
