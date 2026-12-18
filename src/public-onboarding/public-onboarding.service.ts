import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma, SchoolType } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash } from 'node:crypto';
import {
  isReservedSlug,
  isValidSlugFormat,
  nextStaffNumber,
  normalizeSlug,
} from '../common/onboarding/onboarding-rules';
import {
  ADMIN_ROLE_SLUG,
  ALL_MODULES,
  DEFAULT_FEATURE_FLAGS,
  TRIAL_DURATION_DAYS,
} from '../common/onboarding/tenant-defaults';
import { marketDefaults } from '../platform/platform-markets';
import { PrismaService } from '../prisma/prisma.service';
import type { OnboardSchoolDto } from './dto/onboard-school.dto';
import { buildGrades, type GeneratedGrade } from './onboarding-academic';
import {
  normalizeOnboardingPayload,
  validateOnboardingPayload,
  type OnboardingFieldErrors,
  type OnboardingPayload,
  type OnboardingTrackInput,
} from './onboarding-validation';

export type OnboardingResult = {
  ok: true;
  tenantId: string;
  tenantSlug: string;
  adminEmail: string | null;
  adminPhone: string | null;
};

export type OnboardRequestContext = {
  idempotencyKey: string;
  ipAddress?: string;
  userAgent?: string;
};

type ExistingOnboardingRequest = {
  requestHash: string;
  status: string;
  responseJson: unknown;
};

type PreparedProvisioning = {
  context: OnboardRequestContext;
  requestHash: string;
  passwordHash: string;
  planId: string | null;
  planCode: string | null;
  currency: string;
  timezone: string;
  firstName: string;
  lastName: string | null;
  grades: GeneratedGrade[];
  tracks: OnboardingTrackInput[];
  trackStartGrade: number | null;
};

function isUniqueViolation(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === 'object' &&
      (error as { code?: unknown }).code === 'P2002',
  );
}

function uniqueTarget(error: unknown): string {
  const target = (error as { meta?: { target?: unknown } } | null)?.meta
    ?.target;
  if (Array.isArray(target)) return target.join(',');
  return typeof target === 'string' ? target : '';
}

/**
 * Self-serve school onboarding.
 *
 * One request provisions everything a new school needs in a single database
 * transaction: the tenant (in TRIAL), its first administrator, the ADMIN role
 * membership, every portal and feature flag, the academic shape it picked in
 * the wizard, a 14-day trial licence on the cheapest active plan, and an
 * audit entry. An idempotency ledger makes retries return the first result
 * instead of creating a second school.
 */
@Injectable()
export class PublicOnboardingService {
  constructor(private readonly prisma: PrismaService) {}

  async checkSlugAvailability(
    rawSlug: string,
  ): Promise<{ slug: string; available: boolean }> {
    const slug = normalizeSlug(rawSlug ?? '');
    if (!isValidSlugFormat(slug) || isReservedSlug(slug)) {
      return { slug, available: false };
    }
    const existing = await this.prisma.tenant.findUnique({
      where: { slug },
      select: { id: true },
    });
    return { slug, available: !existing };
  }

