import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { PlatformActor } from './platform-tenants.service';

/** Six months from now: the default life of a partner coupon. */
function couponExpiry(from: Date = new Date()): Date {
  const expiry = new Date(from);
  expiry.setMonth(expiry.getMonth() + 6);
  return expiry;
}

export type PlatformAuditQuery = {
  tenantId?: string;
  actorId?: string;
  action?: string;
  page?: number;
  limit?: number;
};

export type CreateAnnouncementInput = {
  title: string;
  body: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  isActive?: boolean;
};

export type UpdateAnnouncementInput = {
  title?: string;
  body?: string;
  severity?: 'INFO' | 'WARNING' | 'CRITICAL';
  isActive?: boolean;
};

const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 25;

/**
 * Platform audit trail and broadcast announcements. Both are cross-tenant
 * surfaces, so they read and write outside any tenant transaction.
 */
@Injectable()
export class PlatformOpsService {
  constructor(private prisma: PrismaService) {}

  async listAudit(query: PlatformAuditQuery) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(
      MAX_PAGE_SIZE,
      Math.max(1, Number(query.limit) || DEFAULT_PAGE_SIZE),
    );

    const where: Record<string, unknown> = {};
    if (query.tenantId) where.tenantId = query.tenantId;
    if (query.actorId) where.actorId = query.actorId;
    if (query.action?.trim()) {
      where.action = { contains: query.action.trim(), mode: 'insensitive' };
    }

    const [rows, total] = await Promise.all([
      this.prisma.platformAuditLog.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.platformAuditLog.count({ where }),
    ]);

    const tenantIds = [
      ...new Set(rows.map((row) => row.tenantId).filter(Boolean)),
    ] as string[];
    const actorIds = [
      ...new Set(rows.map((row) => row.actorId).filter(Boolean)),
    ] as string[];

    const [tenants, actors] = await Promise.all([
      tenantIds.length
        ? this.prisma.tenant.findMany({
            where: { id: { in: tenantIds } },
            select: { id: true, name: true },
          })
        : Promise.resolve([]),
      actorIds.length
        ? this.prisma.platformAdmin.findMany({
            where: { id: { in: actorIds } },
            select: {
              id: true,
              user: {
                select: { firstName: true, lastName: true, email: true },
              },
            },
          })
        : Promise.resolve([]),
    ]);

    const tenantNames = new Map<string, string>(
      tenants.map((tenant) => [tenant.id, tenant.name] as [string, string]),
    );
    const actorNames = new Map<string, string>(
      actors.map((actor) => {
        const name =
          [actor.user.firstName, actor.user.lastName]
            .filter(Boolean)
            .join(' ') || actor.user.email;
        return [actor.id, name] as [string, string];
      }),
    );

