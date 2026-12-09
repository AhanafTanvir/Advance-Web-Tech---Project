import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { BullModule } from "@nestjs/bull";
import { PostgresDatabaseProviderModule } from "@/providers/database/postgres/provider.module";
import { AppController } from "@/src/app.controller";
import { AppService } from "@/src/app.service";
import global_config from "@/config/global_config";
import { OrganizationsModule } from "./modules/organizations/organizations.module";
import { AuthModule } from "./modules/auth/auth.module";
import { ProfilesModule } from "./modules/profiles/profiles.module";
import { ProjectsModule } from "./modules/projects/projects.module";
import { JobsModule } from "./modules/jobs/jobs.module";
import { ApplicationsModule } from "./modules/applications/applications.module";
import { ProposalsModule } from "./modules/proposals/proposals.module";
import { EngagementsModule } from "./modules/engagements/engagements.module";
import { ConversationsModule } from "./modules/conversations/conversations.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { SavedOpportunitiesModule } from "./modules/saved-opportunities/saved-opportunities.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [global_config],
    }),
    BullModule.forRoot({
      url: process.env.REDIS_URL,
    }),
    PostgresDatabaseProviderModule,
    OrganizationsModule,
    AuthModule,
    ProfilesModule,
    ProjectsModule,
    JobsModule,
    ApplicationsModule,
    ProposalsModule,
    EngagementsModule,
    ConversationsModule,
    NotificationsModule,
    SavedOpportunitiesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
