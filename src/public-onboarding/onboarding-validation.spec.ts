import {
  MAX_GRADES_PER_LEVEL,
  normalizeOnboardingPayload,
  validateOnboardingPayload,
  type OnboardingPayload,
} from './onboarding-validation';
import { buildGrades } from './onboarding-academic';

function rawPayload(
  overrides: Partial<OnboardingPayload> = {},
): OnboardingPayload {
  return {
    name: 'Al Noor Academy',
    slug: 'al-noor-academy',
    schoolType: 'PRIVATE',
    countryCode: 'SA',
    email: 'office@alnoor.edu',
    levels: ['PRIMARY', 'SECONDARY'],
    secondaryTypes: ['ACADEMIC'],
    gradeCounts: { PRIMARY: 6, SECONDARY: 3 },
    trackStartGrade: 1,
    tracks: [{ nameEn: 'Scientific', nameAr: 'العلمي' }],
    adminName: 'Sara Ahmed',
    adminEmail: 'admin@alnoor.edu',
    adminPassword: 'School@12345',
    confirmPassword: 'School@12345',
    ...overrides,
  };
}

function validate(overrides: Partial<OnboardingPayload> = {}) {
  return validateOnboardingPayload(
    normalizeOnboardingPayload(rawPayload(overrides)),
  );
}

describe('onboarding payload validation', () => {
  it('accepts a complete request', () => {
    expect(validate()).toEqual({});
  });

  it('canonicalizes levels and grade-count keys for hashing', () => {
    const normalized = normalizeOnboardingPayload(
      rawPayload({
        levels: ['secondary', 'PRIMARY', 'PRIMARY'],
        gradeCounts: { secondary: 3, primary: 6 },
      }),
    );

    expect(normalized.levels).toEqual(['PRIMARY', 'SECONDARY']);
    expect(Object.keys(normalized.gradeCounts ?? {})).toEqual([
      'PRIMARY',
      'SECONDARY',
    ]);
  });

  it('rejects an unsupported level', () => {
    expect(
      validate({ levels: ['PRIMARY', 'MARTIAL_ARTS'] }).levels,
    ).toBeTruthy();
  });

  it('requires at least one level', () => {
    expect(
      validate({
        levels: [],
        secondaryTypes: [],
        tracks: [],
        gradeCounts: {},
        trackStartGrade: undefined,
      }).levels,
    ).toBeTruthy();
  });

  it('requires secondary types only when secondary is selected', () => {
    expect(validate({ secondaryTypes: [] }).secondaryTypes).toBeTruthy();
    expect(
      validate({
        levels: ['PRIMARY'],
        secondaryTypes: ['ACADEMIC'],
        tracks: [],
        gradeCounts: { PRIMARY: 6 },
        trackStartGrade: undefined,
      }).secondaryTypes,
    ).toBeTruthy();
  });

  it('requires tracks and a valid secondary grade count when secondary is selected', () => {
    const errors = validate({ tracks: [], gradeCounts: { PRIMARY: 6 } });

    expect(errors.tracks).toBeTruthy();
    expect(errors['gradeCounts.SECONDARY']).toBeTruthy();
  });

  it('rejects grade counts outside 1..12 and counts for unselected levels', () => {
    expect(
      validate({ gradeCounts: { PRIMARY: 0, SECONDARY: 3 } })[
        'gradeCounts.PRIMARY'
      ],
    ).toBeTruthy();
    expect(
      validate({
        gradeCounts: {
          PRIMARY: MAX_GRADES_PER_LEVEL + 1,
          SECONDARY: 3,
        },
      })['gradeCounts.PRIMARY'],
    ).toBeTruthy();
    expect(
      validate({ gradeCounts: { PRIMARY: 6, SECONDARY: 3, UNIVERSITY: 2 } })[
        'gradeCounts.UNIVERSITY'
      ],
    ).toBeTruthy();
  });

  it('keeps trackStartGrade inside the secondary grades', () => {
    expect(validate({ trackStartGrade: 4 }).trackStartGrade).toBeTruthy();
    expect(validate({ trackStartGrade: 0 }).trackStartGrade).toBeTruthy();
  });

  it('allows non-graded levels without grade counts or tracks', () => {
    expect(
      validate({
        levels: ['UNIVERSITY'],
        secondaryTypes: [],
        gradeCounts: {},
        tracks: [],
        trackStartGrade: undefined,
      }),
    ).toEqual({});
  });

  it('accepts secondary without an explicit track start grade', () => {
    expect(validate({ trackStartGrade: undefined })).toEqual({});
  });

  it('rejects reserved and malformed slugs', () => {
    expect(validate({ slug: 'admin' }).slug).toBeTruthy();
    expect(validate({ slug: 'not a slug' }).slug).toBeTruthy();
    expect(validate({ slug: 'ab' }).slug).toBeTruthy();
  });

  it('validates password strength and confirmation', () => {
    expect(
      validate({
        adminPassword: 'abcdefgh',
        confirmPassword: 'abcdefgh',
      }).adminPassword,
    ).toBeTruthy();
    expect(
      validate({
        adminPassword: ' School@12345',
        confirmPassword: ' School@12345',
      }).adminPassword,
    ).toBeTruthy();
    expect(
      validate({
        adminPassword: 'School@12345',
        confirmPassword: 'School@54321',
      }).confirmPassword,
    ).toBeTruthy();
  });

  it('rejects duplicate track names', () => {
    expect(
      validate({
        tracks: [
          { nameEn: 'Scientific', nameAr: 'العلمي' },
          { nameEn: 'Scientific', nameAr: 'العلمي' },
        ],
      }).tracks,
    ).toBeTruthy();
  });
});

describe('buildGrades', () => {
  it('emits grades in catalogue order with generic bilingual names', () => {
    const grades = buildGrades(['SECONDARY', 'PRIMARY'], {
      PRIMARY: 2,
      SECONDARY: 3,
    });

    expect(grades).toEqual([
      {
        level: 'PRIMARY',
        gradeNumber: 1,
        nameEn: 'Grade 1',
        nameAr: 'الصف الأول',
        sortOrder: 0,
      },
      {
        level: 'PRIMARY',
        gradeNumber: 2,
        nameEn: 'Grade 2',
        nameAr: 'الصف الثاني',
        sortOrder: 1,
      },
      {
        level: 'SECONDARY',
        gradeNumber: 1,
        nameEn: 'Grade 1',
        nameAr: 'الصف الأول',
        sortOrder: 2,
      },
      {
        level: 'SECONDARY',
        gradeNumber: 2,
        nameEn: 'Grade 2',
        nameAr: 'الصف الثاني',
        sortOrder: 3,
      },
      {
        level: 'SECONDARY',
        gradeNumber: 3,
        nameEn: 'Grade 3',
        nameAr: 'الصف الثالث',
        sortOrder: 4,
      },
    ]);
  });

  it('names the twelfth grade with its Arabic ordinal', () => {
    const grades = buildGrades(['PRIMARY'], { PRIMARY: 12 });

    expect(grades).toHaveLength(12);
    expect(grades[11]).toMatchObject({
      gradeNumber: 12,
      nameEn: 'Grade 12',
      nameAr: 'الصف الثاني عشر',
    });
  });

  it('emits nothing for non-graded levels', () => {
    expect(buildGrades(['UNIVERSITY', 'COURSE_CENTER'], {})).toEqual([]);
  });
});
