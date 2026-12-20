import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService, isStorageKey } from '../storage/storage.service';
import type {
  LookupPersonDto,
  PatchBonafidePurposeDto,
  RenderDocumentDto,
  UpsertBonafidePurposeDto,
  UpsertDocumentTemplateDto,
} from './dto/document.dto';
import {
  DEFAULT_ID_CARD_HEIGHT_MM,
  DEFAULT_ID_CARD_WIDTH_MM,
  MAX_DOCUMENT_MM,
  MIN_DOCUMENT_MM,
  builtInTemplate,
  documentSizeMm,
  placeholdersFor,
  renderTemplateHtml,
  renderTemplatePlain,
  unknownPlaceholders,
  type DocumentAudience,
  type DocumentType,
  type TemplateValues,
} from './document-template.util';
import {
  renderDocumentPdf,
  hasArabicFont,
  findArabicFont,
} from './document-pdf';

const TYPE_TITLES: Record<DocumentType, { en: string; ar: string }> = {
  ADMISSION: { en: 'Admission Record', ar: 'سجل القبول' },
  ID_CARD: { en: 'Student ID Card', ar: 'بطاقة الطالب' },
  BONAFIDE: { en: 'Bonafide Certificate', ar: 'شهادة حسن السيرة' },
  TRANSFER: { en: 'Transfer Certificate', ar: 'شهادة النقل' },
  FIRE_NOTICE: { en: 'Termination Notice', ar: 'إشعار إنهاء الخدمة' },
};

const GENDER_AR: Record<string, string> = {
  MALE: 'ذكر',
  FEMALE: 'أنثى',
  OTHER: 'آخر',
  PREFER_NOT_TO_SAY: 'غير محدد',
};

const GRADE_ENUM_NUMBER: Record<string, number> = {
  FIRST: 1,
  SECOND: 2,
  THIRD: 3,
  SIXTH: 6,
  SEVENTH: 7,
  EIGHTH: 8,
  NINTH: 9,
};

export type DocumentPerson = {
  audience: DocumentAudience;
  id: string;
  idNumber: string;
  fullName: string;
  photoUrl: string | null;
  levelId: string | null;
  gradeNumber: number | null;
  levelGradeEn: string;
  levelGradeAr: string;
  dateOfBirth: string | null;
  genderEn: string;
  genderAr: string;
  joinedDate: string | null;
  positionEn: string;
  positionAr: string;
  className: string | null;
};

function formatDate(value: Date | string | null | undefined): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toISOString().slice(0, 10);
}

function genderLabel(gender: string | null | undefined): {
  en: string;
  ar: string;
} {
  if (!gender) return { en: '—', ar: '—' };
  return {
    en: gender.replace(/_/g, ' ').toLowerCase(),
    ar: GENDER_AR[gender] ?? '—',
  };
}

function templateNumbers<T extends { widthMm?: unknown; heightMm?: unknown }>(
  row: T,
) {
  return {
    ...row,
    widthMm: row.widthMm == null ? null : Number(row.widthMm),
    heightMm: row.heightMm == null ? null : Number(row.heightMm),
  };
}

@Injectable()
export class DocumentsService {
  constructor(
    private prisma: PrismaService,
    private storage: StorageService,
  ) {}

  // -------------------------------------------------------------------------
  // Tenant levels + metadata
  // -------------------------------------------------------------------------

  async tenantLevels(tenantId: string): Promise<string[]> {
    return this.prisma.withTenantRead(tenantId, async (tx) => {
      const [profile, grades, classes] = await Promise.all([
        tx.tenantAcademicProfile.findUnique({
          where: { tenantId },
          select: { levels: true },
        }),
        tx.tenantGrade.findMany({
          where: { tenantId },
          select: { level: true },
          distinct: ['level'],
        }),
        tx.schoolClass.findMany({
          where: { tenantId },
          select: { educationLevel: true },
          distinct: ['educationLevel'],
        }),
      ]);
      const levels: string[] = [];
      const add = (value: string | null | undefined) => {
        const key = value?.trim();
        if (key && !levels.includes(key)) levels.push(key);
      };
      profile?.levels?.forEach(add);
      grades.forEach((g) => add(g.level));
      classes.forEach((c) => add(c.educationLevel));
      return levels;
    });
  }

