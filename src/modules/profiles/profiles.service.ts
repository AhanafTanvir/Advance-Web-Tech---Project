
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { ProfessionalProfile } from "./entities/professional-profile.entity";
import { CreateProfileDto } from "./dto/create-profile.dto";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { Experience } from "./entities/experience.entity";
import { CreateExperienceDto } from "./dto/create-experience.dto";
import { UpdateExperienceDto } from "./dto/update-experience.dto";
import { Education } from "./entities/education.entity";
import { CreateEducationDto } from "./dto/create-education.dto";
import { UpdateEducationDto } from "./dto/update-education.dto";

@Injectable()
export class ProfilesService {
  constructor(
    @InjectRepository(ProfessionalProfile)
    private readonly profileRepository: Repository<ProfessionalProfile>,

    @InjectRepository(Experience)
    private readonly experienceRepository: Repository<Experience>,

  ) {}

  async create(
    userId: string,
    createProfileDto: CreateProfileDto,
  ): Promise<ProfessionalProfile> {
    const existingProfile = await this.profileRepository.findOne({
      where: {
        user: { id: userId },
      },
    });

    if (existingProfile) {
      throw new ConflictException(
        "A professional profile already exists for this user.",
      );
    }

    try {
      const profile = this.profileRepository.create({
        ...createProfileDto,
        user: { id: userId },
      });

      return await this.profileRepository.save(profile);
    } catch (error: unknown) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "23505"
      ) {
        throw new ConflictException(
          "A professional profile already exists for this user.",
        );
      }

      throw error;
    }
  }

  async findMyProfile(userId: string): Promise<ProfessionalProfile> {
    const profile = await this.profileRepository.findOne({
      where: {
        user: { id: userId },
      },
      relations: {
        user: false,
      },
    });

    if (!profile) {
      throw new NotFoundException("Professional profile not found.");
    }

    return profile;
  }

  async updateMyProfile(
    userId: string,
    updateProfileDto: UpdateProfileDto,
  ): Promise<ProfessionalProfile> {
    const profile = await this.findMyProfile(userId);

    Object.assign(profile, updateProfileDto);

    return this.profileRepository.save(profile);
  }


  // EXPERIENCE CRUD

  // 1. Create an experience
  async createExperience(
    userId: string,
    dto: CreateExperienceDto,
  ) {
    const profile = await this.findMyProfile(userId);

    const isCurrent = dto.isCurrent ?? false;
    const endDate = dto.endDate ?? null;

    this.validateExperienceDates(
      dto.startDate,
      endDate,
      isCurrent,
    );

    const experience = this.experienceRepository.create({
      ...dto,
      endDate,
      isCurrent,
      profile,
    });

    const saved = await this.experienceRepository.save(experience);

    const { profile: _profile, ...result } = saved;
    return result;
  }

  // 2. Get all experiences belonging to the user
  async findMyExperiences(userId: string) {
    await this.findMyProfile(userId);

    return this.experienceRepository.find({
      where: {
        profile: {
          user: { id: userId },
        },
      },
      order: {
        startDate: "DESC",
        createdAt: "DESC",
      },
    });
  }

  // 3. Get one experience
  async findOneExperience(
    userId: string,
    experienceId: string,
  ) {
    const experience = await this.experienceRepository.findOne({
      where: {
        id: experienceId,
        profile: {
          user: { id: userId },
        },
      },
    });

    if (!experience) {
      throw new NotFoundException("Experience not found.");
    }

    return experience;
  }

  // 4. Update an experience
  async updateExperience(
    userId: string,
    experienceId: string,
    dto: UpdateExperienceDto,
  ) {
    const experience = await this.findOneExperience(
      userId,
      experienceId,
    );

    const startDate = dto.startDate ?? experience.startDate;
    const endDate =
      dto.endDate === undefined
        ? experience.endDate
        : dto.endDate;

    const isCurrent = dto.isCurrent ?? experience.isCurrent;

    this.validateExperienceDates(
      startDate,
      endDate,
      isCurrent,
    );

    Object.assign(experience, dto);

    const saved = await this.experienceRepository.save(experience);

    const { profile: _profile, ...result } = saved;
    return result;
  }

  // 5. Delete an experience
  async deleteExperience(
    userId: string,
    experienceId: string,
  ) {
    const experience = await this.findOneExperience(
      userId,
      experienceId,
    );

    await this.experienceRepository.remove(experience);

    return {
      message: "Experience deleted successfully.",
    };
  }

  // EXPERIENCE DATE VALIDATION
  private validateExperienceDates(
    startDate: string,
    endDate: string | null,
    isCurrent: boolean,
  ): void {
    if (isCurrent && endDate !== null) {
      throw new BadRequestException(
        "Current experiences cannot have an end date.",
      );
    }

    if (endDate !== null && endDate < startDate) {
      throw new BadRequestException(
        "End date cannot be earlier than start date.",
      );
    }
  }

}
