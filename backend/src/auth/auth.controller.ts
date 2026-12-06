import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import type { AuthUser } from '../common/interfaces/jwt-payload.interface';
import { AuthService } from './auth.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ConfirmPasswordDto } from './dto/confirm-password.dto';
import { DeleteAccountDto } from './dto/delete-account.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { GoogleSignInDto } from './dto/google-sign-in.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterDto } from './dto/register.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

/** Stricter rate limit for credential endpoints to slow down brute forcing. */
export const CREDENTIAL_LIMIT = { default: { limit: 10, ttl: 60_000 } };

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Create an account and receive a token pair (user is signed in immediately). */
  @Public()
  @Throttle(CREDENTIAL_LIMIT)
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  /** Exchange email + password for a token pair. */
  @Public()
  @Throttle(CREDENTIAL_LIMIT)
  @HttpCode(HttpStatus.OK)
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  /**
   * Sign in, or sign up the first time, with a Google ID token from the app.
   * If an email/password account already uses the address, the answer is 409
   * with `code: GOOGLE_LINK_PASSWORD_REQUIRED` until that account's password
   * is sent along, which connects Google to it.
   */
  @Public()
  @Throttle(CREDENTIAL_LIMIT)
  @HttpCode(HttpStatus.OK)
  @Post('google')
  google(@Body() dto: GoogleSignInDto) {
    return this.auth.signInWithGoogle(dto);
  }

  /** Rotate a refresh token: the old one is invalidated, a new pair is returned. */
  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  refresh(@Body() dto: RefreshTokenDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  /** Revoke the session tied to this refresh token. */
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  async logout(@Body() dto: RefreshTokenDto): Promise<void> {
    await this.auth.logout(dto.refreshToken);
  }

  /**
   * Emails a password reset link, if the address has an account. Always 204,
   * so it doesn't reveal who has an account; 501 if this server can't email.
   */
  @Public()
  @Throttle(CREDENTIAL_LIMIT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('password/forgot')
  async forgotPassword(@Body() dto: ForgotPasswordDto): Promise<void> {
    await this.auth.requestPasswordReset(dto.email);
  }

  /** Sends the signed-in user a new email verification link. */
  @ApiBearerAuth()
  @Throttle(CREDENTIAL_LIMIT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('verify-email/resend')
  async resendVerification(@CurrentUser() user: AuthUser): Promise<void> {
    await this.auth.resendVerification(user.id);
  }

  /** The currently authenticated user's profile. */
  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }

  /** Change the signed-in user's name. */
  @ApiBearerAuth()
  @Patch('me')
  updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.auth.updateProfile(user.id, dto);
  }

  /**
   * Change the password, confirmed with the current one. Every other device is
   * signed out; the answer is a fresh token pair for this one. Accounts
   * without a password get one through `password/forgot` instead.
   */
  @ApiBearerAuth()
  @Throttle(CREDENTIAL_LIMIT)
  @HttpCode(HttpStatus.OK)
  @Post('password')
  changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto) {
    return this.auth.changePassword(user.id, dto);
  }

  /**
   * Stop signing in with Google, confirmed with the password. Only for
   * accounts that have a password. Answers with the updated profile.
   */
  @ApiBearerAuth()
  @Throttle(CREDENTIAL_LIMIT)
  @HttpCode(HttpStatus.OK)
  @Delete('google')
  disconnectGoogle(@CurrentUser() user: AuthUser, @Body() dto: ConfirmPasswordDto) {
    return this.auth.disconnectGoogle(user.id, dto);
  }

  /**
   * Permanently delete the account, all of its tasks and every session. Needs
   * the password, or a fresh Google ID token for an account without one.
   */
  @ApiBearerAuth()
  @Throttle(CREDENTIAL_LIMIT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('me')
  async deleteMe(@CurrentUser() user: AuthUser, @Body() dto: DeleteAccountDto): Promise<void> {
    await this.auth.deleteAccount(user.id, dto);
  }
}
