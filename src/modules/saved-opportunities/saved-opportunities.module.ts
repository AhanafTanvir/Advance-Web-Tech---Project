import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { Job } from "@/modules/jobs/entities/job.entity";
import { Project } from "@/modules/projects/entities/project.entity";
import { SavedOpportunity } from "./entities/saved-opportunity.entity";
import { SavedOpportunitiesController } from "./saved-opportunities.controller";
import { SavedOpportunitiesService } from "./saved-opportunities.service";

@Module({
  imports: [TypeOrmModule.forFeature([SavedOpportunity, Job, Project])],
  controllers: [SavedOpportunitiesController],
  providers: [SavedOpportunitiesService],
  exports: [SavedOpportunitiesService],
})
export class SavedOpportunitiesModule {}
