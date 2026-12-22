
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
import { PortfolioItem } from "./entities/portfolio-item.entity";
import { CreatePortfolioItemDto } from "./dto/create-portfolio-item.dto";
import { UpdatePortfolioItemDto } from "./dto/update-portfolio-item.dto";
import { User } from "@/modules/users/entities/user.entity";

@Injectable()
export class ProfilesService {
  constructor(
    @InjectRepository(ProfessionalProfile)
    private readonly profileRepository: Repository<ProfessionalProfile>,

    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    @InjectRepository(Experience)
    private readonly experienceRepository: Repository<Experience>,

    @InjectRepository(Education)
    private readonly educationRepository: Repository<Education>,

    @InjectRepository(PortfolioItem)
    private readonly portfolioItemRepository: Repository<PortfolioItem>,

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

  /**
   * Public view of a person's professional profile. Only fields meant for
   * outsiders are returned: no email, resume URL, role, or account status.
   */
  async findPublicProfile(userId: string) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      select: { id: true, fullName: true, createdAt: true },
    });

    if (!user) {
      throw new NotFoundException("User not found.");
    }

    const publicUser = {
      id: user.id,
      fullName: user.fullName,
      createdAt: user.createdAt,
    };

    const profile = await this.profileRepository.findOne({
      where: { user: { id: userId } },
    });

    if (!profile) {
      return { user: publicUser, profile: null };
    }

    const [experiences, educations, portfolioItems] = await Promise.all([
      this.experienceRepository.find({
        where: { profile: { user: { id: userId } } },
        order: { createdAt: "DESC" },
      }),
      this.educationRepository.find({
        where: { profile: { user: { id: userId } } },
        order: { createdAt: "DESC" },
      }),
      this.portfolioItemRepository.find({
        where: { profile: { user: { id: userId } } },
        order: { createdAt: "DESC" },
      }),
    ]);

    experiences.sort((a, b) => b.startDate.localeCompare(a.startDate));
    educations.sort((a, b) => {
      if (!a.startDate && !b.startDate) return 0;
      if (!a.startDate) return 1;
      if (!b.startDate) return -1;
      return b.startDate.localeCompare(a.startDate);
    });

    return {
      user: publicUser,
      profile: {
        headline: profile.headline,
        bio: profile.bio,
        location: profile.location,
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
        experiences,
        educations,
        portfolioItems,
      },
    };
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

    // EDUCATION CRUD

  // 1. Create an education record
  async createEducation(userId: string, dto: CreateEducationDto) {
    const profile = await this.findMyProfile(userId);

    const startDate = dto.startDate ?? null;
    const endDate = dto.endDate ?? null;

    this.validateEducationDates(startDate, endDate);

    const education = this.educationRepository.create({
      ...dto,
      startDate,
      endDate,
      profile,
    });

    const saved = await this.educationRepository.save(education);
    const { profile: _profile, ...result } = saved;

    return result;
  }

  // 2. Get all education records
  async findMyEducations(userId: string) {
    await this.findMyProfile(userId);

    return this.educationRepository.find({
      where: { profile: { user: { id: userId } } },
      order: { endDate: "DESC", createdAt: "DESC" },
    });
  }

  // 3. Get one education record
  async findOneEducation(userId: string, educationId: string) {
    const education = await this.educationRepository.findOne({
      where: {
        id: educationId,
        profile: { user: { id: userId } },
      },
    });

    if (!education) {
      throw new NotFoundException("Education record not found.");
    }

    return education;
  }

  // 4. Update an education record
  async updateEducation(
    userId: string,
    educationId: string,
    dto: UpdateEducationDto,
  ) {
    const education = await this.findOneEducation(userId, educationId);

    const startDate =
      dto.startDate === undefined ? education.startDate : dto.startDate;

    const endDate =
      dto.endDate === undefined ? education.endDate : dto.endDate;

    this.validateEducationDates(startDate, endDate);

    Object.assign(education, dto);

    const saved = await this.educationRepository.save(education);
    const { profile: _profile, ...result } = saved;

    return result;
  }

  // 5. Delete an education record
  async deleteEducation(userId: string, educationId: string) {
    const education = await this.findOneEducation(userId, educationId);

    await this.educationRepository.remove(education);

    return { message: "Education record deleted successfully." };
  }

  // EDUCATION DATE VALIDATION
  private validateEducationDates(
    startDate: string | null,
    endDate: string | null,
  ): void {
    if (startDate && endDate && endDate < startDate) {
      throw new BadRequestException(
        "End date cannot be earlier than start date.",
      );
    }
  }

    // PORTFOLIO ITEM CRUD

  // 1. Create a portfolio item
  async createPortfolioItem(
    userId: string,
    dto: CreatePortfolioItemDto,
  ) {
    const profile = await this.findMyProfile(userId);

    const portfolioItem = this.portfolioItemRepository.create({
      ...dto,
      technologies: dto.technologies ?? [],
      profile,
    });

    const saved = await this.portfolioItemRepository.save(portfolioItem);
    const { profile: _profile, ...result } = saved;

    return result;
  }

  // 2. Get all my portfolio items
  async findMyPortfolioItems(userId: string) {
    await this.findMyProfile(userId);

    return this.portfolioItemRepository.find({
      where: { profile: { user: { id: userId } } },
      order: { createdAt: "DESC" },
    });
  }

  // 3. Get one portfolio item
  async findOnePortfolioItem(userId: string, portfolioItemId: string) {
    const portfolioItem = await this.portfolioItemRepository.findOne({
      where: {
        id: portfolioItemId,
        profile: { user: { id: userId } },
      },
    });

    if (!portfolioItem) {
      throw new NotFoundException("Portfolio item not found.");
    }

    return portfolioItem;
  }

  // 4. Update a portfolio item
  async updatePortfolioItem(
    userId: string,
    portfolioItemId: string,
    dto: UpdatePortfolioItemDto,
  ) {
    const portfolioItem = await this.findOnePortfolioItem(
      userId,
      portfolioItemId,
    );

    Object.assign(portfolioItem, dto);

    const saved = await this.portfolioItemRepository.save(portfolioItem);
    const { profile: _profile, ...result } = saved;

    return result;
  }

  // 5. Delete a portfolio item
  async deletePortfolioItem(userId: string, portfolioItemId: string) {
    const portfolioItem = await this.findOnePortfolioItem(
      userId,
      portfolioItemId,
    );

    await this.portfolioItemRepository.remove(portfolioItem);

    return { message: "Portfolio item deleted successfully." };
  }

}
