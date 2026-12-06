import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** What the signed-in user may change about their profile. */
export class UpdateProfileDto {
  /** Display name shown in the app greeting; same rule as at sign-up. */
  @Transform(trim)
  @IsString()
  @Length(2, 50, { message: 'Name must be between 2 and 50 characters' })
  name: string;
}
