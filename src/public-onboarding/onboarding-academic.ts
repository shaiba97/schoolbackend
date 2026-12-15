/**
 * The education-level catalogue the self-serve wizard offers.
 *
 * These keys are new and additive: the academic portal still reads the older
 * Sudan-style EducationLevel/SchoolClassGrade enums. Keeping the onboarding
 * choices as upper-case strings means the catalogue can grow without a
 * migration, and the landing page mirrors the same list.
 */
export const LEVEL_KEYS = [
  'KINDERGARTEN',
  'PRIMARY',
  'PREPARATORY',
  'SECONDARY',
  'UNIVERSITY',
  'COURSE_CENTER',
] as const;

export type LevelKey = (typeof LEVEL_KEYS)[number];

/** Levels that are divided into numbered grades. */
export const GRADED_LEVELS = [
  'KINDERGARTEN',
  'PRIMARY',
  'PREPARATORY',
  'SECONDARY',
] as const;

export const SECONDARY_TYPES = [
  'ACADEMIC',
  'TECHNICAL',
  'VOCATIONAL',
  'COMMERCIAL',
  'INDUSTRIAL',
] as const;

export type SecondaryType = (typeof SECONDARY_TYPES)[number];

export function isLevelKey(value: string): value is LevelKey {
  return (LEVEL_KEYS as readonly string[]).includes(value);
}

export function isGradedLevel(value: string): boolean {
  return (GRADED_LEVELS as readonly string[]).includes(value);
}

export function isSecondaryType(value: string): value is SecondaryType {
  return (SECONDARY_TYPES as readonly string[]).includes(value);
}

const ARABIC_ORDINALS = [
  'الأول',
  'الثاني',
  'الثالث',
  'الرابع',
  'الخامس',
  'السادس',
  'السابع',
  'الثامن',
  'التاسع',
  'العاشر',
  'الحادي عشر',
  'الثاني عشر',
];

export function gradeNameEn(gradeNumber: number): string {
  return `Grade ${gradeNumber}`;
}

export function gradeNameAr(gradeNumber: number): string {
  const ordinal = ARABIC_ORDINALS[gradeNumber - 1] ?? String(gradeNumber);
  return `الصف ${ordinal}`;
}

export type GeneratedGrade = {
  level: string;
  gradeNumber: number;
  nameEn: string;
  nameAr: string;
  sortOrder: number;
};

/**
 * Turns the wizard's choices into the concrete grade rows a new school starts
 * with, in catalogue order. Generic names keep the result predictable across
 * languages and school systems.
 */
export function buildGrades(
  levels: readonly string[],
  gradeCounts: Record<string, number>,
): GeneratedGrade[] {
  const chosen = new Set(levels);
  const grades: GeneratedGrade[] = [];
  let sortOrder = 0;

  for (const level of LEVEL_KEYS) {
    if (!chosen.has(level) || !isGradedLevel(level)) continue;
    const count = gradeCounts[level] ?? 0;
    for (let gradeNumber = 1; gradeNumber <= count; gradeNumber += 1) {
      grades.push({
        level,
        gradeNumber,
        nameEn: gradeNameEn(gradeNumber),
        nameAr: gradeNameAr(gradeNumber),
        sortOrder: sortOrder++,
      });
    }
  }

  return grades;
}
