import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import * as nodemailer from 'nodemailer';
import { UsersService } from '../users/users.service';
import { CustomersService } from '../customers/customers.service';
import { CraftsmenService } from '../craftsmen/craftsmen.service';
import { RefreshToken } from './entities/refresh-token.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { User } from '../users/entities/user.entity';

@Injectable()
export class AuthService {
  private transporter: nodemailer.Transporter;

  constructor(
    private readonly usersService: UsersService,
    private readonly customersService: CustomersService,
    private readonly craftsmenService: CraftsmenService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepo: Repository<RefreshToken>,
  ) {
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: this.config.get<string>('email.user'),
        pass: this.config.get<string>('email.password'),
      },
    });
  }

  // ─── Register ────────────────────────────────────────────────────────────────

  async register(dto: RegisterDto) {
    const exists = await this.usersService.emailExists(dto.email);
    if (exists) throw new ConflictException('Email already in use');

    const verificationToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h

    const user = await this.usersService.create({
      name: dto.name,
      email: dto.email,
      password: dto.password,
      role: dto.role,
      emailVerificationToken: verificationToken,
      emailVerificationExpiresAt: expiresAt,
    });

    // Create role profile
    if (dto.role === 'customer') {
      await this.customersService.create(user.id);
    } else {
      await this.craftsmenService.create(user.id);
    }

    await this.sendVerificationEmail(user.email, user.name, verificationToken);

    return {
      message: 'Registration successful. Please verify your email.',
    };
  }

  // ─── Verify Email ─────────────────────────────────────────────────────────────

  async verifyEmail(token: string) {
    const user = await this.usersService.findByEmailVerificationToken(token);

    if (!user) {
      throw new BadRequestException('Invalid verification token');
    }

    if (user.emailVerificationExpiresAt < new Date()) {
      throw new BadRequestException('Verification token has expired');
    }

    if (user.isEmailVerified) {
      throw new BadRequestException('Email is already verified');
    }

    user.isEmailVerified = true;
    user.status = 'active';
    user.emailVerificationToken = null;
    user.emailVerificationExpiresAt = null;

    await this.usersService.save(user);

    return { message: 'Email verified successfully. You can now log in.' };
  }

  // ─── Login ───────────────────────────────────────────────────────────────────

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmail(dto.email);

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordMatch = await bcrypt.compare(dto.password, user.password);
    if (!passwordMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.isEmailVerified) {
      throw new UnauthorizedException('Please verify your email before logging in');
    }

    if (user.status === 'suspended') {
      throw new UnauthorizedException('Your account has been suspended');
    }

    if (user.status === 'deleted') {
      throw new UnauthorizedException('Account not found');
    }

    const tokens = await this.generateTokens(user);
    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
      },
      ...tokens,
    };
  }

  // ─── Refresh Token ────────────────────────────────────────────────────────────

  async refreshTokens(userId: string, incomingToken: string) {
    const stored = await this.refreshTokenRepo.findOne({
      where: { userId, token: incomingToken, isRevoked: false },
    });

    if (!stored || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    // Rotate — revoke old, issue new
    stored.isRevoked = true;
    await this.refreshTokenRepo.save(stored);

    const user = await this.usersService.findById(userId);
    return this.generateTokens(user);
  }

  // ─── Logout ──────────────────────────────────────────────────────────────────

  async logout(userId: string, refreshToken: string) {
    await this.refreshTokenRepo.update(
      { userId, token: refreshToken },
      { isRevoked: true },
    );
    return { message: 'Logged out successfully' };
  }

  // ─── Forgot Password ──────────────────────────────────────────────────────────

  async forgotPassword(email: string) {
    const user = await this.usersService.findByEmail(email);

    // Always return success to prevent email enumeration
    if (!user) {
      return { message: 'If this email exists, a reset link has been sent.' };
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1h

    user.passwordResetToken = resetToken;
    user.passwordResetExpiresAt = expiresAt;
    await this.usersService.save(user);

    await this.sendPasswordResetEmail(user.email, user.name, resetToken);

    return { message: 'If this email exists, a reset link has been sent.' };
  }

  // ─── Reset Password ───────────────────────────────────────────────────────────

  async resetPassword(token: string, newPassword: string) {
    const user = await this.usersService.findByPasswordResetToken(token);

    if (!user) {
      throw new BadRequestException('Invalid reset token');
    }

    if (user.passwordResetExpiresAt < new Date()) {
      throw new BadRequestException('Reset token has expired');
    }

    await this.usersService.updatePassword(user.id, newPassword);

    // Revoke all refresh tokens on password reset
    await this.refreshTokenRepo.update(
      { userId: user.id },
      { isRevoked: true },
    );

    return { message: 'Password reset successful. Please log in.' };
  }

  // ─── Resend Verification ──────────────────────────────────────────────────────

  async resendVerification(email: string) {
    const user = await this.usersService.findByEmail(email);

    if (!user) {
      return { message: 'If this email exists, a verification link has been sent.' };
    }

    if (user.isEmailVerified) {
      throw new BadRequestException('Email is already verified');
    }

    const verificationToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    user.emailVerificationToken = verificationToken;
    user.emailVerificationExpiresAt = expiresAt;
    await this.usersService.save(user);

    await this.sendVerificationEmail(user.email, user.name, verificationToken);

    return { message: 'If this email exists, a verification link has been sent.' };
  }

  // ─── Private Helpers ──────────────────────────────────────────────────────────

  private async generateTokens(user: User) {
    const payload = { sub: user.id, email: user.email, role: user.role };

    const accessToken = this.jwtService.sign(payload, {
      secret: this.config.get<string>('jwt.secret'),
      expiresIn: this.config.get<string>('jwt.expiresIn'),
    });

    const refreshToken = this.jwtService.sign(payload, {
      secret: this.config.get<string>('jwt.refreshSecret'),
      expiresIn: this.config.get<string>('jwt.refreshExpiresIn'),
    });

    const expiresAt = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000, // 7d
    );

    await this.refreshTokenRepo.save(
      this.refreshTokenRepo.create({
        userId: user.id,
        token: refreshToken,
        expiresAt,
      }),
    );

    return { accessToken, refreshToken };
  }

  private async sendVerificationEmail(
    email: string,
    name: string,
    token: string,
  ) {
    const url = `${this.config.get('frontendUrl')}/verify-email?token=${token}`;

    await this.transporter.sendMail({
      from: `"Handyman Platform" <${this.config.get('email.user')}>`,
      to: email,
      subject: 'Verify your email',
      html: `
        <h2>Hello ${name},</h2>
        <p>Thanks for registering. Please verify your email by clicking the link below:</p>
        <a href="${url}" style="
          display:inline-block;
          padding:12px 24px;
          background:#f97316;
          color:#fff;
          border-radius:6px;
          text-decoration:none;
          font-weight:bold;
        ">Verify Email</a>
        <p>This link expires in 24 hours.</p>
        <p>If you did not create an account, ignore this email.</p>
      `,
    });
  }

  private async sendPasswordResetEmail(
    email: string,
    name: string,
    token: string,
  ) {
    const url = `${this.config.get('frontendUrl')}/reset-password?token=${token}`;

    await this.transporter.sendMail({
      from: `"Handyman Platform" <${this.config.get('email.user')}>`,
      to: email,
      subject: 'Reset your password',
      html: `
        <h2>Hello ${name},</h2>
        <p>We received a request to reset your password. Click below to proceed:</p>
        <a href="${url}" style="
          display:inline-block;
          padding:12px 24px;
          background:#f97316;
          color:#fff;
          border-radius:6px;
          text-decoration:none;
          font-weight:bold;
        ">Reset Password</a>
        <p>This link expires in 1 hour.</p>
        <p>If you did not request this, ignore this email.</p>
      `,
    });
  }
}