  async meta(tenantId: string) {
    const levels = await this.tenantLevels(tenantId);
    const tenant = await this.prisma.withTenantRead(tenantId, (tx) =>
      tx.tenant.findUnique({
        where: { id: tenantId },
        select: { name: true, nameAr: true },
      }),
    );
    return {
      levels,
      tenant: {
        name: tenant?.name ?? '',
        nameAr: tenant?.nameAr ?? tenant?.name ?? '',
      },
      placeholders: {
        STUDENT: [...placeholdersFor('STUDENT')],
        TEACHER: [...placeholdersFor('TEACHER')],
      },
      limits: {
        minMm: MIN_DOCUMENT_MM,
        maxMm: MAX_DOCUMENT_MM,
        defaultIdCardWidthMm: DEFAULT_ID_CARD_WIDTH_MM,
        defaultIdCardHeightMm: DEFAULT_ID_CARD_HEIGHT_MM,
      },
      pdf: { cmyk: true, arabicFont: hasArabicFont() },
    };
  }

  // -------------------------------------------------------------------------
  // Templates
  // -------------------------------------------------------------------------

  async listTemplates(
    tenantId: string,
    filters: {
      type?: string;
      audience?: string;
      levelId?: string;
      purposeId?: string;
    },
  ) {
    const where: Record<string, unknown> = { tenantId };
    if (filters.type) where.type = filters.type;
    if (filters.audience) where.audience = filters.audience;
    if (filters.levelId !== undefined) where.levelId = filters.levelId || null;
    if (filters.purposeId !== undefined)
      where.purposeId = filters.purposeId || null;
    const rows = await this.prisma.withTenantRead(tenantId, (tx) =>
      tx.documentTemplate.findMany({
        where: where as never,
        orderBy: [
          { type: 'asc' },
          { audience: 'asc' },
          { levelId: 'asc' },
          { purposeId: 'asc' },
        ],
      }),
    );
    return rows.map(templateNumbers);
  }

  private async validateTemplateKey(
    tenantId: string,
    dto: UpsertDocumentTemplateDto,
  ) {
    const levelId = dto.levelId?.trim() || null;
    const purposeId = dto.purposeId?.trim() || null;

    if (dto.type === 'ADMISSION' && dto.audience === 'TEACHER') {
      throw new BadRequestException(
        'Admission templates are for students only',
      );
    }
    if (dto.audience === 'STUDENT') {
      if (!levelId)
        throw new BadRequestException(
          'levelId is required for student templates',
        );
      const levels = await this.tenantLevels(tenantId);
      if (levels.length > 0 && !levels.includes(levelId)) {
        throw new BadRequestException(
          `Level "${levelId}" is not configured for this school`,
        );
      }
    } else if (levelId) {
      throw new BadRequestException(
        'Teacher templates must not have a levelId',
      );
    }

    if (dto.type === 'BONAFIDE') {
      if (!purposeId)
        throw new BadRequestException(
          'purposeId is required for bonafide templates',
        );
      const purpose = await this.prisma.withTenantRead(tenantId, (tx) =>
        tx.bonafidePurpose.findFirst({ where: { id: purposeId, tenantId } }),
      );
      if (!purpose)
        throw new BadRequestException(
          'Bonafide purpose not found for this school',
        );
      if (purpose.audience !== dto.audience) {
        throw new BadRequestException(
          'Bonafide purpose audience does not match the template audience',
        );
      }
    } else if (purposeId) {
      throw new BadRequestException(
        'purposeId is only valid for bonafide templates',
      );
    }

    const unknown = unknownPlaceholders(dto.audience, [dto.bodyEn, dto.bodyAr]);
    if (unknown.length > 0) {
      throw new BadRequestException(
        `Unknown placeholder(s): ${unknown.map((n) => `{{${n}}}`).join(', ')}`,
      );
    }

    const useDefaultSize = dto.useDefaultSize ?? true;
    if (dto.type === 'ID_CARD' && !useDefaultSize) {
      if (dto.widthMm == null || dto.heightMm == null) {
        throw new BadRequestException(
          'widthMm and heightMm are required when useDefaultSize is false',
        );
      }
      if (
        dto.widthMm < MIN_DOCUMENT_MM ||
        dto.widthMm > MAX_DOCUMENT_MM ||
        dto.heightMm < MIN_DOCUMENT_MM ||
        dto.heightMm > MAX_DOCUMENT_MM
      ) {
        throw new BadRequestException(
          `ID card size must be between ${MIN_DOCUMENT_MM} and ${MAX_DOCUMENT_MM} mm`,
        );
      }
    }
    return { levelId, purposeId, useDefaultSize };
  }

