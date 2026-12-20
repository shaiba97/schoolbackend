import { MARKETS } from './platform-markets';
import {
  BASE_CURRENCY,
  CURRENCY_CATALOGUE,
  currencyByCode,
} from './platform-currency-catalogue';

describe('CURRENCY_CATALOGUE', () => {
  it('covers the base currency and every supported market', () => {
    expect(
      [...CURRENCY_CATALOGUE.map((currency) => currency.code)].sort(),
    ).toEqual([
      'AED',
      'AOA',
      'BHD',
      'BIF',
      'BWP',
      'CDF',
      'CVE',
      'DJF',
      'DZD',
      'EGP',
      'ERN',
      'ETB',
      'EUR',
      'GHS',
      'GMD',
      'GNF',
      'KES',
      'KMF',
      'KWD',
      'LRD',
      'LSL',
      'LYD',
      'MAD',
      'MGA',
      'MRU',
      'MUR',
      'MWK',
      'MZN',
      'NAD',
      'NGN',
      'OMR',
      'QAR',
      'RWF',
      'SAR',
      'SCR',
      'SDG',
      'SLE',
      'SOS',
      'SSP',
      'STN',
      'SZL',
      'TND',
      'TZS',
      'UGX',
      'USD',
      'XAF',
      'XOF',
      'ZAR',
      'ZMW',
      'ZWG',
    ]);
  });

  it('prices the base currency at one', () => {
    expect(currencyByCode(BASE_CURRENCY)?.defaultRateToUsd).toBe(1);
  });

  it('gives every currency a positive rate and a name', () => {
    for (const currency of CURRENCY_CATALOGUE) {
      expect(currency.defaultRateToUsd).toBeGreaterThan(0);
      expect(currency.name.length).toBeGreaterThan(0);
    }
  });

  it('gives every single-market currency a country', () => {
    // The base currency, the euro and the two CFA francs span more than one
    // market, so they carry no country of their own.
    const multiCountry = [BASE_CURRENCY, 'EUR', 'XOF', 'XAF'];
    for (const currency of CURRENCY_CATALOGUE) {
      if (multiCountry.includes(currency.code)) {
        expect(currency.countryCode).toBeNull();
        continue;
      }
      expect(currency.countryCode).toMatch(/^[A-Z]{2}$/);
    }
  });

  it('names exactly the currencies the markets bill in', () => {
    const marketCurrencies = new Set(
      MARKETS.map((market) => market.currency.code),
    );
    const otherCurrencies = CURRENCY_CATALOGUE.map(
      (currency) => currency.code,
    ).filter((code) => !marketCurrencies.has(code));
    // USD and EUR are the two currencies the platform can price in that no
    // market in the list bills in.
    expect(otherCurrencies.sort()).toEqual(['EUR', 'USD']);
  });

  it('never repeats a currency code', () => {
    const codes = CURRENCY_CATALOGUE.map((currency) => currency.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('matches the spec examples for the GCC currencies', () => {
    expect(currencyByCode('SAR')?.defaultRateToUsd).toBe(3.75);
    expect(currencyByCode('AED')?.defaultRateToUsd).toBeCloseTo(3.6725, 4);
    expect(currencyByCode('KWD')?.defaultRateToUsd).toBeCloseTo(0.307, 3);
  });
});
