import { CURRENCY_CATALOGUE } from './platform-currency-catalogue';
import {
  MARKETS,
  marketByIso,
  marketDefaults,
  marketsOfCurrency,
} from './platform-markets';

const ISO_CODES = [
  'DZ',
  'AO',
  'BJ',
  'BW',
  'BF',
  'BI',
  'CV',
  'CM',
  'CF',
  'TD',
  'KM',
  'CG',
  'CD',
  'CI',
  'DJ',
  'EG',
  'GQ',
  'ER',
  'SZ',
  'ET',
  'GA',
  'GM',
  'GH',
  'GN',
  'GW',
  'KE',
  'LS',
  'LR',
  'LY',
  'MG',
  'MW',
  'ML',
  'MR',
  'MU',
  'MA',
  'MZ',
  'NA',
  'NE',
  'NG',
  'RW',
  'ST',
  'SN',
  'SC',
  'SL',
  'SO',
  'ZA',
  'SS',
  'SD',
  'TZ',
  'TG',
  'TN',
  'UG',
  'ZM',
  'ZW',
  'SA',
  'AE',
  'QA',
  'KW',
  'BH',
  'OM',
];

describe('MARKETS', () => {
  it('covers the markets the platform sells into', () => {
    expect(MARKETS.map((market) => market.iso)).toEqual(ISO_CODES);
  });

  it('gives every market a phone code, a timezone, and names in both languages', () => {
    for (const market of MARKETS) {
      expect(market.country.en.length).toBeGreaterThan(0);
      expect(market.country.ar.length).toBeGreaterThan(0);
      expect(market.phoneCode).toMatch(/^\+\d{1,4}$/);
      expect(market.timezone).toMatch(
        /^[A-Za-z]+(?:\/[A-Za-z0-9_+\-]+)+$/,
      );
      expect(market.currency.code).toMatch(/^[A-Z]{3}$/);
      expect(market.currency.en.length).toBeGreaterThan(0);
      expect(market.currency.ar.length).toBeGreaterThan(0);
    }
  });

  it('never repeats a country code', () => {
    const codes = MARKETS.map((market) => market.iso);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('bills each market in its own currency', () => {
    expect(marketByIso('SA')?.currency.code).toBe('SAR');
    expect(marketByIso('AE')?.currency.code).toBe('AED');
    expect(marketByIso('KW')?.currency.code).toBe('KWD');
    expect(marketByIso('SD')?.currency.code).toBe('SDG');
    expect(marketByIso('NG')?.currency.code).toBe('NGN');
  });

  it('gives every market currency a catalogue entry with the same name', () => {
    // The currency catalogue owns the rate; the market table owns the name.
    // They are two copies of one fact, so this keeps them from drifting.
    for (const market of MARKETS) {
      const currency = CURRENCY_CATALOGUE.find(
        (entry) => entry.code === market.currency.code,
      );
      expect(currency).toBeDefined();
      expect(currency?.name).toBe(market.currency.en);
    }
  });

  it('knows which markets share a currency', () => {
    expect(marketsOfCurrency('XOF').map((market) => market.iso).sort()).toEqual([
      'BF',
      'BJ',
      'CI',
      'GW',
      'ML',
      'NE',
      'SN',
      'TG',
    ]);
    expect(marketsOfCurrency('XAF').map((market) => market.iso).sort()).toEqual([
      'CF',
      'CG',
      'CM',
      'GA',
      'GQ',
      'TD',
    ]);
    expect(marketsOfCurrency('SAR').map((market) => market.iso)).toEqual(['SA']);
  });

  it('derives the currency and timezone from the country', () => {
    expect(marketDefaults('SA')).toEqual({
      currency: 'SAR',
      timezone: 'Asia/Riyadh',
    });
    expect(marketDefaults('sd')).toEqual({
      currency: 'SDG',
      timezone: 'Africa/Khartoum',
    });
  });

  it('falls back to a safe default for an unknown country', () => {
    expect(marketDefaults('ZZ')).toEqual({ currency: 'USD', timezone: 'UTC' });
  });
});
