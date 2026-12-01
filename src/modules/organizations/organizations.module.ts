import { Module } from '@nestjs/common';
import { OrganizationMembership } from './entities/organization-membership.entity';
import { OrganizationVerificationRequest } from './entities/organization-verification-request.entity';
import { Organization } from './entities/organization.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrganizationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';
import { UsersModule } from '../users/users.module';

@Module({
    imports: [TypeOrmModule.forFeature([Organization, OrganizationMembership, OrganizationVerificationRequest]), UsersModule],
    controllers: [OrganizationsController],
    providers: [OrganizationsService],
    exports: [OrganizationsService]
})
export class OrganizationsModule {}