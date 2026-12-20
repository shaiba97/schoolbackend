import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  DOCUMENT_AUDIENCES,
  DOCUMENT_TYPES,
  HEX_COLOR,
  MAX_DOCUMENT_MM,
  MIN_DOCUMENT_MM,
  type DocumentAudience,
  type DocumentType,
} from '../document-template.util';

export class UpsertDocumentTemplateDto {
  @ApiProperty({ enum: DOCUMENT_TYPES })
  @IsIn(DOCUMENT_TYPES)
  type: DocumentType;

  @ApiProperty({ enum: DOCUMENT_AUDIENCES })
  @IsIn(DOCUMENT_AUDIENCES)
  audience: DocumentAudience;

  @ApiPropertyOptional({
    description: 'Tenant level key; required for STUDENT, rejected for TEACHER',
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  levelId?: string | null;

  @ApiPropertyOptional({
    description: 'Bonafide purpose; required for BONAFIDE only',
  })
  @IsOptional()
  @IsUUID()
  purposeId?: string | null;

  @ApiProperty({ description: 'Text colour as HEX, e.g. #1A1C1C' })
  @Matches(HEX_COLOR, {
    message: 'textColor must be a HEX colour like #1A1C1C',
  })
  textColor: string;

  @ApiProperty({ description: 'Background colour as HEX, e.g. #FFFFFF' })
  @Matches(HEX_COLOR, {
    message: 'backgroundColor must be a HEX colour like #FFFFFF',
  })
  backgroundColor: string;

  @ApiProperty()
  @IsString()
  @MaxLength(4000)
  bodyEn: string;

  @ApiProperty()
  @IsString()
  @MaxLength(4000)
  bodyAr: string;

  @ApiProperty()
  @IsBoolean()
  reservePhoto: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  useDefaultSize?: boolean;

  @ApiPropertyOptional({ minimum: MIN_DOCUMENT_MM, maximum: MAX_DOCUMENT_MM })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(MIN_DOCUMENT_MM)
  @Max(MAX_DOCUMENT_MM)
  widthMm?: number | null;

  @ApiPropertyOptional({ minimum: MIN_DOCUMENT_MM, maximum: MAX_DOCUMENT_MM })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(MIN_DOCUMENT_MM)
  @Max(MAX_DOCUMENT_MM)
  heightMm?: number | null;
}

export class UpsertBonafidePurposeDto {
  @ApiProperty()
  @IsString()
  @Matches(/\S/, { message: 'nameEn must not be blank' })
  @MaxLength(120)
  nameEn: string;

  @ApiProperty()
  @IsString()
  @Matches(/\S/, { message: 'nameAr must not be blank' })
  @MaxLength(120)
  nameAr: string;

  @ApiProperty({ enum: DOCUMENT_AUDIENCES })
  @IsIn(DOCUMENT_AUDIENCES)
  audience: DocumentAudience;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class PatchBonafidePurposeDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/\S/, { message: 'nameEn must not be blank' })
  @MaxLength(120)
  nameEn?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/\S/, { message: 'nameAr must not be blank' })
  @MaxLength(120)
  nameAr?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class LookupPersonDto {
  @ApiProperty({ enum: DOCUMENT_AUDIENCES })
  @IsIn(DOCUMENT_AUDIENCES)
  audience: DocumentAudience;

  @ApiProperty({
    description: 'Exact student role number or teacher employee number',
  })
  @IsString()
  @Matches(/\S/, { message: 'idNumber must not be blank' })
  @MaxLength(100)
  idNumber: string;
}

export class RenderDocumentDto extends LookupPersonDto {
  @ApiProperty({ enum: DOCUMENT_TYPES })
  @IsIn(DOCUMENT_TYPES)
  type: DocumentType;

  @ApiPropertyOptional({ description: 'Required when type is BONAFIDE' })
  @IsOptional()
  @IsUUID()
  purposeId?: string;

  @ApiPropertyOptional({ enum: ['cmyk', 'rgb'], default: 'cmyk' })
  @IsOptional()
  @IsIn(['cmyk', 'rgb'])
  mode?: 'cmyk' | 'rgb';
}
