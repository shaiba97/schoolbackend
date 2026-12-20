import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsEmail,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateCouponDto {
  @ApiProperty({ example: 'LAUNCH20' })
  @IsString()
  @Matches(/^[A-Z0-9][A-Z0-9_-]{1,59}$/, {
    message:
      'Code may only contain uppercase letters, digits, hyphens, underscores',
  })
  code!: string;

  // Partner/person details captured in the same form. When a partner name is
  // supplied a PlatformPartner row is created (or reused) and linked to the
  // coupon so the coupon carries both the tenant discount and the partner's
  // selling commission.
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  partnerName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  partnerRegion?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  partnerContactEmail?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  partnerContactPhone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  partnerPayoutReference?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  partnerNotes?: string;

  @ApiProperty({ enum: ['PERCENT', 'FIXED'] })
  @IsEnum(['PERCENT', 'FIXED'])
  kind!: 'PERCENT' | 'FIXED';

  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  value!: number;

  @ApiProperty({ enum: ['all', 'plan', 'region'] })
  @IsString()
  @IsEnum(['all', 'plan', 'region'])
  scope!: 'all' | 'plan' | 'region';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  scopeLabel?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  planId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  partnerId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  partnerCommissionPercent?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  region?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxRedemptions?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  expiresAt?: Date;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateCouponDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/^[A-Z0-9][A-Z0-9_-]{1,59}$/, {
    message:
      'Code may only contain uppercase letters, digits, hyphens, underscores',
  })
  code?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  scopeLabel?: string;

  // Partner/person details. When supplied they update the linked partner (or
  // create one when the coupon has no partner yet).
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  partnerName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  partnerRegion?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  partnerContactEmail?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  partnerContactPhone?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  partnerPayoutReference?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  partnerNotes?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  value?: number;

  @ApiPropertyOptional({ enum: ['all', 'plan', 'region'] })
  @IsOptional()
  @IsString()
  @IsEnum(['all', 'plan', 'region'])
  scope?: 'all' | 'plan' | 'region';

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  planId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  partnerId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  partnerCommissionPercent?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  region?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxRedemptions?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  expiresAt?: Date | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
