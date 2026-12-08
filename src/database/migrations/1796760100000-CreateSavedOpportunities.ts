import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateSavedOpportunities1796760100000
  implements MigrationInterface
{
  name = "CreateSavedOpportunities1796760100000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."saved_opportunities_target_type_enum" AS ENUM('JOB', 'PROJECT')`,
    );

    await queryRunner.query(`
      CREATE TABLE "saved_opportunities" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "target_type" "public"."saved_opportunities_target_type_enum" NOT NULL,
        "target_id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_saved_opportunities_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_saved_opportunities_user_target" UNIQUE ("user_id", "target_type", "target_id"),
        CONSTRAINT "FK_saved_opportunities_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(
      `CREATE INDEX "IDX_saved_opportunities_user_created" ON "saved_opportunities" ("user_id", "created_at")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "saved_opportunities"`);
    await queryRunner.query(
      `DROP TYPE "public"."saved_opportunities_target_type_enum"`,
    );
  }
}
