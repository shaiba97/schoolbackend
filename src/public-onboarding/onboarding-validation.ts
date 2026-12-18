import {
  isReservedSlug,
  isValidSlugFormat,
  normalizeSlug,
} from '../common/onboarding/onboarding-rules';
import { marketByIso } from '../platform/platform-markets';
import {
  LEVEL_KEYS,
  SECONDARY_TYPES,
  isGradedLevel,
  isLevelKey,
  isSecondaryType,
} from './onboarding-academic';

export type OnboardingTrackInput = {
  nameEn: string;
  nameAr: string;
};

export type OnboardingPayload = {
  name: string;
  nameAr?: string;
  slug: string;
  schoolType: string;
  countryCode: string;
  email: string;
  phone?: string;
  addressLine?: string;
  city?: string;
  registrationNo?: string;
  logoUrl?: string;
  websiteUrl?: string;
  levels: string[];
  secondaryTypes?: string[];
  gradeCounts?: Record<string, number>;
  trackStartGrade?: number;
  tracks?: OnboardingTrackInput[];
  adminName: string;
  adminEmail?: string;
  adminPhone?: string;
  adminPassword: string;
  confirmPassword: string;
};

export type OnboardingFieldErrors = Record<string, string>;

const SCHOOL_TYPES = ['PUBLIC', 'PRIVATE', 'INTERNATIONAL'];
export const MAX_GRADES_PER_LEVEL = 12;
export const MAX_TRACKS = 10;

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function uniqueUpper(values: readonly unknown[] | undefined): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values ?? []) {
    const key = asText(value).toUpperCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(key);
  }
  return result;
}

function orderKnown(values: string[], catalog: readonly string[]): string[] {
  const set = new Set(values);
  const known = catalog.filter((key) => set.has(key));
  const unknown = values.filter((key) => !catalog.includes(key));
  return [...known, ...unknown];
}

/**
 * Canonical, trimmed form of an onboarding request. It is used both to
 * validate the request and to hash it for idempotency, so two identical
 * submissions always produce the same hash regardless of input ordering.
 */
export function normalizeOnboardingPayload(
  input: OnboardingPayload,
): OnboardingPayload {
  const levels = orderKnown(
    uniqueUpper(input.levels),
    LEVEL_KEYS as readonly string[],
  );
  const secondaryTypes = orderKnown(
    uniqueUpper(input.secondaryTypes),
    SECONDARY_TYPES as readonly string[],
  );

  const rawCounts =
    input.gradeCounts &&
    typeof input.gradeCounts === 'object' &&
    !Array.isArray(input.gradeCounts)
      ? input.gradeCounts
      : {};
  const gradeCounts: Record<string, number> = {};
  for (const key of Object.keys(rawCounts).sort()) {
    const normalizedKey = String(key).trim().toUpperCase();
    gradeCounts[normalizedKey] = Number(rawCounts[key]);
  }

  const tracks = Array.isArray(input.tracks)
    ? input.tracks.map((track) => ({
        nameEn: asText(track?.nameEn),
        nameAr: asText(track?.nameAr),
      }))
    : [];

  return {
    name: asText(input.name),
    nameAr: asText(input.nameAr),
    slug: normalizeSlug(input.slug),
    schoolType: asText(input.schoolType).toUpperCase(),
    countryCode: asText(input.countryCode).toUpperCase(),
    email: asText(input.email).toLowerCase(),
    phone: asText(input.phone),
    addressLine: asText(input.addressLine),
    city: asText(input.city),
    registrationNo: asText(input.registrationNo),
    logoUrl: asText(input.logoUrl),
    websiteUrl: asText(input.websiteUrl),
    levels,
    secondaryTypes,
    gradeCounts,
    trackStartGrade:
      input.trackStartGrade === undefined || input.trackStartGrade === null
        ? undefined
        : Number(input.trackStartGrade),
    tracks,
    adminName: asText(input.adminName),
    adminEmail: asText(input.adminEmail).toLowerCase() || undefined,
    adminPhone: asText(input.adminPhone),
    adminPassword: typeof input.adminPassword === 'string' ? input.adminPassword : '',
    confirmPassword:
      typeof input.confirmPassword === 'string' ? input.confirmPassword : '',
  };
}

/**
 * Business rules that class-validator cannot express: catalog membership,
 * conditional requirements and cross-field consistency. Returns a map of
 * field -> message; an empty object means the payload is valid.
 */
