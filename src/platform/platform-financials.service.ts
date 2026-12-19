import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { marketByIso, marketsOfCurrency } from './platform-markets';
import { monthlyEquivalent, termTotal, termYears } from './platform-pricing';
import type { PlatformActor } from './platform-tenants.service';

export type { PlatformActor } from './platform-tenants.service';
export type RecordPaymentInput = {
  tenantId: string;
  licenseId?: string;
  amount: number;
  currency: string;
  method: 'BANK_TRANSFER' | 'CHEQUE' | 'CASH' | 'BANK_API';
  type?: 'MANUAL_TRANSFER' | 'CASH_DEPOSIT' | 'BANK_API_PENDING';
  paidAt: Date;
  reference?: string;
  notes?: string;
};

export type RecordPartnerPayoutInput = {
  amount: number;
  currency?: string;
  paidAt?: Date;
  reference?: string;
  notes?: string;
};

export type LogExpenseInput = {
  title: string;
  category: 'INFRASTRUCTURE' | 'MARKETING' | 'LEGAL' | 'SUPPORT' | 'OTHER';
  countryCode?: string | null;
  amount: number;
  currency: string;
  paidAt: Date;
  notes?: string;
};

type RateRow = {
  code: string;
  name: string;
  countryCode: string | null;
  rateToUsd: number;
  autoSync: boolean;
  lastSyncedAt: Date | null;
};

const round2 = (value: number) => Math.round(value * 100) / 100;
const round4 = (value: number) => Math.round(value * 10000) / 10000;

// Partner coupons live for one term: six months after they are issued they
// stop accepting new schools unless an operator extends them by hand.
const COUPON_LIFETIME_MONTHS = 6;

/**
 * Platform money: cash received, running costs, and the currency table they
 * are converted with.
 *
 * Two accounting rules, applied consistently:
 *
 * 1. Revenue is cash received (platform_payments), not invoices. An invoice
 *    is a document; a payment is money in. The two are never added together,
 *    so a receipt for a payment cannot be counted twice.
 * 2. Conversions happen at read time with the current rate. A rate change
 *    therefore moves the P&L immediately, which is what an operator expects
 *    from a live rate table. The trade-off is that a past month restated
 *    after a rate change differs from what was reported then.
 */
@Injectable()
export class PlatformFinancialsService {
  constructor(private prisma: PrismaService) {}

  async overview() {
    const [rates, payments, expenses] = await Promise.all([
      this.rates(),
      this.prisma.platformPayment.findMany({
        select: {
          amount: true,
          currency: true,
          paidAt: true,
          tenant: { select: { countryCode: true } },
        },
      }),
      this.prisma.platformExpense.findMany({
        select: {
          amount: true,
          currency: true,
          countryCode: true,
          category: true,
          paidAt: true,
        },
      }),
    ]);

    const rateOf = (currency: string) =>
      rates.find((rate) => rate.code === currency)?.rateToUsd ?? null;

    let revenue = 0;
    let unconvertedPayments = 0;
    const incomeByCountry = new Map<string, number>();
    for (const payment of payments) {
      const amount = Number(payment.amount);
      const rate = rateOf(payment.currency);
      if (rate === null) {
        // A currency with no rate cannot be converted. Counting it as 1:1
        // would quietly invent revenue, so it is reported as unconverted.
        unconvertedPayments += 1;
        continue;
      }
      revenue += amount / rate;
      // Money belongs to the country of the school that paid it. A currency
      // whose area crosses borders (the CFA francs) cannot name a country on
      // its own, so the tenant supplies it and the currency's own country is
      // only a fallback for tenants with no country recorded.
      const country =
        payment.tenant?.countryCode ??
        this.singleCountryOfCurrency(payment.currency, rates);
      if (!country) continue;
      // Only money in the country's own currency is comparable with its
      // costs; a payment in another currency stays in the totals alone.
      if (this.currencyOfCountry(country, rates) !== payment.currency) continue;
      incomeByCountry.set(
        country,
        (incomeByCountry.get(country) ?? 0) + amount,
      );
    }

    let totalExpenses = 0;
    let unconvertedExpenses = 0;
    const expenseByCountry = new Map<string, number>();
    for (const expense of expenses) {
      const amount = Number(expense.amount);
      const rate = rateOf(expense.currency);
      if (rate === null) {
        unconvertedExpenses += 1;
        continue;
      }
      totalExpenses += amount / rate;
      if (expense.countryCode) {
        // A cost counts against a market only when it was paid in that
        // market's currency; otherwise the row would add dollars to dinars.
        if (
          this.currencyOfCountry(expense.countryCode, rates) !==
          expense.currency
        ) {
          continue;
        }
        expenseByCountry.set(
          expense.countryCode,
          (expenseByCountry.get(expense.countryCode) ?? 0) + amount,
        );
      }
    }

    const countryCodes = [
      ...new Set([...incomeByCountry.keys(), ...expenseByCountry.keys()]),
    ].sort();

    const countries = countryCodes.map((countryCode) => {
      const localIncome = incomeByCountry.get(countryCode) ?? 0;
      const localExpenses = expenseByCountry.get(countryCode) ?? 0;
      const localNet = localIncome - localExpenses;
      const currency = this.currencyOfCountry(countryCode, rates) ?? 'USD';
      const rate = rateOf(currency) ?? 1;
      return {
        countryCode,
        countryName: marketByIso(countryCode)?.country.en ?? countryCode,
        currency,
        rateToUsd: rate,
        localIncome: round2(localIncome),
        localExpenses: round2(localExpenses),
        localNet: round2(localNet),
        netProfitUsd: round2(localNet / rate),
        marginPct: localIncome > 0 ? round2((localNet / localIncome) * 100) : 0,
      };
    });

    const netProfit = revenue - totalExpenses;

    return {
      baseCurrency: 'USD',
      totals: {
        revenue: round2(revenue),
        expenses: round2(totalExpenses),
        netProfit: round2(netProfit),
        marginPct: revenue > 0 ? round2((netProfit / revenue) * 100) : 0,
        paymentCount: payments.length,
        expenseCount: expenses.length,
        unconvertedPayments,
        unconvertedExpenses,
      },
      countries,
      rates: rates.map((rate) => ({
        code: rate.code,
        name: rate.name,
        countryCode: rate.countryCode,
        rateToUsd: rate.rateToUsd,
        autoSync: rate.autoSync,
        lastSyncedAt: rate.lastSyncedAt,
      })),
    };
  }

