import { BadRequestException } from '@nestjs/common';

/**
 * Slugs the platform keeps for itself, so a self-onboarded school cannot claim
 * a hostname that already means something to the product.
 */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  'admin',
  'api',
  'app',
  'auth',
  'www',
  'mail',
  'login',
  'dashboard',
  'support',
  'help',
  'status',
  'docs',
  'blog',
  'about',
  'pricing',
  'subscribe',
  'school',
  'platform',
  'system',
  'root',
  'public',
  'static',
  'assets',
  'billing',
  'account',
  'accounts',
  'signup',
  'register',
  'onboarding',
  'portal',
  'portals',
  'teacher',
  'student',
  'guardian',
  'receptionist',
  'academic',
  'finance',
  'financial',
  'transport',
  'settings',
  'superadmin',
  'super-admin',
  'console',
]);

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function normalizeSlug(raw: string): string {
  return (raw ?? '').trim().toLowerCase();
}

export function isValidSlugFormat(slug: string): boolean {
  return slug.length >= 3 && slug.length <= 60 && SLUG_PATTERN.test(slug);
}

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug);
}

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function assertStrongPassword(password: string) {
  if (password !== password.trim()) {
    throw new BadRequestException(
      'The administrator password cannot start or end with spaces',
    );
  }
  if (!password || password.length < 8) {
    throw new BadRequestException(
      'The administrator password must be at least 8 characters long',
    );
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new BadRequestException(
      'The administrator password must contain a letter and a number',
    );
  }
}

/**
 * Staff IDs for school administrators: STF plus a sequence, walked forward
 * while the number is taken so a deletion never hands out a live ID.
 */
export async function nextStaffNumber(tx: any): Promise<string> {
  const prefix = 'STF';
  const existing = await tx.user.findMany({
    where: { staffNumber: { startsWith: prefix } },
    select: { staffNumber: true },
  });
  const taken = new Set(
    existing
      .map((row: { staffNumber: string | null }) => row.staffNumber)
      .filter((value: string | null): value is string => Boolean(value)),
  );

  let sequence = taken.size + 1;
  while (taken.has(`${prefix}${String(sequence).padStart(3, '0')}`)) {
    sequence += 1;
  }
  return `${prefix}${String(sequence).padStart(3, '0')}`;
}