  async upsertTemplate(tenantId: string, dto: UpsertDocumentTemplateDto) {
    const { levelId, purposeId, useDefaultSize } =
      await this.validateTemplateKey(tenantId, dto);
    const data = {
      type: dto.type as never,
      audience: dto.audience as never,
      levelId,
      purposeId,
      textColor: dto.textColor.toUpperCase(),
      backgroundColor: dto.backgroundColor.toUpperCase(),
      bodyEn: dto.bodyEn,
      bodyAr: dto.bodyAr,
      reservePhoto: dto.reservePhoto,
      useDefaultSize,
      widthMm: useDefaultSize ? null : (dto.widthMm ?? null),
      heightMm: useDefaultSize ? null : (dto.heightMm ?? null),
    };
    return this.prisma.withTenant(tenantId, async (tx) => {
      const existing = await tx.documentTemplate.findFirst({
        where: {
          tenantId,
          type: dto.type as never,
          audience: dto.audience as never,
          levelId,
          purposeId,
        },
      });
      const row = existing
        ? await tx.documentTemplate.update({ where: { id: existing.id }, data })
        : await tx.documentTemplate.create({ data: { ...data, tenantId } });
      return templateNumbers(row);
    });
  }

  // -------------------------------------------------------------------------
  // Bonafide purposes
  // -------------------------------------------------------------------------

  async listPurposes(tenantId: string, audience?: string) {
    return this.prisma.withTenantRead(tenantId, (tx) =>
      tx.bonafidePurpose.findMany({
        where: {
          tenantId,
          ...(audience ? { audience: audience as never } : {}),
        },
        orderBy: [{ audience: 'asc' }, { nameEn: 'asc' }],
      }),
    );
  }

  async createPurpose(tenantId: string, dto: UpsertBonafidePurposeDto) {
    const nameEn = dto.nameEn.trim();
    return this.prisma.withTenant(tenantId, async (tx) => {
      const dup = await tx.bonafidePurpose.findFirst({
        where: {
          tenantId,
          audience: dto.audience as never,
          nameEn: { equals: nameEn, mode: 'insensitive' },
        },
        select: { id: true },
      });
      if (dup)
        throw new ConflictException(
          'A bonafide purpose with this English name already exists',
        );
      return tx.bonafidePurpose.create({
        data: {
          tenantId,
          nameEn,
          nameAr: dto.nameAr.trim(),
          audience: dto.audience as never,
          active: dto.active ?? true,
        },
      });
    });
  }

  async updatePurpose(
    tenantId: string,
    id: string,
    dto: PatchBonafidePurposeDto,
  ) {
    return this.prisma.withTenant(tenantId, async (tx) => {
      const existing = await tx.bonafidePurpose.findFirst({
        where: { id, tenantId },
      });
      if (!existing) throw new NotFoundException('Bonafide purpose not found');
      if (dto.nameEn) {
        const dup = await tx.bonafidePurpose.findFirst({
          where: {
            tenantId,
            audience: existing.audience,
            nameEn: { equals: dto.nameEn.trim(), mode: 'insensitive' },
            id: { not: id },
          },
          select: { id: true },
        });
        if (dup)
          throw new ConflictException(
            'A bonafide purpose with this English name already exists',
          );
      }
      return tx.bonafidePurpose.update({
        where: { id },
        data: {
          ...(dto.nameEn !== undefined ? { nameEn: dto.nameEn.trim() } : {}),
          ...(dto.nameAr !== undefined ? { nameAr: dto.nameAr.trim() } : {}),
          ...(dto.active !== undefined ? { active: dto.active } : {}),
        },
      });
    });
  }

