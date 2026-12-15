import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { PublicOnboardingController } from './public-onboarding.controller';
import { PublicOnboardingService } from './public-onboarding.service';

@Module({
  imports: [PrismaModule],
  controllers: [PublicOnboardingController],
  providers: [PublicOnboardingService],
})
export class PublicOnboardingModule {}
