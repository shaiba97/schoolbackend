import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateRolloutDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    enum: ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'PAUSED'],
  })
  @IsOptional()
  @IsEnum(['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'PAUSED'])
  status?: 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'PAUSED';

  @ApiPropertyOptional({ enum: ['all', 'region', 'plan'] })
  @IsOptional()
  @IsString()
  @IsEnum(['all', 'region', 'plan'])
  targetAudience?: 'all' | 'region' | 'plan';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  region?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  planId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startsAt?: Date;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  endsAt?: Date;
}

export class UpdateRolloutDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({
    enum: ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'PAUSED'],
  })
  @IsOptional()
  @IsEnum(['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'PAUSED'])
  status?: 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'PAUSED';

  @ApiPropertyOptional({ enum: ['all', 'region', 'plan'] })
  @IsOptional()
  @IsString()
  @IsEnum(['all', 'region', 'plan'])
  targetAudience?: 'all' | 'region' | 'plan';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  region?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  planId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startsAt?: Date | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  endsAt?: Date | null;
}
