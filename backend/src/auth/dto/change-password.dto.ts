import { IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MESSAGES,
  PASSWORD_MIN_LENGTH,
  PASSWORD_PATTERN,
} from '../password-rules';

/** A new password, confirmed with the current one. */
export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty({ message: 'Enter your current password' })
  currentPassword: string;

  /** 8+ characters with at least one letter and one number, as at sign-up. */
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH, { message: PASSWORD_MESSAGES.min })
  @MaxLength(PASSWORD_MAX_LENGTH, { message: PASSWORD_MESSAGES.max })
  @Matches(PASSWORD_PATTERN, { message: PASSWORD_MESSAGES.pattern })
  newPassword: string;
}
