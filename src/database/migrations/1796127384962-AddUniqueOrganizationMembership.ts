import { MigrationInterface, QueryRunner } from "typeorm";

export class AddUniqueOrganizationMembership1796127384962
  implements MigrationInterface
{
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_org_membership_user_org" ON "organization_memberships" ("userId", "organizationId")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "UQ_org_membership_user_org"`);
  }
}
