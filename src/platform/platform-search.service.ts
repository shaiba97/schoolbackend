import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type SearchResult = {
  category: 'school' | 'coupon' | 'inquiry';
  id: string;
  title: string;
  subtitle?: string;
  href: string;
};

@Injectable()
export class PlatformSearchService {
  constructor(private prisma: PrismaService) {}

  async search(q: string, limit = 8): Promise<{ items: SearchResult[] }> {
    const term = q.trim();
    if (!term) return { items: [] };

    const take = Math.min(limit, 20);

    const [tenants, coupons, inquiries] = await Promise.all([
      this.prisma.tenant.findMany({
        where: {
          OR: [
            { name: { contains: term, mode: 'insensitive' } },
            { nameAr: { contains: term, mode: 'insensitive' } },
            { slug: { contains: term, mode: 'insensitive' } },
            { email: { contains: term, mode: 'insensitive' } },
          ],
        },
        take,
        select: {
          id: true,
          name: true,
          nameAr: true,
          slug: true,
          status: true,
        },
      }),
      this.prisma.platformCoupon.findMany({
        where: {
          OR: [
            { code: { contains: term, mode: 'insensitive' } },
            { scopeLabel: { contains: term, mode: 'insensitive' } },
          ],
        },
        take,
        select: { id: true, code: true, status: true, scopeLabel: true },
      }),
      this.prisma.inquiry.findMany({
        where: {
          OR: [
            { fullName: { contains: term, mode: 'insensitive' } },
            { schoolName: { contains: term, mode: 'insensitive' } },
            { email: { contains: term, mode: 'insensitive' } },
            { subject: { contains: term, mode: 'insensitive' } },
          ],
        },
        take,
        select: { id: true, fullName: true, schoolName: true, status: true },
      }),
    ]);

    const items: SearchResult[] = [
      ...tenants.map((t) => ({
        category: 'school' as const,
        id: t.id,
        title: t.name,
        subtitle: t.nameAr || t.slug,
        href: `/tenants/${t.id}`,
      })),
      ...coupons.map((c) => ({
        category: 'coupon' as const,
        id: c.id,
        title: c.code,
        subtitle: c.scopeLabel || c.status,
        href: `/partner-coupons`,
      })),
      ...inquiries.map((i) => ({
        category: 'inquiry' as const,
        id: i.id,
        title: i.fullName,
        subtitle: i.schoolName || i.status,
        href: `/inquiries`,
      })),
    ];

    return { items: items.slice(0, limit) };
  }
}
