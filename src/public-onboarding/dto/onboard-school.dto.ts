import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  SLUG_PATTERN,
  normalizeSlug,
} from '../../common/onboarding/onboarding-rules';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const trimLower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

const trimUpper = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

const trimToUndefined = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

const trimLowerToUndefined = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim().toLowerCase();
  return trimmed === '' ? undefined : trimmed;
};

const upperArray = ({ value }: { value: unknown }) =>
  Array.isArray(value)
    ? value.map((item) =>
        typeof item === 'string' ? item.trim().toUpperCase() : item,
      )
    : value;

export const SCHOOL_TYPE_VALUES = [
  'PUBLIC',
  'PRIVATE',
  'INTERNATIONAL',
] as const;

export class OnboardingTrackDto {
  @ApiProperty({ example: 'Scientific' })
  @IsString()
  @Transform(trimString)
  @Length(2, 80)
  nameEn!: string;

  @ApiProperty({ example: 'العلمي' })
  @IsString()
  @Transform(trimString)
  @Length(2, 80)
  nameAr!: string;
}

/**
 * The self-serve subscription payload. It covers three wizard steps in one
 * contract so a school is provisioned atomically:
 *   1. school identity (name, slug, type, contact, location)
 *   2. academic configuration (levels, secondary types, grades, tracks)
 *   3. the first administrator account (plus password confirmation)
 */
export class OnboardSchoolDto {
  @ApiProperty({ example: 'Al Noor Academy' })
  @IsString()
  @Transform(trimString)
  @Length(2, 200)
  name!: string;

  @ApiPropertyOptional({ example: 'أكاديمية النور' })
  @IsOptional()
  @IsString()
  @Transform(trimToUndefined)
  @MaxLength(200)
  nameAr?: string;

  @ApiProperty({ description: 'Lowercase address chosen for the school' })
  @IsString()
  @Transform(({ value }) =>
    typeof value === 'string' ? normalizeSlug(value) : value,
  )
  @Length(3, 60)
  @Matches(SLUG_PATTERN, {
    message: 'slug must use lowercase letters, numbers and single hyphens',
  })
  slug!: string;

  @ApiProperty({ enum: SCHOOL_TYPE_VALUES })
  @IsIn(SCHOOL_TYPE_VALUES)
  @Transform(trimUpper)
  schoolType!: string;

  @ApiProperty({ example: 'SA' })
  @IsString()
  @Transform(trimUpper)
  @Matches(/^[A-Z]{2}$/, {
    message: 'countryCode must be a two-letter country code',
  })
  countryCode!: string;

  @ApiProperty({ description: 'School contact email' })
  @IsEmail()
  @Transform(trimLower)
  @MaxLength(320)
  email!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Transform(trimToUndefined)
  @Matches(/^\+?[0-9][0-9\s-]{5,29}$/, {
    message: 'phone must be digits, optionally starting with +',
  })
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Transform(trimToUndefined)
  @MaxLength(200)
  addressLine?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Transform(trimToUndefined)
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Transform(trimToUndefined)
  @MaxLength(60)
  registrationNo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Transform(trimToUndefined)
  @MaxLength(500)
  logoUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Transform(trimToUndefined)
  @MaxLength(500)
  websiteUrl?: string;

  @ApiProperty({
    isArray: true,
    example: ['PRIMARY', 'SECONDARY'],
    description: 'Selected education levels',
  })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Transform(upperArray)
  levels!: string[];

  @ApiPropertyOptional({
    isArray: true,
    example: ['ACADEMIC', 'TECHNICAL'],
    description: 'Required when SECONDARY is selected',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Transform(upperArray)
  secondaryTypes?: string[];

  @ApiPropertyOptional({
    description: 'Number of grades per graded level, e.g. { "PRIMARY": 6 }',
  })
  @IsOptional()
  @IsObject()
  gradeCounts?: Record<string, number>;

  @ApiPropertyOptional({
    description: 'First secondary grade split into tracks',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  trackStartGrade?: number;

  @ApiPropertyOptional({ type: [OnboardingTrackDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => OnboardingTrackDto)
  tracks?: OnboardingTrackDto[];

  @ApiProperty({ description: 'Full name of the first school administrator' })
  @IsString()
  @Transform(trimString)
  @Length(2, 150)
  adminName!: string;

  @ApiPropertyOptional({
    description:
      'Administrator email. Optional when adminPhone is provided; the account signs in with either.',
  })
  @IsOptional()
  @IsEmail()
  @Transform(trimLower)
  @MaxLength(320)
  adminEmail?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Transform(trimToUndefined)
  @Matches(/^\+?[0-9][0-9\s-]{5,29}$/, {
    message: 'adminPhone must be digits, optionally starting with +',
  })
  adminPhone?: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @Length(8, 100)
  adminPassword!: string;

  @ApiProperty({ description: 'Must match adminPassword' })
  @IsString()
  @Length(1, 100)
  confirmPassword!: string;
}
