import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class GenerateSeatingDto {
  @ApiPropertyOptional({
    description:
      'Grid rows (defaults to the room setting or derived from capacity)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60)
  rows?: number;

  @ApiPropertyOptional({
    description:
      'Grid columns (defaults to the room setting or derived from capacity)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60)
  columns?: number;

  @ApiPropertyOptional({
    description: 'Deterministic seed; omit for a fresh random layout',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  seed?: number;
}