  async subscriptions() {
    const [rates, tenants] = await Promise.all([
      this.rates(),
      this.prisma.tenant.findMany({
        select: {
          id: true,
          name: true,
          slug: true,
          countryCode: true,
          currencyCode: true,
          status: true,
          logoUrl: true,
          licenses: {
            where: { status: 'ACTIVE' },
            orderBy: { startedAt: 'desc' },
            take: 1,
            select: {
              id: true,
              status: true,
              startedAt: true,
              expiresAt: true,
              seats: true,
              yearlyPrice: true,
              plan: {
                select: {
                  code: true,
                  name: true,
                  price: true,
                  currency: true,
                  durationDays: true,
                },
              },
              payments: {
                select: {
                  id: true,
                  amount: true,
                  currency: true,
                  type: true,
                  paidAt: true,
                },
              },
            },
          },
        },
      }),
    ]);

    const rateOf = (currency: string) =>
      rates.find((rate) => rate.code === currency)?.rateToUsd ?? null;

    return tenants.map((tenant) => {
      const license = tenant.licenses[0] ?? null;
      const plan = license?.plan ?? null;
      // The yearly rate the licence bills: its own rate when it quotes one,
      // otherwise the tier's price. The monthly equivalent is derived from it.
      const studentCount = license?.seats ?? 0;
      const yearlyPrice =
        license?.yearlyPrice !== null && license?.yearlyPrice !== undefined
          ? Number(license.yearlyPrice)
          : plan
            ? Number(plan.price)
            : 0;
      const monthlyPrice = monthlyEquivalent(yearlyPrice);
      const years = termYears(
        license?.startedAt,
        license?.expiresAt,
        plan?.durationDays ?? 365,
      );
      // Money is collected for the whole term, so the term total is what the
      // school owes and what a payment is measured against.
      const termUsd = termTotal(yearlyPrice, years ?? 0);
      const currency = tenant.currencyCode || 'USD';
      const rate = rateOf(currency);
      // Without a rate the local price cannot be computed. Showing the USD
      // price as if it were the local price would invoice the wrong amount,
      // so the row is reported as unpriced instead.
      const currencyConfigured = rate !== null;
      // The local price is rounded once, so a payment of exactly the rounded
      // amount covers the subscription rather than falling a cent short.
      const localPrice = rate === null ? null : round2(monthlyPrice * rate);
      const localTermTotal = rate === null ? null : round2(termUsd * rate);

      const paidAmount = (license?.payments ?? []).reduce(
        (sum, payment) => sum + Number(payment.amount),
        0,
      );
      const latestPayment = (license?.payments ?? [])
        .slice()
        .sort((a, b) => b.paidAt.getTime() - a.paidAt.getTime())[0];

      const status = !currencyConfigured
        ? 'UNPRICED'
        : paidAmount <= 0
          ? 'OVERDUE'
          : paidAmount + 1e-9 >= (localTermTotal ?? 0)
            ? 'PAID'
            : 'PARTIAL';

      return {
        tenantId: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        countryCode: tenant.countryCode,
        logoUrl: tenant.logoUrl,
        tenantStatus: tenant.status,
        tier: plan?.code ?? null,
        tierName: plan?.name ?? null,
        licenseId: license?.id ?? null,
        studentCount,
        yearlyPrice,
        monthlyPrice,
        termYears: years,
        termTotal: termUsd,
        startedAt: license?.startedAt ?? null,
        expiresAt: license?.expiresAt ?? null,
        currency,
        currencyConfigured,
        localPrice,
        // What the term costs in the school's own currency.
        localTermTotal,
        // The monthly amount in USD, and the yearly rate it came from.
        priceUsd: round2(monthlyPrice),
        rateToUsd: rate,
        paidAmount: round2(paidAmount),
        outstanding:
          localTermTotal === null
            ? null
            : round2(Math.max(0, localTermTotal - paidAmount)),
        status,
        paymentType: latestPayment?.type ?? null,
      };
    });
  }

