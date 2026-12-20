import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiSecurity, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { DocumentsService } from './documents.service';
import {
  LookupPersonDto,
  PatchBonafidePurposeDto,
  RenderDocumentDto,
  UpsertBonafidePurposeDto,
  UpsertDocumentTemplateDto,
} from './dto/document.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../common/tenant/tenant.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentTenant } from '../common/tenant/current-tenant.decorator';

@ApiTags('Documents')
@ApiBearerAuth()
@ApiSecurity('X-Tenant-Id')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
@Roles('ADMIN', 'ACADEMIC_ADMIN')
@Controller('documents')
export class DocumentsController {
  constructor(private service: DocumentsService) {}

  @Get('meta')
  meta(@CurrentTenant('tenantId') tenantId: string) {
    return this.service.meta(tenantId);
  }

  @Get('templates')
  @ApiQuery({ name: 'type', required: false })
  @ApiQuery({ name: 'audience', required: false })
  @ApiQuery({ name: 'levelId', required: false })
  @ApiQuery({ name: 'purposeId', required: false })
  listTemplates(
    @CurrentTenant('tenantId') tenantId: string,
    @Query('type') type?: string,
    @Query('audience') audience?: string,
    @Query('levelId') levelId?: string,
    @Query('purposeId') purposeId?: string,
  ) {
    return this.service.listTemplates(tenantId, {
      type,
      audience,
      levelId,
      purposeId,
    });
  }

  @Put('templates')
  upsertTemplate(
    @CurrentTenant('tenantId') tenantId: string,
    @Body() dto: UpsertDocumentTemplateDto,
  ) {
    return this.service.upsertTemplate(tenantId, dto);
  }

  @Get('bonafide-purposes')
  @ApiQuery({ name: 'audience', required: false })
  listPurposes(
    @CurrentTenant('tenantId') tenantId: string,
    @Query('audience') audience?: string,
  ) {
    return this.service.listPurposes(tenantId, audience);
  }

  @Post('bonafide-purposes')
  createPurpose(
    @CurrentTenant('tenantId') tenantId: string,
    @Body() dto: UpsertBonafidePurposeDto,
  ) {
    return this.service.createPurpose(tenantId, dto);
  }

  @Patch('bonafide-purposes/:id')
  updatePurpose(
    @CurrentTenant('tenantId') tenantId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: PatchBonafidePurposeDto,
  ) {
    return this.service.updatePurpose(tenantId, id, dto);
  }

  @Delete('bonafide-purposes/:id')
  deletePurpose(
    @CurrentTenant('tenantId') tenantId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    return this.service.deletePurpose(tenantId, id);
  }

  @Get('lookup')
  lookup(
    @CurrentTenant('tenantId') tenantId: string,
    @Query() dto: LookupPersonDto,
  ) {
    return this.service.lookupPerson(tenantId, dto);
  }

  @Get('render')
  render(
    @CurrentTenant('tenantId') tenantId: string,
    @Query() dto: RenderDocumentDto,
  ) {
    return this.service.render(tenantId, dto);
  }

  @Get('pdf')
  async pdf(
    @CurrentTenant('tenantId') tenantId: string,
    @Query() dto: RenderDocumentDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.service.renderPdf(tenantId, dto);
    response.status(200);
    response.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${result.filename}"`,
      'Content-Length': result.buffer.length,
      'X-Document-Color': result.colorMode,
      'X-Document-Arabic': result.arabicFont ? '1' : '0',
      'Access-Control-Expose-Headers': 'X-Document-Color, X-Document-Arabic',
    });
    return new StreamableFile(result.buffer);
  }
}
