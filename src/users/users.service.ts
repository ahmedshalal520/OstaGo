import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserRole } from './entities/user.entity';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  async findById(id: string): Promise<User> {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userRepo.findOne({ where: { email } });
  }

  async findByEmailVerificationToken(token: string): Promise<User | null> {
    return this.userRepo.findOne({ where: { emailVerificationToken: token } });
  }

  async findByPasswordResetToken(token: string): Promise<User | null> {
    return this.userRepo.findOne({ where: { passwordResetToken: token } });
  }

  async emailExists(email: string): Promise<boolean> {
    const count = await this.userRepo.count({ where: { email } });
    return count > 0;
  }

  async create(data: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    emailVerificationToken: string;
    emailVerificationExpiresAt: Date;
  }): Promise<User> {
    const exists = await this.emailExists(data.email);
    if (exists) throw new ConflictException('Email already in use');

    const hashedPassword = await bcrypt.hash(data.password, 12);

    const user = this.userRepo.create({
      ...data,
      password: hashedPassword,
      status: 'pending_verification',
      isEmailVerified: false,
    });

    return this.userRepo.save(user);
  }

  async save(user: User): Promise<User> {
    return this.userRepo.save(user);
  }

  async updatePassword(userId: string, newPassword: string): Promise<void> {
    const hashed = await bcrypt.hash(newPassword, 12);
    await this.userRepo.update(userId, {
      password: hashed,
      passwordResetToken: null,
      passwordResetExpiresAt: null,
    });
  }

  async updateFcmToken(userId: string, fcmToken: string): Promise<void> {
    await this.userRepo.update(userId, { fcmToken });
  }

  async getProfile(userId: string): Promise<Partial<User>> {
    const user = await this.findById(userId);
    const { password, emailVerificationToken, passwordResetToken, ...safe } = user;
    return safe;
  }

  async updateProfile(
    userId: string,
    data: { name?: string; phone?: string; language?: string; avatarUrl?: string },
  ): Promise<Partial<User>> {
    await this.userRepo.update(userId, data);
    return this.getProfile(userId);
  }

  async softDelete(userId: string): Promise<void> {
    await this.userRepo.softDelete(userId);
  }
}