  async deletePurpose(tenantId: string, id: string) {
    return this.prisma.withTenant(tenantId, async (tx) => {
      const existing = await tx.bonafidePurpose.findFirst({
        where: { id, tenantId },
      });
      if (!existing) throw new NotFoundException('Bonafide purpose not found');
      await tx.bonafidePurpose.delete({ where: { id } });
      return { id };
    });
  }

  // -------------------------------------------------------------------------
  // Person lookup + template resolution + rendering
  // -------------------------------------------------------------------------

  private async lookupStudent(
    tenantId: string,
    idNumber: string,
  ): Promise<DocumentPerson> {
    const student = await this.prisma.withTenantRead(tenantId, (tx) =>
      tx.student.findFirst({
        where: { tenantId, roleNumber: idNumber },
        include: {
          enrollments: {
            orderBy: { enrolledOn: 'desc' },
            take: 1,
            include: {
              schoolClass: {
                select: { className: true, educationLevel: true, grade: true },
              },
            },
          },
        },
      }),
    );
    if (!student)
      throw new NotFoundException('No student found with this ID number');

    const enrollmentClass = student.enrollments[0]?.schoolClass;
    const levelId = (student.educationLevel ??
      enrollmentClass?.educationLevel ??
      null) as string | null;
    const gradeNumber =
      student.grade ??
      (enrollmentClass
        ? (GRADE_ENUM_NUMBER[enrollmentClass.grade] ?? null)
        : null);

    let gradeEn = '';
    let gradeAr = '';
    if (levelId && gradeNumber != null) {
      const gradeRow = await this.prisma.withTenantRead(tenantId, (tx) =>
        tx.tenantGrade.findFirst({
          where: { tenantId, level: levelId, gradeNumber },
          select: { nameEn: true, nameAr: true },
        }),
      );
      gradeEn = gradeRow?.nameEn ?? '';
      gradeAr = gradeRow?.nameAr ?? '';
    }
    const levelLabel = levelId ? levelId.replace(/_/g, ' ').toLowerCase() : '';
    const levelGradeEn =
      [levelLabel, gradeEn || (gradeNumber != null ? String(gradeNumber) : '')]
        .filter(Boolean)
        .join(' · ') || '—';
    const levelGradeAr =
      [
        levelId ?? '',
        gradeAr || (gradeNumber != null ? String(gradeNumber) : ''),
      ]
        .filter(Boolean)
        .join(' · ') || '—';
    const gender = genderLabel(student.gender);

    return {
      audience: 'STUDENT',
      id: student.id,
      idNumber: student.roleNumber,
      fullName: [student.firstName, student.middleName, student.lastName]
        .filter(Boolean)
        .join(' '),
      photoUrl: student.photoUrl ?? null,
      levelId,
      gradeNumber,
      levelGradeEn,
      levelGradeAr,
      dateOfBirth: student.dateOfBirth ? formatDate(student.dateOfBirth) : null,
      genderEn: gender.en,
      genderAr: gender.ar,
      joinedDate: formatDate(student.admissionDate ?? student.createdAt),
      positionEn: '',
      positionAr: '',
      className: enrollmentClass?.className ?? null,
    };
  }

  private async lookupTeacher(
    tenantId: string,
    idNumber: string,
  ): Promise<DocumentPerson> {
    const teacher = await this.prisma.withTenantRead(tenantId, (tx) =>
      tx.teacher.findFirst({
        where: { tenantId, employeeNumber: idNumber },
        include: {
          user: {
            select: { firstName: true, lastName: true, avatarUrl: true },
          },
          department: { select: { name: true } },
        },
      }),
    );
    if (!teacher)
      throw new NotFoundException('No teacher found with this ID number');
    const position =
      teacher.specialization || teacher.department?.name || 'Teacher';
    const gender = genderLabel(teacher.gender);
    return {
      audience: 'TEACHER',
      id: teacher.id,
      idNumber: teacher.employeeNumber ?? '',
      fullName: [teacher.user.firstName, teacher.user.lastName]
        .filter(Boolean)
        .join(' '),
      photoUrl: teacher.user.avatarUrl ?? null,
      levelId: null,
      gradeNumber: null,
      levelGradeEn: position,
      levelGradeAr: position,
      dateOfBirth: teacher.dateOfBirth ? formatDate(teacher.dateOfBirth) : null,
      genderEn: gender.en,
      genderAr: gender.ar,
      joinedDate: formatDate(teacher.hireDate),
      positionEn: position,
      positionAr: position,
      className: null,
    };
  }

