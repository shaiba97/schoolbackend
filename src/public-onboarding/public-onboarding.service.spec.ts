import { BadRequestException, ConflictException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';

jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('hashed-password'),
  compare: jest.fn().mockResolvedValue(true),
}));

import type { OnboardSchoolDto } from './dto/onboard-school.dto';
import { PublicOnboardingService } from './public-onboarding.service';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const PLAN_ID = '00000000-0000-4000-8000-000000000001';

const context = {
  idempotencyKey: 'idem-key-0001',
  ipAddress: '203.0.113.9',
  userAgent: 'jest',
};

const validInput: OnboardSchoolDto = {
  name: 'Al Noor Academy',
  slug: 'al-noor-academy',
  schoolType: 'PRIVATE',
  countryCode: 'SA',
  email: 'office@alnoor.edu',
  phone: '+966500000001',
  levels: ['PRIMARY', 'SECONDARY'],
  secondaryTypes: ['ACADEMIC', 'TECHNICAL'],
  gradeCounts: { PRIMARY: 6, SECONDARY: 3 },
  trackStartGrade: 2,
  tracks: [
    { nameEn: 'Scientific', nameAr: 'العلمي' },
    { nameEn: 'Literary', nameAr: 'الأدبي' },
  ],
  adminName: 'Sara Ahmed',
  adminEmail: 'Admin@AlNoor.edu',
  adminPassword: 'School@12345',
  confirmPassword: 'School@12345',
};

type BuildOverrides = {
  existingRequest?: unknown;
  existingUser?: unknown;
  existingTenant?: unknown;
  plan?: unknown;
};

function build(overrides: BuildOverrides = {}) {
  const tx = {
    onboardingRequest: {
      findUnique: jest
        .fn()
        .mockResolvedValue(overrides.existingRequest ?? null),
      create: jest.fn().mockResolvedValue({ id: 'req-1' }),
      update: jest.fn().mockResolvedValue({ id: 'req-1' }),
    },
    user: {
      findUnique: jest.fn().mockResolvedValue(overrides.existingUser ?? null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({
        id: 'user-1',
        email: 'admin@alnoor.edu',
        firstName: 'Sara',
        lastName: 'Ahmed',
        staffNumber: 'STF001',
      }),
    },
    tenant: {
      findUnique: jest
        .fn()
        .mockResolvedValue(overrides.existingTenant ?? null),
      create: jest.fn().mockResolvedValue({
        id: TENANT_ID,
        name: 'Al Noor Academy',
        slug: 'al-noor-academy',
        status: 'TRIAL',
        schoolType: 'PRIVATE',
        countryCode: 'SA',
        currencyCode: 'SAR',
        timezone: 'Asia/Riyadh',
      }),
    },
    tenantMembership: {
      create: jest.fn().mockResolvedValue({ id: 'membership-1' }),
    },
    role: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'role-1', slug: 'ADMIN' }),
    },
    membershipRole: {
      create: jest.fn().mockResolvedValue({ id: 'membership-role-1' }),
    },
    tenantModule: { createMany: jest.fn().mockResolvedValue({ count: 8 }) },
    tenantFeatureFlag: { createMany: jest.fn().mockResolvedValue({ count: 5 }) },
    tenantAcademicProfile: {
      create: jest.fn().mockResolvedValue({ id: 'profile-1' }),
    },
    tenantGrade: { createMany: jest.fn().mockResolvedValue({ count: 9 }) },
    tenantTrack: { createMany: jest.fn().mockResolvedValue({ count: 2 }) },
    tenantLicense: { create: jest.fn().mockResolvedValue({ id: 'license-1' }) },
    platformAuditLog: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
  };

  const prismaRaw = {
    $transaction: jest.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
    onboardingRequest: {
      findUnique: jest
        .fn()
        .mockResolvedValue(overrides.existingRequest ?? null),
    },
    platformPlan: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          overrides.plan === undefined
            ? { id: PLAN_ID, code: 'PRIMARY' }
            : overrides.plan,
        ),
    },
    tenant: {
      findUnique: jest
        .fn()
        .mockResolvedValue(overrides.existingTenant ?? null),
    },
  };

  const service = new PublicOnboardingService(
    prismaRaw as unknown as PrismaService,
  );
  return { service, prisma: prismaRaw, tx };
}

