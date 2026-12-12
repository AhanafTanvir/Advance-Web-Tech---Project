
import { MigrationInterface, QueryRunner } from "typeorm";

export class AddSkillForeignKeyToProfileSkills1796985490179
  implements MigrationInterface
{
  name = "AddSkillForeignKeyToProfileSkills1796985490179";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "profile_skills"
      ADD CONSTRAINT "FK_profile_skills_skill_id"
      FOREIGN KEY ("skill_id")
      REFERENCES "skills"("id")
      ON DELETE RESTRICT
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "profile_skills"
      DROP CONSTRAINT "FK_profile_skills_skill_id"
    `);
  }
}