  async lookupPerson(
    tenantId: string,
    dto: LookupPersonDto,
  ): Promise<DocumentPerson> {
    const idNumber = dto.idNumber.trim();
    return dto.audience === 'TEACHER'
      ? this.lookupTeacher(tenantId, idNumber)
      : this.lookupStudent(tenantId, idNumber);
  }

  private async resolveTemplate(
    tenantId: string,
    type: DocumentType,
    audience: DocumentAudience,
    levelId: string | null,
    purposeId: string | null,
  ): Promise<{
    template: TemplateValues;
    id: string | null;
    isFallback: boolean;
  }> {
    const rows = await this.prisma.withTenantRead(tenantId, (tx) =>
      tx.documentTemplate.findMany({
        where: { tenantId, type: type as never, audience: audience as never },
      }),
    );

    const exact = rows.find(
      (row) =>
        (row.levelId ?? null) === (audience === 'STUDENT' ? levelId : null) &&
        (row.purposeId ?? null) === (type === 'BONAFIDE' ? purposeId : null),
    );
    const tenantDefault = rows.find(
      (row) =>
        (row.levelId ?? null) === null && (row.purposeId ?? null) === null,
    );
    const chosen = exact ?? tenantDefault;
    if (chosen) {
      return {
        id: chosen.id,
        isFallback: !exact,
        template: templateNumbers({
          textColor: chosen.textColor,
          backgroundColor: chosen.backgroundColor,
          bodyEn: chosen.bodyEn,
          bodyAr: chosen.bodyAr,
          reservePhoto: chosen.reservePhoto,
          useDefaultSize: chosen.useDefaultSize,
          widthMm: chosen.widthMm,
          heightMm: chosen.heightMm,
        }),
      };
    }
    return { id: null, isFallback: true, template: builtInTemplate(type) };
  }

  private async photoPathFor(photoUrl: string | null): Promise<string | null> {
    if (!photoUrl || !isStorageKey(photoUrl)) return null;
    try {
      return this.storage.getObjectPath(photoUrl);
    } catch {
      return null;
    }
  }

