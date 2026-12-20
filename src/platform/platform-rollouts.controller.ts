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
import { CreateRolloutDto, UpdateRolloutDto } from './dto/rollouts.dto';

@ApiTags('Platform Rollouts')
@ApiBearerAuth()
@UseGuards(PlatformAdminGuard)
@Controller('platform/rollouts')
export class PlatformRolloutsController {
  constructor(private platformOpsService: PlatformOpsService) {}

  @Get()
  list() {
    return this.platformOpsService.listRollouts();
  }

  @Post()
  @UseGuards(PlatformRoleGuard)
  @PlatformRoles('SUPER_ADMIN')
  create(@Body() dto: CreateRolloutDto, @Req() request: Request) {
    return this.platformOpsService.createRollout(dto, platformActor(request));
  }

  @Patch(':id')
  @UseGuards(PlatformRoleGuard)
  @PlatformRoles('SUPER_ADMIN')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRolloutDto,
    @Req() request: Request,
  ) {
    return this.platformOpsService.updateRollout(
      id,
      dto,
      platformActor(request),
    );
  }

  @Delete(':id')
  @UseGuards(PlatformRoleGuard)
  @PlatformRoles('SUPER_ADMIN')
  remove(@Param('id', ParseUUIDPipe) id: string, @Req() request: Request) {
    return this.platformOpsService.deleteRollout(id, platformActor(request));
  }
}
