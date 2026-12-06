import { IsNotEmpty, IsString } from 'class-validator';

/** The current password, confirming a change to how the account signs in. */
export class ConfirmPasswordDto {
  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  password: string;
}