export function validateOnboardingPayload(
  input: OnboardingPayload,
): OnboardingFieldErrors {
  const errors: OnboardingFieldErrors = {};

  if (!isValidSlugFormat(input.slug)) {
    errors.slug = 'Use 3–60 lowercase letters, numbers and single hyphens';
  } else if (isReservedSlug(input.slug)) {
    errors.slug = 'This school address is reserved. Pick another one';
  }

  if (!SCHOOL_TYPES.includes(input.schoolType)) {
    errors.schoolType = 'Choose the school type';
  }

  if (!marketByIso(input.countryCode)) {
    errors.countryCode = 'Choose a country';
  }

  if (!input.name || input.name.trim().length < 2) {
    errors.name = 'School name is required';
  }

  const levels = input.levels ?? [];
  if (levels.length === 0) {
    errors.levels = 'Select at least one education level';
  }
  if (levels.some((level) => !isLevelKey(level))) {
    errors.levels = 'One or more education levels are not supported';
  }

  const hasSecondary = levels.includes('SECONDARY');
  const secondaryTypes = input.secondaryTypes ?? [];
  if (hasSecondary) {
    if (secondaryTypes.length === 0) {
      errors.secondaryTypes = 'Select at least one secondary school type';
    } else if (secondaryTypes.some((type) => !isSecondaryType(type))) {
      errors.secondaryTypes = 'One or more secondary types are not supported';
    }
  } else if (secondaryTypes.length > 0) {
    errors.secondaryTypes =
      'Secondary types can only be chosen when secondary is selected';
  }

  const gradeCounts = input.gradeCounts ?? {};
  const selectedGraded = levels.filter((level) => isGradedLevel(level));
  for (const level of selectedGraded) {
    const count = gradeCounts[level];
    if (
      typeof count !== 'number' ||
      !Number.isInteger(count) ||
      count < 1 ||
      count > MAX_GRADES_PER_LEVEL
    ) {
      errors[`gradeCounts.${level}`] = `Choose between 1 and ${MAX_GRADES_PER_LEVEL} grades`;
    }
  }
  for (const key of Object.keys(gradeCounts)) {
    if (!selectedGraded.includes(key)) {
      errors[`gradeCounts.${key}`] = isGradedLevel(key)
        ? 'Grades can only be set for selected graded levels'
        : 'Grade counts are only supported for graded levels';
    }
  }

  const tracks = input.tracks ?? [];
  if (hasSecondary) {
    if (tracks.length === 0) {
      errors.tracks = 'Add at least one track for secondary grades';
    } else if (tracks.length > MAX_TRACKS) {
      errors.tracks = `Add at most ${MAX_TRACKS} tracks`;
    } else if (
      tracks.some(
        (track) => !track.nameEn.trim() || !track.nameAr.trim(),
      )
    ) {
      errors.tracks = 'Every track needs a name in English and Arabic';
    } else {
      const arabicNames = tracks.map((track) => track.nameAr);
      const englishNames = tracks.map((track) => track.nameEn.toLowerCase());
      if (
        new Set(arabicNames).size !== arabicNames.length ||
        new Set(englishNames).size !== englishNames.length
      ) {
        errors.tracks = 'Track names must be unique';
      }
    }

    const secondaryCount = gradeCounts.SECONDARY;
    if (
      input.trackStartGrade !== undefined &&
      (!Number.isInteger(input.trackStartGrade) ||
        input.trackStartGrade < 1 ||
        (typeof secondaryCount === 'number' &&
          input.trackStartGrade > secondaryCount))
    ) {
      errors.trackStartGrade = 'Tracks must start within the secondary grades';
    }
  } else {
    if (tracks.length > 0) {
      errors.tracks = 'Tracks can only be chosen when secondary is selected';
    }
    if (input.trackStartGrade !== undefined) {
      errors.trackStartGrade =
        'Tracks can only be chosen when secondary is selected';
    }
  }

  const password = input.adminPassword ?? '';
  if (password !== password.trim()) {
    errors.adminPassword = 'The password cannot start or end with spaces';
  } else if (password.length < 8) {
    errors.adminPassword = 'Use at least 8 characters';
  } else if (password.length > 100) {
    errors.adminPassword = 'Use at most 100 characters';
  } else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    errors.adminPassword = 'Include at least one letter and one number';
  }
  if (input.confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match';
  }

  if (!input.adminName || input.adminName.trim().length < 2) {
    errors.adminName = 'Administrator name is required';
  }
  if (input.adminEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.adminEmail)) {
    errors.adminEmail = 'Enter a valid email address';
  }
  if (input.adminPhone && !/^\+?[0-9][0-9\s-]{5,29}$/.test(input.adminPhone)) {
    errors.adminPhone = 'Admin phone must be digits, optionally starting with +';
  }
  // The administrator needs one contact channel: a phone or an email.
  if (!input.adminEmail && !input.adminPhone) {
    errors.adminEmail = 'Administrator needs a phone number or an email address';
  }
  return errors;
}
