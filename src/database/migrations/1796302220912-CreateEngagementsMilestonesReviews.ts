import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateEngagementsMilestonesReviews1796302220912
  implements MigrationInterface
{
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."engagements_status_enum" AS ENUM('ACTIVE', 'COMPLETED', 'CANCELLED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."milestones_status_enum" AS ENUM('PENDING', 'SUBMITTED', 'DONE')`,
    );

    await queryRunner.query(`
      CREATE TABLE "engagements" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "project_id" uuid NOT NULL,
        "proposal_id" uuid,
        "client_user_id" uuid NOT NULL,
        "freelancer_user_id" uuid NOT NULL,
        "status" "public"."engagements_status_enum" NOT NULL DEFAULT 'ACTIVE',
        "agreed_terms" text,
        "started_at" timestamptz NOT NULL DEFAULT now(),
        "completed_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_engagements_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_engagements_proposal_id" UNIQUE ("proposal_id"),
        CONSTRAINT "CHK_engagements_participants" CHECK ("client_user_id" <> "freelancer_user_id"),
        CONSTRAINT "FK_engagements_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_engagements_client" FOREIGN KEY ("client_user_id") REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_engagements_freelancer" FOREIGN KEY ("freelancer_user_id") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_engagements_status" ON "engagements" ("status")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_engagements_client" ON "engagements" ("client_user_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_engagements_freelancer" ON "engagements" ("freelancer_user_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "milestones" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "engagement_id" uuid NOT NULL,
        "title" varchar(200) NOT NULL,
        "description" text,
        "due_date" date NOT NULL,
        "status" "public"."milestones_status_enum" NOT NULL DEFAULT 'PENDING',
        "submitted_at" timestamptz,
        "completed_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_milestones_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_milestones_engagement" FOREIGN KEY ("engagement_id") REFERENCES "engagements"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_milestones_engagement_id" ON "milestones" ("engagement_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "reviews" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "engagement_id" uuid NOT NULL,
        "reviewer_user_id" uuid NOT NULL,
        "reviewee_user_id" uuid NOT NULL,
        "rating" integer NOT NULL,
        "comment" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_reviews_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_reviews_engagement_reviewer" UNIQUE ("engagement_id", "reviewer_user_id"),
        CONSTRAINT "CHK_reviews_rating" CHECK ("rating" >= 1 AND "rating" <= 5),
        CONSTRAINT "FK_reviews_engagement" FOREIGN KEY ("engagement_id") REFERENCES "engagements"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_reviews_reviewer" FOREIGN KEY ("reviewer_user_id") REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_reviews_reviewee" FOREIGN KEY ("reviewee_user_id") REFERENCES "users"("id") ON DELETE RESTRICT
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "reviews"`);
    await queryRunner.query(`DROP TABLE "milestones"`);
    await queryRunner.query(`DROP TABLE "engagements"`);
    await queryRunner.query(
      `DROP TYPE "public"."milestones_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."engagements_status_enum"`,
    );
  }
}