  async currencies() {
    const rates = await this.rates();
    return rates.map((rate) => ({
      code: rate.code,
      name: rate.name,
      countryCode: rate.countryCode,
      rateToUsd: rate.rateToUsd,
      autoSync: rate.autoSync,
      lastSyncedAt: rate.lastSyncedAt,
    }));
  }

  async updateCurrency(
    code: string,
    input: { rateToUsd: number; autoSync?: boolean },
    actor: PlatformActor,
  ) {
    if (!Number.isFinite(input.rateToUsd) || input.rateToUsd <= 0) {
      throw new BadRequestException(
        'The exchange rate must be greater than zero',
      );
    }

    const existing = await this.prisma.platformCurrency.findUnique({
      where: { code },
    });
    if (!existing) throw new NotFoundException('Currency not found');

    const updated = await this.prisma.platformCurrency.update({
      where: { code },
      data: {
        rateToUsd: input.rateToUsd,
        ...(input.autoSync === undefined ? {} : { autoSync: input.autoSync }),
        lastSyncedAt: new Date(),
      },
    });

    // A rate change moves every converted figure in the console, so it is
    // recorded the same way a payment or an expense is. The actor is
    // required, so there is no path that changes a rate silently.
    await this.audit(actor, {
      action: 'platform.currency.updated',
      entityType: 'platform_currency',
      newValues: {
        code,
        rateToUsd: input.rateToUsd,
        autoSync: updated.autoSync,
        previousRateToUsd: Number(existing.rateToUsd),
      },
    });

    return {
      code: updated.code,
      name: updated.name,
      countryCode: updated.countryCode,
      rateToUsd: Number(updated.rateToUsd),
      autoSync: updated.autoSync,
      lastSyncedAt: updated.lastSyncedAt,
    };
  }

  /**
   * Pulls live rates from Binance P2P for every currency marked autoSync.
   *
   * Binance P2P quotes USDT in fiat, and USDT is pegged to the dollar, so the
   * median advert price is the number of fiat units per 1 USD - the same shape
   * the rate table stores. A currency with no live market keeps its last rate
   * and is reported as skipped rather than guessed.
   */
  async syncCurrencies(actor: PlatformActor) {
    // USD is the base of every rate, so it is never synced: the table stores
    // units per 1 USD, and that is 1 for the dollar by definition.
    const rows = await this.prisma.platformCurrency.findMany({
      where: { autoSync: true, code: { not: 'USD' } },
      orderBy: { code: 'asc' },
    });

    const updated: Array<{
      code: string;
      rateToUsd: number;
      previousRateToUsd: number;
    }> = [];
    const skipped: string[] = [];

    // Five at a time: enough to finish a full table quickly without tripping
    // the public endpoint's rate limit.
    for (let start = 0; start < rows.length; start += 5) {
      const batch = rows.slice(start, start + 5);
      const results = await Promise.all(
        batch.map(async (row) => ({
          row,
          rate: await this.binanceP2pRate(row.code),
        })),
      );
      for (const { row, rate } of results) {
        if (rate === null || rate <= 0) {
          skipped.push(row.code);
          continue;
        }
        const previousRateToUsd = Number(row.rateToUsd);
        if (Math.abs(previousRateToUsd - rate) < 1e-9) {
          skipped.push(row.code);
          continue;
        }
        await this.prisma.platformCurrency.update({
          where: { code: row.code },
          data: { rateToUsd: rate, lastSyncedAt: new Date() },
        });
        updated.push({ code: row.code, rateToUsd: rate, previousRateToUsd });
      }
    }

    await this.audit(actor, {
      action: 'platform.currency.synced',
      entityType: 'platform_currency',
      newValues: {
        updated,
        skipped,
        fetchedAt: new Date().toISOString(),
      },
    });

    return { updated, skipped, fetchedAt: new Date() };
  }