describe('PublicOnboardingService.onboard', () => {
  it('provisions a trial school and returns the admin redirect facts', async () => {
    const { service, tx } = build();

    const result = await service.onboard(validInput, context);

    expect(result).toEqual({
      ok: true,
      tenantId: TENANT_ID,
      tenantSlug: 'al-noor-academy',
      adminEmail: 'admin@alnoor.edu',
      adminPhone: null,
    });

    const tenantData = tx.tenant.create.mock.calls[0][0].data;
    expect(tenantData).toMatchObject({
      status: 'TRIAL',
      schoolType: 'PRIVATE',
      slug: 'al-noor-academy',
      countryCode: 'SA',
      currencyCode: 'SAR',
      timezone: 'Asia/Riyadh',
    });
  });

  it('accepts an administrator with only a phone number', async () => {
    const { service, tx } = build();
    const result = await service.onboard(
      { ...validInput, adminEmail: undefined, adminPhone: '+966500000009' },
      context,
    );

    expect(result.adminEmail).toBeNull();
    expect(result.adminPhone).toBe('+966500000009');
    expect(tx.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: null,
        phone: '+966500000009',
      }),
    });
  });

  it('rejects an administrator with no contact channel', async () => {
    const { service } = build();

    await expect(
      service.onboard(
        { ...validInput, adminEmail: undefined, adminPhone: undefined },
        context,
      ),
    ).rejects.toMatchObject({
      response: {
        message: 'Please check the highlighted fields',
        fieldErrors: { adminEmail: expect.any(String) },
      },
    });
  });

  it('creates the administrator, membership, portals and audit entry', async () => {
    const { service, tx } = build();

    await service.onboard(validInput, context);

    expect(tx.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: 'admin@alnoor.edu',
        firstName: 'Sara',
        lastName: 'Ahmed',
        staffNumber: 'STF001',
        passwordHash: 'hashed-password',
      }),
    });
    expect(tx.tenantMembership.create).toHaveBeenCalledWith({
      data: { tenantId: TENANT_ID, userId: 'user-1', status: 'ACTIVE' },
    });
    expect(tx.role.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ slug: 'ADMIN', isSystemRole: true }),
    });
    expect(tx.membershipRole.create).toHaveBeenCalledWith({
      data: { membershipId: 'membership-1', roleId: 'role-1' },
    });
    expect(tx.tenantModule.createMany.mock.calls[0][0].data).toHaveLength(8);
    expect(tx.tenantFeatureFlag.createMany.mock.calls[0][0].data).toHaveLength(5);
    expect(tx.platformAuditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: null,
        action: 'tenant.self_onboarded',
        tenantId: TENANT_ID,
      }),
    });
  });

  it('stores the academic shape, generated grades and tracks', async () => {
    const { service, tx } = build();

    await service.onboard(validInput, context);

    expect(tx.tenantAcademicProfile.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenantId: TENANT_ID,
        levels: ['PRIMARY', 'SECONDARY'],
        secondaryTypes: ['ACADEMIC', 'TECHNICAL'],
        gradeCounts: { PRIMARY: 6, SECONDARY: 3 },
        trackStartGrade: 2,
      }),
    });

    const grades = tx.tenantGrade.createMany.mock.calls[0][0].data;
    expect(grades).toHaveLength(9);
    expect(grades[0]).toMatchObject({
      tenantId: TENANT_ID,
      level: 'PRIMARY',
      gradeNumber: 1,
      nameEn: 'Grade 1',
      nameAr: 'الصف الأول',
      sortOrder: 0,
    });
    expect(tx.tenantTrack.createMany.mock.calls[0][0].data).toHaveLength(2);
  });

  it('defaults trackStartGrade to 1 when secondary tracks are provided', async () => {
    const { service, tx } = build();

    await service.onboard(
      { ...validInput, trackStartGrade: undefined },
      context,
    );

    const profileData = tx.tenantAcademicProfile.create.mock.calls[0][0].data;
    expect(profileData.trackStartGrade).toBe(1);
  });

  it('issues a 14-day trial licence on the cheapest active plan', async () => {
    const { service, tx, prisma } = build();

    await service.onboard(validInput, context);

    expect(prisma.platformPlan.findFirst).toHaveBeenCalledWith({
      where: { isActive: true },
      orderBy: [{ price: 'asc' }, { sortOrder: 'asc' }],
      select: { id: true, code: true },
    });

    const licence = tx.tenantLicense.create.mock.calls[0][0].data;
    expect(licence).toMatchObject({
      tenantId: TENANT_ID,
      planId: PLAN_ID,
      status: 'ACTIVE',
      yearlyPrice: 0,
    });
    expect(licence.expiresAt.getTime() - licence.startedAt.getTime()).toBe(
      14 * 24 * 60 * 60 * 1000,
    );
    expect(licence.notes).toContain('14');
    expect(tx.platformAuditLog.create.mock.calls[0][0].data.newValues).toMatchObject({
      planCode: 'PRIMARY',
      trialDays: 14,
    });
  });

  it('rejects a weak password before opening a transaction', async () => {
    const { service, prisma } = build();

    const error = await service
      .onboard(
        { ...validInput, adminPassword: 'short', confirmPassword: 'short' },
        context,
      )
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(BadRequestException);
    expect(
      (error as BadRequestException).getResponse(),
    ).toMatchObject({
      fieldErrors: { adminPassword: expect.any(String) },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects a secondary school missing its types, tracks and grade count', async () => {
    const { service, prisma } = build();

    const error = await service
      .onboard(
        {
          ...validInput,
          secondaryTypes: [],
          tracks: [],
          gradeCounts: { PRIMARY: 6 },
        },
        context,
      )
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(BadRequestException);
    expect(
      (error as BadRequestException).getResponse(),
    ).toMatchObject({
      fieldErrors: {
        secondaryTypes: expect.any(String),
        tracks: expect.any(String),
        'gradeCounts.SECONDARY': expect.any(String),
      },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects a slug that is already taken', async () => {
    const { service } = build({ existingTenant: { id: 'other-tenant' } });

    const error = await service
      .onboard(validInput, context)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ConflictException);
    expect(
      (error as ConflictException).getResponse(),
    ).toMatchObject({
      fieldErrors: { slug: expect.any(String) },
    });
  });

  it('rejects an administrator email that is already in use', async () => {
    const { service } = build({ existingUser: { id: 'other-user' } });

    const error = await service
      .onboard(validInput, context)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ConflictException);
    expect(
      (error as ConflictException).getResponse(),
    ).toMatchObject({
      fieldErrors: { adminEmail: expect.any(String) },
    });
  });

  it('returns the stored response for an idempotent retry', async () => {
    const storedResponse = {
      ok: true,
      tenantId: TENANT_ID,
      tenantSlug: 'al-noor-academy',
      adminEmail: 'admin@alnoor.edu',
    };
    const first = build();
    await first.service.onboard(validInput, context);
    const requestHash =
      first.tx.onboardingRequest.create.mock.calls[0][0].data.requestHash;

    const retry = build({
      existingRequest: {
        requestHash,
        status: 'COMPLETED',
        responseJson: storedResponse,
      },
    });
    const result = await retry.service.onboard(validInput, context);

    expect(result).toEqual(storedResponse);
    expect(retry.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects reusing an idempotency key with different details', async () => {
    const first = build();
    await first.service.onboard(validInput, context);
    const requestHash =
      first.tx.onboardingRequest.create.mock.calls[0][0].data.requestHash;

    const retry = build({
      existingRequest: {
        requestHash,
        status: 'COMPLETED',
        responseJson: {
          ok: true,
          tenantId: TENANT_ID,
          tenantSlug: 'al-noor-academy',
          adminEmail: 'admin@alnoor.edu',
        },
      },
    });

    await expect(
      retry.service.onboard({ ...validInput, name: 'Another School' }, context),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects an in-progress duplicate request', async () => {
    const first = build();
    await first.service.onboard(validInput, context);
    const requestHash =
      first.tx.onboardingRequest.create.mock.calls[0][0].data.requestHash;

    const retry = build({
      existingRequest: { requestHash, status: 'PENDING', responseJson: null },
    });

    await expect(
      retry.service.onboard(validInput, context),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('maps a slug race to a slug conflict', async () => {
    const { service, tx } = build();
    tx.tenant.create.mockRejectedValueOnce({
      code: 'P2002',
      meta: { target: ['slug'] },
    });

    const error = await service
      .onboard(validInput, context)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ConflictException);
    expect(
      (error as ConflictException).getResponse(),
    ).toMatchObject({
      fieldErrors: { slug: expect.any(String) },
    });
  });

  it('retries when a staff-number race happens', async () => {
    const { service, tx, prisma } = build();
    tx.user.create.mockRejectedValueOnce({
      code: 'P2002',
      meta: { target: 'users_staff_number_key' },
    });

    const result = await service.onboard(validInput, context);

    expect(result.ok).toBe(true);
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
  });
});

describe('PublicOnboardingService.checkSlugAvailability', () => {
  it('reports an unused slug as available', async () => {
    const { service } = build();

    await expect(
      service.checkSlugAvailability(' Al-Noor '),
    ).resolves.toEqual({ slug: 'al-noor', available: true });
  });

  it('reports reserved, malformed and taken slugs as unavailable', async () => {
    const { service, prisma } = build();

    await expect(service.checkSlugAvailability('admin')).resolves.toEqual({
      slug: 'admin',
      available: false,
    });
    await expect(service.checkSlugAvailability('Not A Slug')).resolves.toEqual({
      slug: 'not a slug',
      available: false,
    });

    prisma.tenant.findUnique.mockResolvedValueOnce({ id: TENANT_ID });
    await expect(
      service.checkSlugAvailability('al-noor-admin'),
    ).resolves.toEqual({ slug: 'al-noor-admin', available: false });
  });
});
