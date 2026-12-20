import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { PlatformAdminGuard } from './platform-admin.guard';
import { PlatformRoleGuard, PlatformRoles } from './platform-role.guard';
import { platformActor } from './platform-actor';
import { PlatformOpsService } from './platform-ops.service';
import { CreatePartnerDto, UpdatePartnerDto } from './dto/partners.dto';

@ApiTags('Platform Partners')
@ApiBearerAuth()
@UseGuards(PlatformAdminGuard)
@Controller('platform/partners')
export class PlatformPartnersController {
  constructor(private platformOpsService: PlatformOpsService) {}

  @Get()
  list() {
    return this.platformOpsService.listPartners();
  }

  @Post()
  @UseGuards(PlatformRoleGuard)
  @PlatformRoles('SUPER_ADMIN')
  create(@Body() dto: CreatePartnerDto, @Req() request: Request) {
    return this.platformOpsService.createPartner(dto, platformActor(request));
  }

  @Patch(':id')
  @UseGuards(PlatformRoleGuard)
  @PlatformRoles('SUPER_ADMIN')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePartnerDto,
    @Req() request: Request,
  ) {
    return this.platformOpsService.updatePartner(
      id,
      dto,
      platformActor(request),
    );
  }

  @Delete(':id')
  @UseGuards(PlatformRoleGuard)
  @PlatformRoles('SUPER_ADMIN')
  remove(@Param('id', ParseUUIDPipe) id: string, @Req() request: Request) {
    return this.platformOpsService.deletePartner(id, platformActor(request));
  }
}
