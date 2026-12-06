import { MigrationInterface, QueryRunner } from "typeorm";

export class AddOrganizationVerificationRequests1796141640268
  implements MigrationInterface
{
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."organization_verification_status_enum" AS ENUM('PENDING', 'APPROVED', 'REJECTED')`,
    );

    await queryRunner.query(`
      CREATE TABLE "organization_verification_requests" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "organizationId" uuid NOT NULL,
        "requestedById" uuid NOT NULL,
        "status" "public"."organization_verification_status_enum" NOT NULL DEFAULT 'PENDING',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_organization_verification_requests_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_org_verification_requests_organization"
          FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_org_verification_requests_requester"
          FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "organization_verification_requests"`);
    await queryRunner.query(
      `DROP TYPE "public"."organization_verification_status_enum"`,
    );
  }
}