    return {
      items: rows.map((row) => ({
        id: row.id,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        tenantId: row.tenantId,
        tenantName: row.tenantId
          ? (tenantNames.get(row.tenantId) ?? null)
          : null,
        actorId: row.actorId,
        actorName: row.actorId ? (actorNames.get(row.actorId) ?? null) : null,
        ipAddress: row.ipAddress,
        createdAt: row.createdAt,
        oldValues: row.oldValues,
        newValues: row.newValues,
      })),
      total,
      page,
      limit,
      pageCount: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async listAnnouncements() {
    const rows = await this.prisma.platformAnnouncement.findMany({
      orderBy: { publishedAt: 'desc' },
      include: {
        createdBy: {
          select: {
            id: true,
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      body: row.body,
      severity: row.severity,
      isActive: row.isActive,
      publishedAt: row.publishedAt,
      createdAt: row.createdAt,
      author: row.createdBy
        ? [row.createdBy.user.firstName, row.createdBy.user.lastName]
            .filter(Boolean)
            .join(' ') || row.createdBy.user.email
        : null,
    }));
  }

  async createAnnouncement(
    input: CreateAnnouncementInput,
    actor: PlatformActor,
  ) {
    if (actor.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('This action requires super admin access');
    }
    if (!input.title?.trim() || !input.body?.trim()) {
      throw new BadRequestException('A title and a body are required');
    }

    const announcement = await this.prisma.platformAnnouncement.create({
      data: {
        title: input.title.trim(),
        body: input.body.trim(),
        severity: input.severity ?? 'INFO',
        isActive: input.isActive ?? true,
        createdById: actor.id,
      },
    });

    await this.prisma.platformAuditLog.create({
      data: {
        actorId: actor.id,
        action: 'announcement.created',
        entityType: 'platform_announcement',
        entityId: announcement.id,
        newValues: {
          title: announcement.title,
          severity: announcement.severity,
          isActive: announcement.isActive,
        },
        ipAddress: actor.ip,
        userAgent: actor.userAgent?.slice(0, 255),
      },
    });

    return announcement;
  }

  async updateAnnouncement(
    id: string,
    input: UpdateAnnouncementInput,
    actor: PlatformActor,
  ) {
    if (actor.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('This action requires super admin access');
    }

    const existing = await this.prisma.platformAnnouncement.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Announcement not found');

    const data: Record<string, unknown> = {};
    if (input.title !== undefined) data.title = input.title.trim();
    if (input.body !== undefined) data.body = input.body.trim();
    if (input.severity !== undefined) data.severity = input.severity;
    if (input.isActive !== undefined) data.isActive = input.isActive;

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('Nothing to update');
    }

    const announcement = await this.prisma.platformAnnouncement.update({
      where: { id },
      data,
    });

    await this.prisma.platformAuditLog.create({
      data: {
        actorId: actor.id,
        action: 'announcement.updated',
        entityType: 'platform_announcement',
        entityId: id,
        oldValues: {
          title: existing.title,
          severity: existing.severity,
          isActive: existing.isActive,
        },
        newValues: {
          title: announcement.title,
          severity: announcement.severity,
          isActive: announcement.isActive,
        },
        ipAddress: actor.ip,
        userAgent: actor.userAgent?.slice(0, 255),
      },
    });

    return announcement;
  }

  // ---- Coupons ----
  async listCoupons() {
    const rows = await this.prisma.platformCoupon.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        plan: { select: { id: true, name: true, code: true } },
        partner: {
          select: {
            id: true,
            name: true,
            region: true,
            contactEmail: true,
            contactPhone: true,
            payoutReference: true,
            notes: true,
            status: true,
            schoolsCount: true,
          },
        },
      },
    });
    return rows.map((r) => ({
      id: r.id,
      code: r.code,
      kind: r.kind === 'PERCENT' ? 'percent' : 'fixed',
      value: Number(r.value),
      scope: r.scope,
      scopeLabel: r.scopeLabel,
      planId: r.planId,
      planName: r.plan?.name ?? null,
      partnerId: r.partnerId,
      partnerName: r.partner?.name ?? null,
      partnerRegion: r.partner?.region ?? null,
      partnerContactEmail: r.partner?.contactEmail ?? null,
      partnerContactPhone: r.partner?.contactPhone ?? null,
      partnerPayoutReference: r.partner?.payoutReference ?? null,
      partnerNotes: r.partner?.notes ?? null,
      partnerStatus:
        r.partner?.status === 'ACTIVE'
          ? 'active'
          : r.partner
            ? 'inactive'
            : null,
      partnerSchoolsCount: r.partner?.schoolsCount ?? 0,
      partnerCommissionPercent: r.partnerCommissionPercent
        ? Number(r.partnerCommissionPercent)
        : null,
      region: r.region,
      status:
        r.status === 'ACTIVE'
          ? r.expiresAt && r.expiresAt.getTime() < Date.now()
            ? 'expired'
            : 'active'
          : r.status === 'PAUSED'
            ? 'paused'
            : 'expired',
      redemptions: r.redemptions,
      maxRedemptions: r.maxRedemptions,
      expiresAt: r.expiresAt,
      createdAt: r.createdAt,
    }));
  }

  async createCoupon(input: any, actor: PlatformActor) {
    if (actor.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('This action requires super admin access');
    }

    let partnerId: string | null = input.partnerId ?? null;
    if (input.partnerName?.trim()) {
      const partner = await this.prisma.platformPartner.create({
        data: {
          name: input.partnerName.trim(),
          region: input.partnerRegion ?? null,
          contactEmail: input.partnerContactEmail ?? null,
          contactPhone: input.partnerContactPhone ?? null,
          payoutReference: input.partnerPayoutReference ?? null,
          notes: input.partnerNotes ?? null,
          createdById: actor.id,
        },
      });
      partnerId = partner.id;
    } else if (
      partnerId &&
      (input.partnerRegion !== undefined ||
        input.partnerContactEmail !== undefined ||
        input.partnerContactPhone !== undefined ||
        input.partnerPayoutReference !== undefined ||
        input.partnerNotes !== undefined)
    ) {
      await this.prisma.platformPartner.update({
        where: { id: partnerId },
        data: {
          ...(input.partnerRegion !== undefined
            ? { region: input.partnerRegion }
            : {}),
          ...(input.partnerContactEmail !== undefined
            ? { contactEmail: input.partnerContactEmail }
            : {}),
          ...(input.partnerContactPhone !== undefined
            ? { contactPhone: input.partnerContactPhone }
            : {}),
          ...(input.partnerPayoutReference !== undefined
            ? { payoutReference: input.partnerPayoutReference }
            : {}),
          ...(input.partnerNotes !== undefined
            ? { notes: input.partnerNotes }
            : {}),
        },
      });
    }

    const coupon = await this.prisma.platformCoupon.create({
      data: {
        code: input.code.trim().toUpperCase(),
        kind: input.kind === 'percent' ? 'PERCENT' : 'FIXED',
        value: input.value,
        scope: input.scope,
        scopeLabel: input.scopeLabel?.trim() ?? null,
        planId: input.planId ?? null,
        partnerId,
        partnerCommissionPercent: input.partnerCommissionPercent ?? null,
        region: input.region ?? null,
        maxRedemptions: input.maxRedemptions ?? null,
        // Partner coupons expire on their own after six months; an explicit
        // date from the caller overrides that default.
        expiresAt: input.expiresAt ?? couponExpiry(),
        status: input.isActive === false ? 'PAUSED' : 'ACTIVE',
        createdById: actor.id,
      },
    });
    await this.prisma.platformAuditLog.create({
      data: {
        actorId: actor.id,
        action: 'coupon.created',
        entityType: 'platform_coupon',
        entityId: coupon.id,
        newValues: {
          code: coupon.code,
          kind: coupon.kind,
          value: Number(coupon.value),
        },
        ipAddress: actor.ip,
        userAgent: actor.userAgent?.slice(0, 255),
      },
    });
    return coupon;
  }

  async updateCoupon(id: string, input: any, actor: PlatformActor) {
    if (actor.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('This action requires super admin access');
    }
    const existing = await this.prisma.platformCoupon.findUnique({
      where: { id },
      include: { partner: true },
    });
    if (!existing) throw new NotFoundException('Coupon not found');
    const data: Record<string, unknown> = {};
    if (input.code !== undefined) data.code = input.code.trim().toUpperCase();
    if (input.scopeLabel !== undefined)
      data.scopeLabel = input.scopeLabel?.trim() ?? null;
    if (input.value !== undefined) data.value = input.value;
    if (input.scope !== undefined) data.scope = input.scope;
    if (input.planId !== undefined) data.planId = input.planId;
    if (input.partnerId !== undefined) data.partnerId = input.partnerId;
    if (input.partnerCommissionPercent !== undefined)
      data.partnerCommissionPercent = input.partnerCommissionPercent;
    if (input.region !== undefined) data.region = input.region;
    if (input.maxRedemptions !== undefined)
      data.maxRedemptions = input.maxRedemptions;
    if (input.expiresAt !== undefined) data.expiresAt = input.expiresAt;
    if (input.isActive !== undefined) {
      data.status = input.isActive ? 'ACTIVE' : 'PAUSED';
    }

    // Partner/person details: update the linked partner, or create one when the
    // coupon has none yet and a name is supplied.
    const hasPartnerDetails =
      input.partnerName !== undefined ||
      input.partnerRegion !== undefined ||
      input.partnerContactEmail !== undefined ||
      input.partnerContactPhone !== undefined ||
      input.partnerPayoutReference !== undefined ||
      input.partnerNotes !== undefined;

    if (hasPartnerDetails) {
      const partnerData: Record<string, unknown> = {};
      if (input.partnerName !== undefined)
        partnerData.name = input.partnerName.trim();
      if (input.partnerRegion !== undefined)
        partnerData.region = input.partnerRegion;
      if (input.partnerContactEmail !== undefined)
        partnerData.contactEmail = input.partnerContactEmail;
      if (input.partnerContactPhone !== undefined)
        partnerData.contactPhone = input.partnerContactPhone;
      if (input.partnerPayoutReference !== undefined)
        partnerData.payoutReference = input.partnerPayoutReference;
      if (input.partnerNotes !== undefined)
        partnerData.notes = input.partnerNotes;

      if (existing.partnerId) {
        if (Object.keys(partnerData).length > 0) {
          await this.prisma.platformPartner.update({
            where: { id: existing.partnerId },
            data: partnerData,
          });
        }
      } else if (input.partnerName?.trim()) {
        const partner = await this.prisma.platformPartner.create({
          data: {
            name: input.partnerName.trim(),
            region: input.partnerRegion ?? null,
            contactEmail: input.partnerContactEmail ?? null,
            contactPhone: input.partnerContactPhone ?? null,
            payoutReference: input.partnerPayoutReference ?? null,
            notes: input.partnerNotes ?? null,
            createdById: actor.id,
          },
        });
        data.partnerId = partner.id;
      }
    }

    if (Object.keys(data).length === 0)
      throw new BadRequestException('Nothing to update');
    const coupon = await this.prisma.platformCoupon.update({
      where: { id },
      data,
    });
    await this.prisma.platformAuditLog.create({
      data: {
        actorId: actor.id,
        action: 'coupon.updated',
        entityType: 'platform_coupon',
        entityId: id,
        oldValues: { code: existing.code },
        newValues: data as any,
        ipAddress: actor.ip,
        userAgent: actor.userAgent?.slice(0, 255),
      },
    });
    return coupon;
  }

  async deleteCoupon(id: string, actor: PlatformActor) {
    if (actor.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('This action requires super admin access');
    }
    const existing = await this.prisma.platformCoupon.findUnique({
      where: { id },
      include: { partner: true },
    });
    if (!existing) throw new NotFoundException('Coupon not found');

    const referenced =
      existing.redemptions > 0 || (existing.partner?.schoolsCount ?? 0) > 0;

    if (referenced) {
      await this.prisma.platformCoupon.update({
        where: { id },
        data: { status: 'PAUSED' },
      });
      if (existing.partnerId) {
        await this.prisma.platformPartner.update({
          where: { id: existing.partnerId },
          data: { status: 'INACTIVE' },
        });
      }
      await this.prisma.platformAuditLog.create({
        data: {
          actorId: actor.id,
          action: 'coupon.archived',
          entityType: 'platform_coupon',
          entityId: id,
          oldValues: { code: existing.code },
          newValues: { status: 'PAUSED' },
          ipAddress: actor.ip,
          userAgent: actor.userAgent?.slice(0, 255),
        },
      });
      return { id, archived: true };
    }

    await this.prisma.platformCoupon.delete({ where: { id } });
    await this.prisma.platformAuditLog.create({
      data: {
        actorId: actor.id,
        action: 'coupon.deleted',
        entityType: 'platform_coupon',
        entityId: id,
        oldValues: { code: existing.code },
        ipAddress: actor.ip,
        userAgent: actor.userAgent?.slice(0, 255),
      },
    });
    return { id, archived: false };
  }

  // ---- Partners ----
  async listPartners() {
    const rows = await this.prisma.platformPartner.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      region: r.region,
      contactEmail: r.contactEmail,
      contactPhone: r.contactPhone,
      payoutReference: r.payoutReference,
      notes: r.notes,
      status: r.status === 'ACTIVE' ? 'active' : 'inactive',
      schoolsCount: r.schoolsCount,
      createdAt: r.createdAt,
    }));
  }

  async createPartner(input: any, actor: PlatformActor) {
    if (actor.role !== 'SUPER_ADMIN')
      throw new ForbiddenException('This action requires super admin access');
    const partner = await this.prisma.platformPartner.create({
      data: {
        name: input.name.trim(),
        region: input.region ?? null,
        contactEmail: input.contactEmail ?? null,
        contactPhone: input.contactPhone ?? null,
        payoutReference: input.payoutReference ?? null,
        notes: input.notes ?? null,
        createdById: actor.id,
      },
    });
    await this.prisma.platformAuditLog.create({
      data: {
        actorId: actor.id,
        action: 'partner.created',
        entityType: 'platform_partner',
        entityId: partner.id,
        newValues: { name: partner.name },
        ipAddress: actor.ip,
        userAgent: actor.userAgent?.slice(0, 255),
      },
    });
    return partner;
  }

  async updatePartner(id: string, input: any, actor: PlatformActor) {
    if (actor.role !== 'SUPER_ADMIN')
      throw new ForbiddenException('This action requires super admin access');
    const existing = await this.prisma.platformPartner.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Partner not found');
    const data: Record<string, unknown> = {};
    if (input.name !== undefined) data.name = input.name.trim();
    if (input.region !== undefined) data.region = input.region;
    if (input.contactEmail !== undefined)
      data.contactEmail = input.contactEmail;
    if (input.contactPhone !== undefined)
      data.contactPhone = input.contactPhone;
    if (input.payoutReference !== undefined)
      data.payoutReference = input.payoutReference;
    if (input.notes !== undefined) data.notes = input.notes;
    if (input.status !== undefined)
      data.status = input.status === 'active' ? 'ACTIVE' : 'INACTIVE';
    if (input.schoolsCount !== undefined)
      data.schoolsCount = input.schoolsCount;
    if (Object.keys(data).length === 0)
      throw new BadRequestException('Nothing to update');
    const partner = await this.prisma.platformPartner.update({
      where: { id },
      data,
    });
    await this.prisma.platformAuditLog.create({
      data: {
        actorId: actor.id,
        action: 'partner.updated',
        entityType: 'platform_partner',
        entityId: id,
        ipAddress: actor.ip,
        userAgent: actor.userAgent?.slice(0, 255),
      },
    });
    return partner;
  }

  async deletePartner(id: string, actor: PlatformActor) {
    if (actor.role !== 'SUPER_ADMIN')
      throw new ForbiddenException('This action requires super admin access');
    const existing = await this.prisma.platformPartner.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Partner not found');
    await this.prisma.platformPartner.delete({ where: { id } });
    await this.prisma.platformAuditLog.create({
      data: {
        actorId: actor.id,
        action: 'partner.deleted',
        entityType: 'platform_partner',
        entityId: id,
        oldValues: { name: existing.name },
        ipAddress: actor.ip,
        userAgent: actor.userAgent?.slice(0, 255),
      },
    });
    return { id };
  }

  // ---- Rollouts ----
  async listRollouts() {
    const rows = await this.prisma.platformRollout.findMany({
      orderBy: { createdAt: 'desc' },
      include: { plan: { select: { id: true, name: true, code: true } } },
    });
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      status:
        r.status === 'PLANNED'
          ? 'planned'
          : r.status === 'IN_PROGRESS'
            ? 'in_progress'
            : r.status === 'COMPLETED'
              ? 'completed'
              : 'paused',
      targetAudience: r.targetAudience,
      region: r.region,
      planId: r.planId,
      planName: r.plan?.name ?? null,
      startsAt: r.startsAt,
      endsAt: r.endsAt,
      createdAt: r.createdAt,
    }));
  }

  async createRollout(input: any, actor: PlatformActor) {
    if (actor.role !== 'SUPER_ADMIN')
      throw new ForbiddenException('This action requires super admin access');
    const rollout = await this.prisma.platformRollout.create({
      data: {
        name: input.name.trim(),
        description: input.description ?? null,
        status: input.status
          ? input.status.toUpperCase().replace('-', '_')
          : 'PLANNED',
        targetAudience: input.targetAudience ?? 'all',
        region: input.region ?? null,
        planId: input.planId ?? null,
        startsAt: input.startsAt ?? null,
        endsAt: input.endsAt ?? null,
        createdById: actor.id,
      },
    });
    await this.prisma.platformAuditLog.create({
      data: {
        actorId: actor.id,
        action: 'rollout.created',
        entityType: 'platform_rollout',
        entityId: rollout.id,
        newValues: { name: rollout.name },
        ipAddress: actor.ip,
        userAgent: actor.userAgent?.slice(0, 255),
      },
    });
    return rollout;
  }

  async updateRollout(id: string, input: any, actor: PlatformActor) {
    if (actor.role !== 'SUPER_ADMIN')
      throw new ForbiddenException('This action requires super admin access');
    const existing = await this.prisma.platformRollout.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Rollout not found');
    const data: Record<string, unknown> = {};
    if (input.name !== undefined) data.name = input.name.trim();
    if (input.description !== undefined) data.description = input.description;
    if (input.status !== undefined)
      data.status = input.status.toUpperCase().replace('-', '_');
    if (input.targetAudience !== undefined)
      data.targetAudience = input.targetAudience;
    if (input.region !== undefined) data.region = input.region;
    if (input.planId !== undefined) data.planId = input.planId;
    if (input.startsAt !== undefined) data.startsAt = input.startsAt;
    if (input.endsAt !== undefined) data.endsAt = input.endsAt;
    if (Object.keys(data).length === 0)
      throw new BadRequestException('Nothing to update');
    const rollout = await this.prisma.platformRollout.update({
      where: { id },
      data,
    });
    await this.prisma.platformAuditLog.create({
      data: {
        actorId: actor.id,
        action: 'rollout.updated',
        entityType: 'platform_rollout',
        entityId: id,
        ipAddress: actor.ip,
        userAgent: actor.userAgent?.slice(0, 255),
      },
    });
    return rollout;
  }

  async deleteRollout(id: string, actor: PlatformActor) {
    if (actor.role !== 'SUPER_ADMIN')
      throw new ForbiddenException('This action requires super admin access');
    const existing = await this.prisma.platformRollout.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Rollout not found');
    await this.prisma.platformRollout.delete({ where: { id } });
    await this.prisma.platformAuditLog.create({
      data: {
        actorId: actor.id,
        action: 'rollout.deleted',
        entityType: 'platform_rollout',
        entityId: id,
        oldValues: { name: existing.name },
        ipAddress: actor.ip,
        userAgent: actor.userAgent?.slice(0, 255),
      },
    });
    return { id };
  }
}