  async onboard(
    input: OnboardSchoolDto,
    context: OnboardRequestContext,
  ): Promise<OnboardingResult> {
    const payload = normalizeOnboardingPayload(input);
    const fieldErrors = validateOnboardingPayload(payload);
    if (Object.keys(fieldErrors).length > 0) {
      throw new BadRequestException({
        message: 'Please check the highlighted fields',
        fieldErrors,
      });
    }

    const requestHash = this.hashRequest(payload);

    const existing = await this.prisma.onboardingRequest.findUnique({
      where: { idempotencyKey: context.idempotencyKey },
    });
    if (existing) return this.resolveExisting(existing, requestHash);

    const plan = await this.prisma.platformPlan.findFirst({
      where: { isActive: true },
      orderBy: [{ price: 'asc' }, { sortOrder: 'asc' }],
      select: { id: true, code: true },
    });

    // Hash before opening the transaction so bcrypt never holds a pooled
    // connection while it works.
    const passwordHash = await bcrypt.hash(payload.adminPassword, 10);

    const [firstName, ...rest] = payload.adminName.split(/\s+/);
    const lastName = rest.join(' ') || null;
    const { currency, timezone } = marketDefaults(payload.countryCode);
    const grades = buildGrades(payload.levels, payload.gradeCounts ?? {});
    const hasSecondary = payload.levels.includes('SECONDARY');
    const secondaryCount = payload.gradeCounts?.SECONDARY;
    const trackStartGrade = hasSecondary
      ? (payload.trackStartGrade ??
        (typeof secondaryCount === 'number' && secondaryCount > 0 ? 1 : null))
      : null;
    const tracks: OnboardingTrackInput[] = hasSecondary
      ? (payload.tracks ?? [])
      : [];

    const preparedBase = {
      context,
      requestHash,
      passwordHash,
      planId: plan?.id ?? null,
      planCode: plan?.code ?? null,
      currency,
      timezone,
      firstName: firstName || 'Administrator',
      lastName,
      grades,
      tracks,
      trackStartGrade,
    };

    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        return await this.prisma.$transaction((tx) =>
          this.provisionInTransaction(tx, payload, preparedBase),
        );
      } catch (error) {
        if (isUniqueViolation(error)) {
          const target = uniqueTarget(error);
          if (target.includes('onboarding') || target.includes('idempotency')) {
            const raced = await this.prisma.onboardingRequest.findUnique({
              where: { idempotencyKey: context.idempotencyKey },
            });
            if (raced) return this.resolveExisting(raced, requestHash);
          }
          if (target.includes('staff')) {
            if (attempt < maxAttempts) continue;
            throw new ConflictException({
              message: 'Could not allocate a staff number. Please retry.',
              fieldErrors: {},
            });
          }
          if (target.includes('slug')) {
            throw new ConflictException({
              message: 'That school address is no longer available',
              fieldErrors: {
                slug: 'That school address is already taken',
              } as OnboardingFieldErrors,
            });
          }
          if (target.includes('email')) {
            throw new ConflictException({
              message: 'That email is already registered',
              fieldErrors: {
                adminEmail: 'This email is already registered',
              } as OnboardingFieldErrors,
            });
          }
        }
        throw error;
      }
    }

    throw new ConflictException({
      message: 'Could not complete onboarding. Please retry.',
      fieldErrors: {},
    });
  }

  private async provisionInTransaction(
    tx: Prisma.TransactionClient,
    payload: OnboardingPayload,
    prepared: PreparedProvisioning,
  ): Promise<OnboardingResult> {
    const existingRequest = await tx.onboardingRequest.findUnique({
      where: { idempotencyKey: prepared.context.idempotencyKey },
    });
    if (existingRequest) {
      return this.resolveExisting(existingRequest, prepared.requestHash);
    }

    const existingUser = await tx.user.findUnique({
      where: { email: payload.adminEmail },
      select: { id: true },
    });
    if (existingUser) {
      throw new ConflictException({
        message: 'That email is already registered',
        fieldErrors: {
          adminEmail: 'This email is already registered',
        } as OnboardingFieldErrors,
      });
    }

    const existingTenant = await tx.tenant.findUnique({
      where: { slug: payload.slug },
      select: { id: true },
    });
    if (existingTenant) {
      throw new ConflictException({
        message: 'That school address is already taken',
        fieldErrors: {
          slug: 'That school address is already taken',
        } as OnboardingFieldErrors,
      });
    }

    const request = await tx.onboardingRequest.create({
      data: {
        idempotencyKey: prepared.context.idempotencyKey,
        requestHash: prepared.requestHash,
        status: 'PENDING',
      },
    });

    const now = new Date();
    const trialEndsAt = new Date(
      now.getTime() + TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000,
    );

    const tenant = await tx.tenant.create({
      data: {
        name: payload.name,
        nameAr: payload.nameAr || null,
        slug: payload.slug,
        schoolType: payload.schoolType as SchoolType,
        email: payload.email,
        phone: payload.phone || null,
        addressLine: payload.addressLine || null,
        city: payload.city || null,
        registrationNo: payload.registrationNo || null,
        logoUrl: payload.logoUrl || null,
        websiteUrl: payload.websiteUrl || null,
        countryCode: payload.countryCode,
        currencyCode: prepared.currency,
        timezone: prepared.timezone,
        status: 'TRIAL',
      },
    });

    const user = await tx.user.create({
      data: {
        email: payload.adminEmail || null,
        firstName: prepared.firstName,
        lastName: prepared.lastName,
        phone: payload.adminPhone || null,
        staffNumber: await nextStaffNumber(tx),
        passwordHash: prepared.passwordHash,
      },
    });

    const membership = await tx.tenantMembership.create({
      data: { tenantId: tenant.id, userId: user.id, status: 'ACTIVE' },
    });

    const role =
      (await tx.role.findFirst({
        where: { tenantId: tenant.id, slug: ADMIN_ROLE_SLUG },
      })) ??
      (await tx.role.create({
        data: {
          tenantId: tenant.id,
          name: 'Admin',
          slug: ADMIN_ROLE_SLUG,
          scope: 'TENANT',
          isSystemRole: true,
        },
      }));

    await tx.membershipRole.create({
      data: { membershipId: membership.id, roleId: role.id },
    });

    await tx.tenantModule.createMany({
      data: ALL_MODULES.map((module) => ({
        tenantId: tenant.id,
        module,
        enabled: true,
      })),
    });

    await tx.tenantFeatureFlag.createMany({
      data: Object.entries(DEFAULT_FEATURE_FLAGS).map(([key, enabled]) => ({
        tenantId: tenant.id,
        key,
        enabled,
      })),
    });

    await tx.tenantAcademicProfile.create({
      data: {
        tenantId: tenant.id,
        levels: payload.levels,
        secondaryTypes: payload.secondaryTypes ?? [],
        gradeCounts: (payload.gradeCounts ?? {}) as Prisma.InputJsonValue,
        trackStartGrade: prepared.trackStartGrade,
      },
    });

    if (prepared.grades.length > 0) {
      await tx.tenantGrade.createMany({
        data: prepared.grades.map((grade) => ({
          ...grade,
          tenantId: tenant.id,
        })),
      });
    }

    if (prepared.tracks.length > 0) {
      await tx.tenantTrack.createMany({
        data: prepared.tracks.map((track) => ({
          ...track,
          tenantId: tenant.id,
        })),
      });
    }

    // Trial licence: cheapest active plan, 14 days, zero price. Paid plan
    // selection and payment collection are a follow-up.
    if (prepared.planId) {
      await tx.tenantLicense.create({
        data: {
          tenantId: tenant.id,
          planId: prepared.planId,
          status: 'ACTIVE',
          startedAt: now,
          expiresAt: trialEndsAt,
          yearlyPrice: 0,
          notes: `Self-serve trial (${TRIAL_DURATION_DAYS} days)`,
        },
      });
    }

    await tx.platformAuditLog.create({
      data: {
        actorId: null,
        action: 'tenant.self_onboarded',
        entityType: 'tenant',
        entityId: tenant.id,
        tenantId: tenant.id,
        newValues: {
          name: tenant.name,
          slug: tenant.slug,
          schoolType: payload.schoolType,
          countryCode: payload.countryCode,
          currencyCode: prepared.currency,
          timezone: prepared.timezone,
          adminEmail: payload.adminEmail,
          staffNumber: user.staffNumber,
          levels: payload.levels,
          planCode: prepared.planCode,
          trialDays: TRIAL_DURATION_DAYS,
        },
        ipAddress: prepared.context.ipAddress?.slice(0, 64) ?? null,
        userAgent: prepared.context.userAgent?.slice(0, 255) ?? null,
      },
    });

    const response: OnboardingResult = {
      ok: true,
      tenantId: tenant.id,
      tenantSlug: tenant.slug,
      adminEmail: payload.adminEmail || null,
      adminPhone: payload.adminPhone || null,
    };

    await tx.onboardingRequest.update({
      where: { id: request.id },
      data: {
        status: 'COMPLETED',
        tenantId: tenant.id,
        responseJson: response as unknown as Prisma.InputJsonValue,
        completedAt: new Date(),
      },
    });

    return response;
  }

  private resolveExisting(
    existing: ExistingOnboardingRequest,
    requestHash: string,
  ): OnboardingResult {
    if (existing.requestHash !== requestHash) {
      throw new ConflictException({
        message: 'This request key was already used with different details',
        fieldErrors: {},
      });
    }
    if (existing.status === 'COMPLETED' && existing.responseJson) {
      return existing.responseJson as OnboardingResult;
    }
    throw new ConflictException({
      message: 'This request is still being processed. Please retry shortly.',
      fieldErrors: {},
    });
  }

  private hashRequest(payload: OnboardingPayload): string {
    const { confirmPassword: _confirmPassword, ...rest } = payload;
    void _confirmPassword;
    return createHash('sha256').update(JSON.stringify(rest)).digest('hex');
  }
}