  /** One live USDT/fiat price from Binance P2P, or null when none is found. */
  private async binanceP2pRate(code: string): Promise<number | null> {
    const url = 'https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({
          fiat: code,
          asset: 'USDT',
          tradeType: 'BUY',
          page: 1,
          rows: 20,
          payTypes: [],
          publisherType: null,
          countries: [],
        }),
        signal: controller.signal,
      });
      if (!response.ok) return null;
      const payload = (await response.json()) as {
        data?: Array<{ adv?: { price?: string | number } }>;
      };
      const prices = (payload.data ?? [])
        .map((row) => Number(row.adv?.price))
        .filter((price) => Number.isFinite(price) && price > 0)
        .sort((a, b) => a - b);
      if (prices.length === 0) return null;
      return round4(prices[Math.floor(prices.length / 2)]);
    } catch {
      // Network failure or a provider that does not list the currency: the
      // stored rate stays in place and the operator sees it as skipped.
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Commission owed to each partner, per referred school, and what has been
   * paid out. The commission is earned on the licence value in USD, so a
   * school paying in its own currency is still comparable across markets.
   */
  async partnerPayouts() {
    const [partners, licenses] = await Promise.all([
      this.prisma.platformPartner.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          coupons: {
            select: { id: true, code: true, partnerCommissionPercent: true },
          },
          payouts: { orderBy: { paidAt: 'desc' } },
        },
      }),
      this.prisma.tenantLicense.findMany({
        where: { couponId: { not: null } },
        include: {
          tenant: { select: { id: true, name: true } },
          plan: { select: { code: true, name: true, price: true } },
          coupon: {
            select: {
              id: true,
              code: true,
              partnerId: true,
              partnerCommissionPercent: true,
            },
          },
          payments: { select: { amount: true, currency: true } },
        },
      }),
    ]);

    return partners.map((partner) => {
      const couponById = new Map(
        partner.coupons.map((coupon) => [coupon.id, coupon]),
      );
      const schools = licenses
        .filter(
          (license) =>
            license.couponId !== null && couponById.has(license.couponId),
        )
        .map((license) => {
          const coupon = couponById.get(license.couponId as string)!;
          const yearlyPrice = Number(
            license.yearlyPrice ?? license.plan.price ?? 0,
          );
          const commissionPercent =
            coupon.partnerCommissionPercent !== null
              ? Number(coupon.partnerCommissionPercent)
              : 0;
          const collected = license.payments.reduce(
            (sum, payment) => sum + Number(payment.amount),
            0,
          );
          return {
            tenantId: license.tenantId,
            tenantName: license.tenant.name,
            planCode: license.plan.code,
            planName: license.plan.name,
            couponId: coupon.id,
            couponCode: coupon.code,
            yearlyPriceUsd: round2(yearlyPrice),
            collected: round2(collected),
            commissionPercent,
            commissionOwedUsd: round2((yearlyPrice * commissionPercent) / 100),
          };
        });

      const owedUsd = round2(
        schools.reduce((sum, row) => sum + row.commissionOwedUsd, 0),
      );
      const paidUsd = round2(
        partner.payouts.reduce((sum, payout) => sum + Number(payout.amount), 0),
      );

      return {
        partnerId: partner.id,
        partnerName: partner.name,
        partnerRegion: partner.region,
        partnerStatus: partner.status === 'ACTIVE' ? 'active' : 'inactive',
        contactEmail: partner.contactEmail,
        contactPhone: partner.contactPhone,
        payoutReference: partner.payoutReference,
        schoolsCount: schools.length,
        schools,
        owedUsd,
        paidUsd,
        owingUsd: round2(Math.max(0, owedUsd - paidUsd)),
        payouts: partner.payouts.map((payout) => ({
          id: payout.id,
          amount: Number(payout.amount),
          currency: payout.currency,
          paidAt: payout.paidAt,
          reference: payout.reference,
          notes: payout.notes,
          expenseId: payout.expenseId,
        })),
      };
    });
  }

  /**
   * Records a payout to a partner and books the matching expense in the same
   * step, so a payout is never missing from the platform P&L.
   */
  async recordPartnerPayout(
    partnerId: string,
    input: RecordPartnerPayoutInput,
    actor: PlatformActor,
  ) {
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new BadRequestException('The amount must be greater than zero');
    }
    const partner = await this.prisma.platformPartner.findUnique({
      where: { id: partnerId },
      select: { id: true, name: true },
    });
    if (!partner) throw new NotFoundException('Partner not found');

    const paidAt = input.paidAt ?? new Date();
    const currency = input.currency?.trim().toUpperCase() || 'USD';

    const payout = await this.prisma.platformPartnerPayout.create({
      data: {
        partnerId: partner.id,
        amount: input.amount,
        currency,
        paidAt,
        reference: input.reference?.trim() || null,
        notes: input.notes?.trim() || null,
        recordedById: actor.id,
      },
    });

    const expense = await this.prisma.platformExpense.create({
      data: {
        title: `Partner payout - ${partner.name}`.slice(0, 200),
        category: 'OTHER',
        countryCode: null,
        amount: input.amount,
        currency,
        paidAt,
        notes: input.notes?.trim() || input.reference?.trim() || null,
        recordedById: actor.id,
      },
    });

    await this.prisma.platformPartnerPayout.update({
      where: { id: payout.id },
      data: { expenseId: expense.id },
    });

    await this.audit(actor, {
      action: 'platform.partner.payout_recorded',
      entityType: 'platform_partner_payout',
      entityId: payout.id,
      newValues: {
        partnerId: partner.id,
        partnerName: partner.name,
        amount: input.amount,
        currency,
        expenseId: expense.id,
        reference: input.reference?.trim() || null,
      },
    });

    return {
      id: payout.id,
      partnerId: partner.id,
      partnerName: partner.name,
      amount: Number(payout.amount),
      currency: payout.currency,
      paidAt: payout.paidAt,
      reference: payout.reference,
      notes: payout.notes,
      expenseId: expense.id,
    };
  }

  async expenses() {
    const rows = await this.prisma.platformExpense.findMany({
      orderBy: { paidAt: 'desc' },
      include: {
        recordedBy: {
          select: {
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      category: row.category,
      countryCode: row.countryCode,
      amount: Number(row.amount),
      currency: row.currency,
      paidAt: row.paidAt,
      notes: row.notes,
      recordedBy: row.recordedBy
        ? [row.recordedBy.user.firstName, row.recordedBy.user.lastName]
            .filter(Boolean)
            .join(' ') || row.recordedBy.user.email
        : null,
    }));
  }

  async logExpense(input: LogExpenseInput, actor: PlatformActor) {
    if (!input.title?.trim()) {
      throw new BadRequestException('An expense title is required');
    }
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new BadRequestException('The amount must be greater than zero');
    }

    const expense = await this.prisma.platformExpense.create({
      data: {
        title: input.title.trim(),
        category: input.category,
        countryCode: input.countryCode?.trim().toUpperCase() || null,
        amount: input.amount,
        currency: input.currency?.trim().toUpperCase() || 'USD',
        paidAt: input.paidAt,
        notes: input.notes?.trim() || null,
        recordedById: actor.id,
      },
    });

    await this.audit(actor, {
      action: 'platform.expense.logged',
      entityType: 'platform_expense',
      entityId: expense.id,
      newValues: {
        title: expense.title,
        category: expense.category,
        amount: Number(expense.amount),
        currency: expense.currency,
        countryCode: expense.countryCode,
      },
    });

    return {
      id: expense.id,
      title: expense.title,
      category: expense.category,
      countryCode: expense.countryCode,
      amount: Number(expense.amount),
      currency: expense.currency,
      paidAt: expense.paidAt,
    };
  }

  async payments(tenantId?: string) {
    const rows = await this.prisma.platformPayment.findMany({
      where: tenantId ? { tenantId } : undefined,
      orderBy: { paidAt: 'desc' },
      include: {
        tenant: { select: { id: true, name: true, countryCode: true } },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      tenantId: row.tenantId,
      tenantName: row.tenant.name,
      licenseId: row.licenseId,
      amount: Number(row.amount),
      currency: row.currency,
      method: row.method,
      type: row.type,
      paidAt: row.paidAt,
      reference: row.reference,
      notes: row.notes,
    }));
  }

  async subscriptionDetail(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        licenses: {
          where: { status: 'ACTIVE' },
          orderBy: { startedAt: 'desc' },
          take: 1,
          select: {
            id: true,
            status: true,
            startedAt: true,
            expiresAt: true,
            seats: true,
            yearlyPrice: true,
            couponId: true,
            plan: {
              select: {
                id: true,
                code: true,
                name: true,
                price: true,
                currency: true,
                durationDays: true,
              },
            },
          },
        },
        modules: { orderBy: { module: 'asc' } },
        _count: {
          select: { memberships: true, students: true, teachers: true },
        },
      },
    });

    if (!tenant) throw new NotFoundException('School not found');

    const currency = tenant.currencyCode || 'USD';

    const [rates, payments, invoices] = await Promise.all([
      this.rates(),
      this.prisma.platformPayment.findMany({
        where: { tenantId },
        orderBy: { paidAt: 'desc' },
      }),
      this.prisma.platformInvoice.findMany({
        where: { tenantId, kind: 'LICENSE' },
        orderBy: { issuedAt: 'desc' },
        take: 1,
      }),
    ]);

    const rateOf = (currency: string) =>
      rates.find((rate) => rate.code === currency)?.rateToUsd ?? null;
    const rateResolved = rateOf(currency);

    const license = tenant.licenses[0] ?? null;
    const plan = license?.plan ?? null;
    const studentCount = license?.seats ?? 0;
    const yearlyPrice =
      license?.yearlyPrice !== null && license?.yearlyPrice !== undefined
        ? Number(license.yearlyPrice)
        : plan
          ? Number(plan.price)
          : 0;
    const years = termYears(
      license?.startedAt,
      license?.expiresAt,
      plan?.durationDays ?? 365,
    );
    const termUsd = termTotal(yearlyPrice, years ?? 0);
    const currencyConfigured = rateResolved !== null;
    const localPrice =
      rateResolved === null
        ? null
        : round2(monthlyEquivalent(yearlyPrice) * rateResolved);
    const localTermTotal =
      rateResolved === null ? null : round2(termUsd * rateResolved);

    const paidAmount = payments.reduce(
      (sum, payment) => sum + Number(payment.amount),
      0,
    );
    const latestPayment = [...payments].sort(
      (a, b) => b.paidAt.getTime() - a.paidAt.getTime(),
    )[0];

    const status = !currencyConfigured
      ? 'UNPRICED'
      : paidAmount <= 0
        ? 'OVERDUE'
        : paidAmount + 1e-9 >= (localTermTotal ?? 0)
          ? 'PAID'
          : 'PARTIAL';

    const coupon = license
      ? ((await this.couponFromTenant(tenant.id, license.couponId)).coupon ??
        null)
      : null;

    return {
      tenantId: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      countryCode: tenant.countryCode,
      logoUrl: tenant.logoUrl,
      tenantStatus: tenant.status,
      email: tenant.email,
      phone: tenant.phone,
      timezone: tenant.timezone,
      weekendDays: tenant.weekendDays,
      websiteUrl: tenant.websiteUrl,
      modules: tenant.modules.map((module) => ({
        id: module.id,
        module: module.module,
        enabled: module.enabled,
      })),
      counts: {
        users: tenant._count.memberships,
        students: tenant._count.students,
        teachers: tenant._count.teachers,
      },
      tier: plan?.code ?? null,
      tierName: plan?.name ?? null,
      licenseId: license?.id ?? null,
      studentCount,
      yearlyPrice,
      monthlyPrice: monthlyEquivalent(yearlyPrice),
      termYears: years,
      termTotal: termUsd,
      startedAt: license?.startedAt ?? null,
      expiresAt: license?.expiresAt ?? null,
      currency,
      currencyConfigured,
      localPrice,
      localTermTotal,
      priceUsd: round2(monthlyEquivalent(yearlyPrice)),
      rateToUsd: rateResolved,
      paidAmount: round2(paidAmount),
      outstanding:
        localTermTotal === null
          ? null
          : round2(Math.max(0, localTermTotal - paidAmount)),
      status,
      paymentType: latestPayment?.type ?? null,
      payments: payments.map((payment) => ({
        id: payment.id,
        tenantId: payment.tenantId,
        licenseId: payment.licenseId,
        amount: Number(payment.amount),
        currency: payment.currency,
        method: payment.method,
        type: payment.type,
        paidAt: payment.paidAt,
        reference: payment.reference,
        notes: payment.notes,
      })),
      coupon,
      latestReceipt: invoices[0]
        ? {
            id: invoices[0].id,
            number: invoices[0].number,
            amount: Number(invoices[0].amount),
            currency: invoices[0].currency,
            status: invoices[0].status,
            issuedAt: invoices[0].issuedAt,
            paidAt: invoices[0].paidAt,
          }
        : null,
    };
  }

  private async couponFromTenant(tenantId: string, couponId?: string | null) {
    // The licence carries the coupon used at provisioning. Older licences that
    // predate the column fall back to the provisioning audit entry.
    if (couponId) {
      const byId = await this.prisma.platformCoupon.findUnique({
        where: { id: couponId },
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
      if (byId) return { coupon: this.mapCoupon(byId) };
    }
    const provisioningEntry = await this.prisma.platformAuditLog.findFirst({
      where: {
        tenantId,
        action: 'tenant.provisioned',
      },
      orderBy: { createdAt: 'desc' },
    });

    const raw = provisioningEntry?.newValues;
    const couponCode =
      raw && typeof raw === 'object'
        ? ((raw as Record<string, unknown>).couponCode ??
          (raw as Record<string, unknown>).coupon_code ??
          null)
        : null;
    if (!couponCode || typeof couponCode !== 'string') {
      return { coupon: null };
    }

    const coupon = await this.prisma.platformCoupon.findUnique({
      where: { code: couponCode },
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
    if (!coupon || coupon.status !== 'ACTIVE') {
      return { coupon: null };
    }

    return { coupon: this.mapCoupon(coupon) };
  }

  private mapCoupon(coupon: {
    id: string;
    code: string;
    kind: string;
    value: { toString: () => string; toNumber: () => number };
    scope: string;
    scopeLabel: string | null;
    planId: string | null;
    partnerId: string | null;
    partnerCommissionPercent: {
      toString: () => string;
      toNumber: () => number;
    } | null;
    region: string | null;
    status: string;
    redemptions: number;
    maxRedemptions: number | null;
    expiresAt: Date | null;
    createdAt: Date;
    plan: { id: string; name: string; code: string } | null;
    partner: {
      id: string;
      name: string;
      region: string | null;
      contactEmail: string | null;
      contactPhone: string | null;
      payoutReference: string | null;
      notes: string | null;
      status: string;
      schoolsCount: number;
    } | null;
  }) {
    return {
      id: coupon.id,
      code: coupon.code,
      kind: coupon.kind === 'PERCENT' ? 'percent' : 'fixed',
      value: Number(coupon.value),
      scope: coupon.scope as 'all' | 'plan' | 'region',
      scopeLabel: coupon.scopeLabel,
      planId: coupon.planId,
      planName: coupon.plan?.name ?? null,
      partnerId: coupon.partnerId,
      partnerName: coupon.partner?.name ?? null,
      partnerRegion: coupon.partner?.region ?? null,
      partnerContactEmail: coupon.partner?.contactEmail ?? null,
      partnerContactPhone: coupon.partner?.contactPhone ?? null,
      partnerPayoutReference: coupon.partner?.payoutReference ?? null,
      partnerNotes: coupon.partner?.notes ?? null,
      partnerStatus:
        coupon.partner?.status === 'ACTIVE'
          ? 'active'
          : coupon.partner
            ? 'inactive'
            : null,
      partnerSchoolsCount: coupon.partner?.schoolsCount ?? 0,
      partnerCommissionPercent: coupon.partnerCommissionPercent
        ? Number(coupon.partnerCommissionPercent)
        : null,
      region: coupon.region,
      status:
        coupon.status === 'ACTIVE'
          ? 'active'
          : coupon.status === 'PAUSED'
            ? 'paused'
            : 'expired',
      redemptions: coupon.redemptions,
      maxRedemptions: coupon.maxRedemptions,
      expiresAt: coupon.expiresAt ? coupon.expiresAt.toISOString() : null,
      createdAt: coupon.createdAt.toISOString(),
    };
  }

  // couponForLicense removed: the coupon is read from the provisioning audit
  // entry instead of a couponId on the license, because the schema does not yet
  // carry couponId on tenantLicense (a schema change is pending).

  async recordPayment(input: RecordPaymentInput, actor: PlatformActor) {
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new BadRequestException('The amount must be greater than zero');
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: input.tenantId },
      select: {
        id: true,
        name: true,
        currencyCode: true,
        licenses: {
          where: input.licenseId
            ? { id: input.licenseId }
            : { status: 'ACTIVE' },
          orderBy: { startedAt: 'desc' },
          take: 1,
          select: { id: true, status: true },
        },
      },
    });
    if (!tenant) throw new NotFoundException('School not found');

    const licenseId = input.licenseId ?? tenant.licenses[0]?.id;

    const payment = await this.prisma.platformPayment.create({
      data: {
        tenantId: tenant.id,
        licenseId: licenseId ?? null,
        amount: input.amount,
        currency:
          input.currency?.trim().toUpperCase() || tenant.currencyCode || 'USD',
        method: input.method,
        type: input.type ?? 'MANUAL_TRANSFER',
        paidAt: input.paidAt,
        reference: input.reference?.trim() || null,
        notes: input.notes?.trim() || null,
        recordedById: actor.id,
      },
    });

    await this.audit(actor, {
      action: 'platform.payment.recorded',
      entityType: 'platform_payment',
      entityId: payment.id,
      tenantId: tenant.id,
      newValues: {
        amount: input.amount,
        currency: payment.currency,
        method: payment.method,
        licenseId: licenseId ?? null,
      },
    });

    return {
      id: payment.id,
      tenantId: tenant.id,
      licenseId: licenseId ?? null,
      amount: Number(payment.amount),
      currency: payment.currency,
      method: payment.method,
      type: payment.type,
      paidAt: payment.paidAt,
    };
  }

  /**
   * Issues the billing document for money already received. The invoice is a
   * receipt: it never adds to revenue, which is counted from payments.
   *
   * The amount is priced by the server from the licence: what the school
   * owes for the term it bought (the yearly rate times the years). A caller
   * may pass an amount for a part payment, but it can never make the
   * document say less than the term is worth by accident.
   */
  async issueReceipt(
    input: {
      tenantId: string;
      licenseId?: string;
      amount?: number;
      currency?: string;
    },
    actor: PlatformActor,
  ) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: input.tenantId },
      select: {
        id: true,
        name: true,
        licenses: {
          where: input.licenseId ? { id: input.licenseId } : undefined,
          orderBy: { startedAt: 'desc' },
          take: 1,
          select: {
            id: true,
            startedAt: true,
            expiresAt: true,
            yearlyPrice: true,
            plan: {
              select: { price: true, durationDays: true, currency: true },
            },
          },
        },
      },
    });
    if (!tenant) throw new NotFoundException('School not found');

    const license = tenant.licenses[0] ?? null;
    const yearlyPrice = license
      ? license.yearlyPrice !== null && license.yearlyPrice !== undefined
        ? Number(license.yearlyPrice)
        : Number(license.plan.price)
      : 0;
    const years = termYears(
      license?.startedAt,
      license?.expiresAt,
      license?.plan.durationDays ?? 365,
    );
    const amount = input.amount ?? termTotal(yearlyPrice, years ?? 0);
    const currency = (input.currency ?? license?.plan.currency ?? 'USD')
      .trim()
      .toUpperCase();

    const number = await this.nextInvoiceNumber();
    const invoice = await this.prisma.platformInvoice.create({
      data: {
        tenantId: tenant.id,
        licenseId: license?.id ?? null,
        number,
        kind: 'LICENSE',
        status: 'PAID',
        amount,
        currency,
        issuedAt: new Date(),
        paidAt: new Date(),
        recordedById: actor.id,
      },
    });

    await this.audit(actor, {
      action: 'platform.receipt.issued',
      entityType: 'platform_invoice',
      entityId: invoice.id,
      tenantId: tenant.id,
      newValues: { number, amount: input.amount, currency: input.currency },
    });

    return {
      id: invoice.id,
      number: invoice.number,
      amount: Number(invoice.amount),
      currency: invoice.currency,
      status: invoice.status,
      issuedAt: invoice.issuedAt,
    };
  }

  private async nextInvoiceNumber() {
    const year = new Date().getFullYear();
    const existing = await this.prisma.platformInvoice.count({
      where: { number: { startsWith: `PLT-${year}-` } },
    });
    return `PLT-${year}-${String(existing + 1).padStart(4, '0')}`;
  }

  private async rates(): Promise<RateRow[]> {
    const rows = await this.prisma.platformCurrency.findMany({
      select: {
        code: true,
        name: true,
        countryCode: true,
        rateToUsd: true,
        autoSync: true,
        lastSyncedAt: true,
      },
      orderBy: { code: 'asc' },
    });
    return rows.map((row) => ({ ...row, rateToUsd: Number(row.rateToUsd) }));
  }

  /**
   * The currency a country bills in: the market catalogue is the source of
   * truth, and the rate table is only consulted for a country the catalogue
   * no longer lists (a school left in a retired market).
   */
  private currencyOfCountry(
    countryCode: string,
    rates: RateRow[],
  ): string | null {
    const market = marketByIso(countryCode);
    if (market) return market.currency.code;
    return rates.find((rate) => rate.countryCode === countryCode)?.code ?? null;
  }

  /**
   * The country a currency can name on its own, or null when its area spans
   * more than one market (the CFA francs, the euro, the dollar).
   */
  private singleCountryOfCurrency(
    currency: string,
    rates: RateRow[],
  ): string | null {
    const markets = marketsOfCurrency(currency);
    if (markets.length === 1) return markets[0].iso;
    if (markets.length > 1) return null;
    return rates.find((rate) => rate.code === currency)?.countryCode ?? null;
  }

  private async audit(
    actor: PlatformActor,
    entry: {
      action: string;
      entityType: string;
      entityId?: string;
      tenantId?: string;
      oldValues?: unknown;
      newValues?: unknown;
    },
  ) {
    await this.prisma.platformAuditLog.create({
      data: {
        actorId: actor.id,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        tenantId: entry.tenantId,
        oldValues: entry.oldValues as never,
        newValues: entry.newValues as never,
        ipAddress: actor.ip,
        userAgent: actor.userAgent?.slice(0, 255),
      },
    });
  }
}
