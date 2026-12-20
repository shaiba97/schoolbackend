import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateHallDto {
  @ApiProperty({ description: 'Hall name (unique per tenant)', maxLength: 150 })
  @IsString()
  @Matches(/\S/, { message: 'name must not be blank' })
  @MaxLength(150)
  name: string;

  @ApiProperty({ description: 'Seat capacity' })
  @IsInt()
  @Min(1)
  capacity: number;

  @ApiPropertyOptional({
    description: 'Hall kind',
    enum: ['PHYSICAL', 'VIRTUAL'],
  })
  @IsOptional()
  @IsIn(['PHYSICAL', 'VIRTUAL'])
  type?: 'PHYSICAL' | 'VIRTUAL';

  @ApiPropertyOptional({ description: 'Classroom this exam room belongs to' })
  @IsOptional()
  @IsUUID()
  classroomId?: string;

  @ApiPropertyOptional({
    description: 'Seats used per exam (<= classroom capacity)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  seatsPerExam?: number;

  @ApiPropertyOptional({ description: 'Seating grid rows' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  rows?: number;

  @ApiPropertyOptional({ description: 'Seating grid columns' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  columns?: number;
}

export class UpdateHallDto {
  @ApiPropertyOptional({
    description: 'Hall name (unique per tenant)',
    maxLength: 150,
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/, { message: 'name must not be blank' })
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional({ description: 'Seat capacity' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  capacity?: number;

  @ApiPropertyOptional({
    description: 'Hall kind',
    enum: ['PHYSICAL', 'VIRTUAL'],
  })
  @IsOptional()
  @IsIn(['PHYSICAL', 'VIRTUAL'])
  type?: 'PHYSICAL' | 'VIRTUAL';

  @ApiPropertyOptional({ description: 'Classroom this exam room belongs to' })
  @IsOptional()
  @IsUUID()
  classroomId?: string | null;

  @ApiPropertyOptional({
    description: 'Seats used per exam (<= classroom capacity)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  seatsPerExam?: number | null;

  @ApiPropertyOptional({ description: 'Seating grid rows' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  rows?: number | null;

  @ApiPropertyOptional({ description: 'Seating grid columns' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  columns?: number | null;
}
