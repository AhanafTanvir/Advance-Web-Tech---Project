import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { Organization } from "../../organizations/entities/organization.entity";
import { JobApplication } from "../../applications/entities/job-application.entity";

export enum JobType {
  FULL_TIME = "FULL_TIME",
  PART_TIME = "PART_TIME",
  CONTRACT = "CONTRACT",
  INTERNSHIP = "INTERNSHIP",
  TEMPORARY = "TEMPORARY",
  REMOTE = "REMOTE",
}

/** From the user's previous Jobs implementation. */
export enum JobStatus {
  DRAFT = "DRAFT",
  OPEN = "OPEN",
  CLOSED = "CLOSED",
}

/** Added: compensation period for the salary fields below. */
export enum SalaryPeriod {
  HOUR = "HOUR",
  DAY = "DAY",
  MONTH = "MONTH",
  YEAR = "YEAR",
}

/** Added: seniority shown on the job board filter sidebar. */
export enum ExperienceLevel {
  INTERNSHIP = "INTERNSHIP",
  JUNIOR = "JUNIOR",
  MID = "MID",
  SENIOR = "SENIOR",
}

@Entity("jobs")
export class Job {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  // This project uses snake_case for Jobs (unlike the standalone prototype).
  @Column({ type: "uuid", name: "organization_id" })
  organizationId!: string;

  @ManyToOne(() => Organization, { onDelete: "CASCADE" })
  @JoinColumn({ name: "organization_id" })
  organization!: Organization;

  @Column({ type: "varchar", length: 180 })
  title!: string;

  @Column({ type: "text" })
  description!: string;

  @Column({ type: "varchar", length: 50, name: "job_type", default: JobType.FULL_TIME })
  jobType!: JobType;

  @Column({ type: "varchar", length: 255, nullable: true })
  location!: string | null;

  @Column({ type: "varchar", length: 20, default: JobStatus.OPEN })
  status!: JobStatus;

  @Column({ type: "timestamptz", nullable: true })
  deadline!: Date | null;

  // Added: optional compensation range. Numeric columns return strings.
  @Column({ type: "numeric", precision: 12, scale: 2, name: "salary_min", nullable: true })
  salaryMin!: string | null;

  @Column({ type: "numeric", precision: 12, scale: 2, name: "salary_max", nullable: true })
  salaryMax!: string | null;

  @Column({ type: "varchar", length: 3, name: "salary_currency", nullable: true })
  salaryCurrency!: string | null;

  @Column({ type: "varchar", length: 10, name: "salary_period", nullable: true })
  salaryPeriod!: SalaryPeriod | null;

  @Column({ type: "varchar", length: 20, name: "experience_level", nullable: true })
  experienceLevel!: ExperienceLevel | null;

  @Column({ type: "varchar", length: 80, nullable: true })
  category!: string | null;

  @OneToMany(() => JobApplication, (application) => application.job)
  applications!: JobApplication[];

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
