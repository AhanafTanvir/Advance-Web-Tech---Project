import { MigrationInterface, QueryRunner } from "typeorm";

// NEW FILE — before: no FK, no proposed_rate, no history, old enum literals
export class AlignProposalsWithReport1796562237336
  implements MigrationInterface
{
  async up(queryRunner: QueryRunner): Promise<void> {
    // BEFORE: partial indexes referenced 'PENDING' — drop before renaming the enum value
    await queryRunner.query(`DROP INDEX "IDX_proposals_project_freelancer_active"`);
    await queryRunner.query(`DROP INDEX "IDX_proposals_project_accepted"`);
    await queryRunner.query(
      `ALTER TABLE "proposals" ALTER COLUMN "status" DROP DEFAULT`, // BEFORE: DEFAULT 'PENDING'
    );

    // BEFORE: PENDING / REJECTED → AFTER: SUBMITTED / DECLINED
    await queryRunner.query(
      `ALTER TYPE "public"."proposals_status_enum" RENAME VALUE 'PENDING' TO 'SUBMITTED'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."proposals_status_enum" RENAME VALUE 'REJECTED' TO 'DECLINED'`,
    );

    // AFTER: new default
    await queryRunner.query(
      `ALTER TABLE "proposals" ALTER COLUMN "status" SET DEFAULT 'SUBMITTED'`,
    );

    // ADDED: proposed_rate (before: column did not exist)
    await queryRunner.query(
      `ALTER TABLE "proposals" ADD COLUMN "proposed_rate" numeric(12,2)`,
    );
    await queryRunner.query(
      `ALTER TABLE "proposals" ADD CONSTRAINT "CHK_proposals_rate_positive" CHECK ("proposed_rate" IS NULL OR "proposed_rate" > 0)`,
    );

    // AFTER: recreate indexes with the new literal
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_proposals_project_freelancer_active" ON "proposals" ("project_id", "freelancer_user_id") WHERE "status" IN ('SUBMITTED', 'ACCEPTED')`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_proposals_project_accepted" ON "proposals" ("project_id") WHERE "status" = 'ACCEPTED'`,
    );

    // ADDED: status history table
    await queryRunner.query(`
      CREATE TABLE "proposal_status_history" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "proposal_id" uuid NOT NULL,
        "from_status" "public"."proposals_status_enum",
        "to_status" "public"."proposals_status_enum" NOT NULL,
        "changed_by" uuid,
        "note" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_proposal_status_history_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_proposal_status_history_proposal" FOREIGN KEY ("proposal_id") REFERENCES "proposals"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_proposal_status_history_user" FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);

    // ADDED: BEFORE engagements.proposal_id was a plain nullable unique UUID (no FK)
    await queryRunner.query(
      `ALTER TABLE "engagements" ADD CONSTRAINT "FK_engagements_proposal_id" FOREIGN KEY ("proposal_id") REFERENCES "proposals"("id") ON DELETE RESTRICT`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "engagements" DROP CONSTRAINT "FK_engagements_proposal_id"`,
    );
    await queryRunner.query(`DROP TABLE "proposal_status_history"`);
    await queryRunner.query(`DROP INDEX "IDX_proposals_project_freelancer_active"`);
    await queryRunner.query(`DROP INDEX "IDX_proposals_project_accepted"`);
    await queryRunner.query(
      `ALTER TABLE "proposals" DROP CONSTRAINT "CHK_proposals_rate_positive"`,
    );
    await queryRunner.query(`ALTER TABLE "proposals" DROP COLUMN "proposed_rate"`);
    await queryRunner.query(`ALTER TABLE "proposals" ALTER COLUMN "status" DROP DEFAULT`);
    await queryRunner.query(
      `ALTER TYPE "public"."proposals_status_enum" RENAME VALUE 'SUBMITTED' TO 'PENDING'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."proposals_status_enum" RENAME VALUE 'DECLINED' TO 'REJECTED'`,
    );
    await queryRunner.query(
      `ALTER TABLE "proposals" ALTER COLUMN "status" SET DEFAULT 'PENDING'`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_proposals_project_freelancer_active" ON "proposals" ("project_id", "freelancer_user_id") WHERE "status" IN ('PENDING', 'ACCEPTED')`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_proposals_project_accepted" ON "proposals" ("project_id") WHERE "status" = 'ACCEPTED'`,
    );
  }
}
