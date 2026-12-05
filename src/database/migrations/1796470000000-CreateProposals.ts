
import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateProposals1796470000000
  implements MigrationInterface
{
  name = "CreateProposals1796470000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "proposals_status_enum"
      AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN')
    `);

    await queryRunner.query(`
      CREATE TABLE "proposals" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "project_id" uuid NOT NULL,
        "freelancer_user_id" uuid NOT NULL,
        "cover_letter" text NOT NULL,
        "proposed_amount" numeric(12,2) NOT NULL,
        "status" "proposals_status_enum" NOT NULL DEFAULT 'PENDING',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),

        CONSTRAINT "PK_proposals_id"
          PRIMARY KEY ("id"),

        CONSTRAINT "FK_proposals_project_id"
          FOREIGN KEY ("project_id")
          REFERENCES "projects"("id")
          ON DELETE RESTRICT,

        CONSTRAINT "FK_proposals_freelancer_user_id"
          FOREIGN KEY ("freelancer_user_id")
          REFERENCES "users"("id")
          ON DELETE RESTRICT,

        CONSTRAINT "CHK_proposals_proposed_amount_positive"
          CHECK ("proposed_amount" > 0)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_proposals_freelancer_id"
      ON "proposals" ("freelancer_user_id")
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_proposals_project_freelancer_active"
      ON "proposals" ("project_id", "freelancer_user_id")
      WHERE "status" IN ('PENDING', 'ACCEPTED')
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_proposals_project_accepted"
      ON "proposals" ("project_id")
      WHERE "status" = 'ACCEPTED'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE "proposals"
    `);

    await queryRunner.query(`
      DROP TYPE "proposals_status_enum"
    `);
  }
}
