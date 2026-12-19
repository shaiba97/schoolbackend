import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { MARKETS } from '../platform-markets';

const MARKET_CODES = MARKETS.map((market) => market.iso);

/**
 * The school a super admin provisions.
 *
 * There is no slug in this contract: the platform derives one from the
 * school name, because a slug is a URL detail, not something an operator
 * should have to invent. The market decides the currency and the timezone,
 * so a school can never end up billing in a currency that does not match
 * the country it is in.
 */
export class ProvisionTenantDto {
  @ApiProperty({ example: 'Springfield Academy' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({
    description: 'The school name in Arabic, for schools that trade in both',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  nameAr?: string;

  @ApiProperty({ enum: MARKET_CODES })
  @IsEnum(MARKET_CODES)
  countryCode!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @ApiProperty({ description: 'Full name of the first school administrator' })
  @IsString()
  @MinLength(3)
  adminName!: string;

  @ApiPropertyOptional({
    description:
      'Administrator email. Optional when adminPhone is provided; the account signs in with either.',
  })
  @IsOptional()
  @IsEmail()
  adminEmail?: string;

  @ApiPropertyOptional({ description: 'Administrator phone number' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  adminPhone?: string;

  @ApiProperty()
  @IsString()
  @MinLength(8)
  adminPassword!: string;

  @ApiPropertyOptional({
    description: 'Plan code to issue the first license for',
  })
  @IsOptional()
  @IsString()
  planCode?: string;

  @ApiPropertyOptional({
    description:
      'How many years the first term runs for. A year is the shortest subscription.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  years?: number;

  @ApiPropertyOptional({
    description:
      'Students the licence covers. It is recorded against the licence for the school’s size.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  studentCount?: number;

  @ApiPropertyOptional({
    description: 'Partner coupon code to apply at provisioning',
  })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  couponCode?: string;
}
