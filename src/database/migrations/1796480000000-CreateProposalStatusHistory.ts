
import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateProposalStatusHistory1796480000000
  implements MigrationInterface
{
  name = "CreateProposalStatusHistory1796480000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "proposal_status_history" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "proposal_id" uuid NOT NULL,
        "changed_by" uuid NOT NULL,
        "from_status" "proposals_status_enum",
        "to_status" "proposals_status_enum" NOT NULL,
        "note" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),

        CONSTRAINT "PK_proposal_status_history_id"
          PRIMARY KEY ("id"),

        CONSTRAINT "FK_proposal_status_history_proposal_id"
          FOREIGN KEY ("proposal_id")
          REFERENCES "proposals"("id")
          ON DELETE CASCADE,

        CONSTRAINT "FK_proposal_status_history_changed_by"
          FOREIGN KEY ("changed_by")
          REFERENCES "users"("id")
          ON DELETE RESTRICT
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_proposal_status_history_proposal_id"
      ON "proposal_status_history" ("proposal_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_proposal_status_history_changed_by"
      ON "proposal_status_history" ("changed_by")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE "proposal_status_history"
    `);
  }
}
