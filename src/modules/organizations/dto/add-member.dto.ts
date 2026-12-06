import { IsUUID } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class AddMemberDto {
  @ApiProperty({
    format: "uuid",
    description: "ID of the user to add as a member",
  })
  @IsUUID()
  userId!: string;
}
