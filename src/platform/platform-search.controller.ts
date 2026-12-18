import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PlatformAdminGuard } from './platform-admin.guard';
import { PlatformSearchService } from './platform-search.service';

@ApiTags('Platform Search')
@ApiBearerAuth()
@UseGuards(PlatformAdminGuard)
@Controller('platform/search')
export class PlatformSearchController {
  constructor(private searchService: PlatformSearchService) {}

  @Get()
  search(@Query('q') q: string, @Query('limit') limit?: string) {
    return this.searchService.search(q ?? '', limit ? Number(limit) : 8);
  }
}