  async render(tenantId: string, dto: RenderDocumentDto) {
    const person = await this.lookupPerson(tenantId, dto);
    if (dto.type === 'ADMISSION' && person.audience === 'TEACHER') {
      throw new BadRequestException(
        'Admission documents are for students only',
      );
    }
    if (dto.type === 'BONAFIDE' && !dto.purposeId) {
      throw new BadRequestException(
        'purposeId is required for bonafide documents',
      );
    }

    let purpose: { id: string; nameEn: string; nameAr: string } | null = null;
    if (dto.type === 'BONAFIDE' && dto.purposeId) {
      purpose = await this.prisma.withTenantRead(tenantId, (tx) =>
        tx.bonafidePurpose.findFirst({
          where: { id: dto.purposeId, tenantId },
          select: { id: true, nameEn: true, nameAr: true },
        }),
      );
      if (!purpose) throw new NotFoundException('Bonafide purpose not found');
    }

    const tenant = await this.prisma.withTenantRead(tenantId, (tx) =>
      tx.tenant.findUnique({
        where: { id: tenantId },
        select: { name: true, nameAr: true },
      }),
    );
    const { template, id, isFallback } = await this.resolveTemplate(
      tenantId,
      dto.type,
      person.audience,
      person.levelId,
      purpose?.id ?? null,
    );
    const size = documentSizeMm(dto.type, template);
    const today = new Date().toISOString().slice(0, 10);
    const schoolName = tenant?.name ?? '';
    const schoolNameAr = tenant?.nameAr || schoolName;
    const effectiveLevelGradeEn =
      person.levelId || person.audience === 'TEACHER'
        ? person.levelGradeEn
        : '—';

    const enValues: Record<string, string> = {
      fullName: person.fullName,
      rollNumber: person.idNumber || '—',
      dateOfBirth: person.dateOfBirth ?? '—',
      gender: person.genderEn,
      levelGrade: effectiveLevelGradeEn,
      joinedDate: person.joinedDate ?? '—',
      schoolName,
      purpose: purpose?.nameEn ?? '',
      today,
      position: person.positionEn || '—',
    };
    const arValues: Record<string, string> = {
      fullName: person.fullName,
      rollNumber: person.idNumber || '—',
      dateOfBirth: person.dateOfBirth ?? '—',
      gender: person.genderAr,
      levelGrade: person.levelGradeAr,
      joinedDate: person.joinedDate ?? '—',
      schoolName: schoolNameAr,
      purpose: purpose?.nameAr ?? '',
      today,
      position: person.positionAr || '—',
    };

    return {
      template: {
        id,
        type: dto.type,
        audience: person.audience,
        levelId: person.levelId,
        purposeId: purpose?.id ?? null,
        ...template,
        isFallback,
        widthMm: size.widthMm,
        heightMm: size.heightMm,
        isA4: size.isA4,
      },
      titles: {
        en:
          dto.type === 'ID_CARD' && person.audience === 'TEACHER'
            ? 'Teacher ID Card'
            : TYPE_TITLES[dto.type].en,
        ar: TYPE_TITLES[dto.type].ar,
      },
      person,
      tenant: { name: schoolName, nameAr: schoolNameAr },
      purpose,
      rendered: {
        bodyEnHtml: renderTemplateHtml(template.bodyEn, enValues),
        bodyArHtml: renderTemplateHtml(template.bodyAr, arValues),
      },
      pdf: { cmyk: true, arabicFont: hasArabicFont() },
      today,
    };
  }

  async renderPdf(tenantId: string, dto: RenderDocumentDto) {
    const rendered = await this.render(tenantId, dto);
    const mode = dto.mode ?? 'cmyk';
    const person = rendered.person;
    const tenant = rendered.tenant;
    const purpose = rendered.purpose;
    const today = rendered.today;
    const values = {
      en: {
        fullName: person.fullName,
        rollNumber: person.idNumber || '—',
        dateOfBirth: person.dateOfBirth ?? '—',
        gender: person.genderEn,
        levelGrade: person.levelGradeEn,
        joinedDate: person.joinedDate ?? '—',
        schoolName: tenant.name,
        purpose: purpose?.nameEn ?? '',
        today,
        position: person.positionEn || '—',
      },
      ar: {
        fullName: person.fullName,
        rollNumber: person.idNumber || '—',
        dateOfBirth: person.dateOfBirth ?? '—',
        gender: person.genderAr,
        levelGrade: person.levelGradeAr,
        joinedDate: person.joinedDate ?? '—',
        schoolName: tenant.nameAr,
        purpose: purpose?.nameAr ?? '',
        today,
        position: person.positionAr || '—',
      },
    };
    const template = rendered.template;
    const photoPath = template.reservePhoto
      ? await this.photoPathFor(person.photoUrl)
      : null;
    const buffer = await renderDocumentPdf({
      type: template.type,
      widthMm: template.widthMm,
      heightMm: template.heightMm,
      isA4: template.isA4,
      textColor: template.textColor,
      backgroundColor: template.backgroundColor,
      reservePhoto: template.reservePhoto,
      schoolName: tenant.name,
      schoolNameAr: tenant.nameAr,
      titleEn: rendered.titles.en,
      titleAr: rendered.titles.ar,
      bodyEn: renderTemplatePlain(template.bodyEn, values.en),
      bodyAr: renderTemplatePlain(template.bodyAr, values.ar),
      photoPath,
      mode,
      today,
    });
    return {
      buffer,
      filename: `${dto.type.toLowerCase()}-${person.idNumber || 'document'}-${mode}.pdf`,
      colorMode: mode,
      arabicFont: findArabicFont() !== null,
    };
  }
}
