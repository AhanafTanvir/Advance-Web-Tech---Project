import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Added: salary range/period, experience level and category on jobs so the
 * job board can show compensation and filter by seniority/category.
 * Every column is nullable, so existing listings stay valid.
 */
export class AddJobMarketplaceFields1797829400000
  implements MigrationInterface
{
  name = "AddJobMarketplaceFields1797829400000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "jobs"
        ADD COLUMN "salary_min" numeric(12,2),
        ADD COLUMN "salary_max" numeric(12,2),
        ADD COLUMN "salary_currency" varchar(3),
        ADD COLUMN "salary_period" varchar(10),
        ADD COLUMN "experience_level" varchar(20),
        ADD COLUMN "category" varchar(80)`,
    );

    await queryRunner.query(
      `ALTER TABLE "jobs"
        ADD CONSTRAINT "CHK_jobs_salary_nonnegative"
          CHECK (("salary_min" IS NULL OR "salary_min" >= 0) AND ("salary_max" IS NULL OR "salary_max" >= 0)),
        ADD CONSTRAINT "CHK_jobs_salary_range"
          CHECK ("salary_min" IS NULL OR "salary_max" IS NULL OR "salary_min" <= "salary_max")`,
    );

    await queryRunner.query(
      `CREATE INDEX "IDX_jobs_experience_level" ON "jobs" ("experience_level")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_jobs_category" ON "jobs" ("category")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_jobs_category"`);
    await queryRunner.query(`DROP INDEX "IDX_jobs_experience_level"`);
    await queryRunner.query(
      `ALTER TABLE "jobs"
        DROP CONSTRAINT "CHK_jobs_salary_range",
        DROP CONSTRAINT "CHK_jobs_salary_nonnegative"`,
    );
    await queryRunner.query(
      `ALTER TABLE "jobs"
        DROP COLUMN "category",
        DROP COLUMN "experience_level",
        DROP COLUMN "salary_period",
        DROP COLUMN "salary_currency",
        DROP COLUMN "salary_max",
        DROP COLUMN "salary_min"`,
    );
  }
}
