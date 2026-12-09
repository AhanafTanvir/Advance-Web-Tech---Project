import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateConversationsAndNotifications1796760000000
  implements MigrationInterface
{
  name = "CreateConversationsAndNotifications1796760000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."conversations_context_type_enum" AS ENUM('APPLICATION', 'PROPOSAL', 'ENGAGEMENT')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."notifications_type_enum" AS ENUM('NEW_MESSAGE', 'APPLICATION_SUBMITTED', 'APPLICATION_STATUS_CHANGED', 'PROPOSAL_SUBMITTED', 'PROPOSAL_STATUS_CHANGED', 'ENGAGEMENT_CREATED', 'MILESTONE_UPDATED', 'ENGAGEMENT_COMPLETED', 'REVIEW_RECEIVED', 'SYSTEM')`,
    );

    await queryRunner.query(`
      CREATE TABLE "conversations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "context_type" "public"."conversations_context_type_enum" NOT NULL,
        "context_id" uuid NOT NULL,
        "application_id" uuid,
        "proposal_id" uuid,
        "engagement_id" uuid,
        "last_message_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_conversations_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_conversations_context" UNIQUE ("context_type", "context_id"),
        CONSTRAINT "CHK_conversations_context_fk" CHECK (
          ("context_type" = 'APPLICATION' AND "application_id" = "context_id" AND "proposal_id" IS NULL AND "engagement_id" IS NULL)
          OR ("context_type" = 'PROPOSAL' AND "proposal_id" = "context_id" AND "application_id" IS NULL AND "engagement_id" IS NULL)
          OR ("context_type" = 'ENGAGEMENT' AND "engagement_id" = "context_id" AND "application_id" IS NULL AND "proposal_id" IS NULL)
        ),
        CONSTRAINT "FK_conversations_application" FOREIGN KEY ("application_id") REFERENCES "job_applications"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_conversations_proposal" FOREIGN KEY ("proposal_id") REFERENCES "proposals"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_conversations_engagement" FOREIGN KEY ("engagement_id") REFERENCES "engagements"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_conversations_context" ON "conversations" ("context_type", "context_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_conversations_last_message_at" ON "conversations" ("last_message_at")`,
    );

    await queryRunner.query(`
      CREATE TABLE "conversation_participants" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "conversation_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "joined_at" timestamptz NOT NULL DEFAULT now(),
        "last_read_at" timestamptz,
        CONSTRAINT "PK_conversation_participants_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_conversation_participants_conv_user" UNIQUE ("conversation_id", "user_id"),
        CONSTRAINT "FK_conversation_participants_conversation" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_conversation_participants_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_conversation_participants_conversation_id" ON "conversation_participants" ("conversation_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_conversation_participants_user_id" ON "conversation_participants" ("user_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "messages" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "conversation_id" uuid NOT NULL,
        "sender_user_id" uuid NOT NULL,
        "content" text NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_messages_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_messages_conversation" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_messages_sender" FOREIGN KEY ("sender_user_id") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_messages_conversation_created" ON "messages" ("conversation_id", "created_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_messages_sender_user_id" ON "messages" ("sender_user_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "notifications" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "type" "public"."notifications_type_enum" NOT NULL DEFAULT 'SYSTEM',
        "title" varchar(200) NOT NULL,
        "body" text NOT NULL,
        "reference_type" varchar(50),
        "reference_id" uuid,
        "is_read" boolean NOT NULL DEFAULT false,
        "read_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_notifications_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_notifications_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_notifications_user_created" ON "notifications" ("user_id", "created_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_notifications_user_is_read" ON "notifications" ("user_id", "is_read")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "notifications"`);
    await queryRunner.query(`DROP TABLE "messages"`);
    await queryRunner.query(`DROP TABLE "conversation_participants"`);
    await queryRunner.query(`DROP TABLE "conversations"`);
    await queryRunner.query(`DROP TYPE "public"."notifications_type_enum"`);
    await queryRunner.query(
      `DROP TYPE "public"."conversations_context_type_enum"`,
    );
  }
}
