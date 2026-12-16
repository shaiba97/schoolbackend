import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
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
    message: 'Code may only contain uppercase letters, digits, hyphens, underscores',
  })
  code!: string;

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
  @MinLength(2)
  @MaxLength(120)
  scopeLabel?: string;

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
