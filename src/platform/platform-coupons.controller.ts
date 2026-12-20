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
import { CreateCouponDto, UpdateCouponDto } from './dto/coupons.dto';

@ApiTags('Platform Coupons')
@ApiBearerAuth()
@UseGuards(PlatformAdminGuard)
@Controller('platform/coupons')
export class PlatformCouponsController {
  constructor(private platformOpsService: PlatformOpsService) {}

  @Get()
  list() {
    return this.platformOpsService.listCoupons();
  }

  @Post()
  @UseGuards(PlatformRoleGuard)
  @PlatformRoles('SUPER_ADMIN')
  create(@Body() dto: CreateCouponDto, @Req() request: Request) {
    return this.platformOpsService.createCoupon(dto, platformActor(request));
  }

  @Patch(':id')
  @UseGuards(PlatformRoleGuard)
  @PlatformRoles('SUPER_ADMIN')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCouponDto,
    @Req() request: Request,
  ) {
    return this.platformOpsService.updateCoupon(
      id,
      dto,
      platformActor(request),
    );
  }

  @Delete(':id')
  @UseGuards(PlatformRoleGuard)
  @PlatformRoles('SUPER_ADMIN')
  remove(@Param('id', ParseUUIDPipe) id: string, @Req() request: Request) {
    return this.platformOpsService.deleteCoupon(id, platformActor(request));
  }
}
