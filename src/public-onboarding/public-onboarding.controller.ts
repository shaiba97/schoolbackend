import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from '../auth/public.decorator';
import { OnboardSchoolDto } from './dto/onboard-school.dto';
import { PublicOnboardingService } from './public-onboarding.service';

/**
 * Unauthenticated self-serve onboarding surface used by the landing page's
 * subscribe wizard. Both routes are opted out of the default-deny JWT guard;
 * the global throttler and an explicit 5/minute cap on provisioning keep it
 * from being abused.
 */
@ApiTags('Public Onboarding')
@Controller('public/onboarding')
export class PublicOnboardingController {
  constructor(private readonly onboarding: PublicOnboardingService) {}

  @Public()
  @Get('slug-availability')
  @ApiOperation({ summary: 'Check whether a school address is available' })
  checkSlug(@Query('slug') slug?: string) {
    return this.onboarding.checkSlugAvailability(
      typeof slug === 'string' ? slug : '',
    );
  }

  @Public()
  @Post()
  @HttpCode(201)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({
    summary: 'Provision a school from the self-serve subscription wizard',
  })
  onboard(
    @Req() request: Request & { ip?: string },
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() input: OnboardSchoolDto,
  ) {
    const key = typeof idempotencyKey === 'string' ? idempotencyKey.trim() : '';
    if (key.length < 8 || key.length > 120) {
      throw new BadRequestException({
        message: 'Idempotency-Key header is required',
        fieldErrors: {},
      });
    }
    return this.onboarding.onboard(input, {
      idempotencyKey: key,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
    });
  }
}
