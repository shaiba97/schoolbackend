export type CurrencyDefinition = {
  /** ISO 4217 code. */
  code: string;
  name: string;
  /**
   * The one country that bills in this currency, or null when the currency
   * area crosses borders (the euro, the two CFA francs, the US dollar). A
   * payment is attributed to its school's country, not to this field.
   */
  countryCode: string | null;
  symbol: string | null;
  /**
   * Units of this currency per 1 USD. A starting value, not a promise: the
   * console may override it, and the seeded rate is only the default a
   * fresh environment starts from.
   */
  defaultRateToUsd: number;
  /** Whether this currency may be synced from a live rate provider. */
  autoSync: boolean;
};

/**
 * The platform's supported currencies. USD is the base: every rate in the
 * table is "how many units of this currency for 1 USD".
 */
export const CURRENCY_CATALOGUE: CurrencyDefinition[] = [
  {
    code: 'USD',
    name: 'US Dollar',
    countryCode: null,
    symbol: '$',
    defaultRateToUsd: 1,
    autoSync: true,
  },
  {
    code: 'EUR',
    name: 'Euro',
    // The euro spans several countries, so it has no single market.
    countryCode: null,
    symbol: '€',
    defaultRateToUsd: 0.92,
    autoSync: true,
  },
  {
    code: 'AED',
    name: 'UAE dirham',
    countryCode: 'AE',
    symbol: 'د.إ',
    defaultRateToUsd: 3.6725,
    autoSync: true,
  },
  {
    code: 'AOA',
    name: 'Angolan kwanza',
    countryCode: 'AO',
    symbol: 'Kz',
    defaultRateToUsd: 920,
    autoSync: true,
  },
  {
    code: 'BHD',
    name: 'Bahraini dinar',
    countryCode: 'BH',
    symbol: '.د.ب',
    defaultRateToUsd: 0.377,
    autoSync: true,
  },
  {
    code: 'BIF',
    name: 'Burundian franc',
    countryCode: 'BI',
    symbol: 'FBu',
    defaultRateToUsd: 2870,
    autoSync: true,
  },
  {
    code: 'BWP',
    name: 'Botswana pula',
    countryCode: 'BW',
    symbol: 'P',
    defaultRateToUsd: 13.8,
    autoSync: true,
  },
  {
    code: 'CDF',
    name: 'Congolese franc',
    countryCode: 'CD',
    symbol: 'FC',
    defaultRateToUsd: 2800,
    autoSync: true,
  },
  {
    code: 'CVE',
    name: 'Cape Verdean escudo',
    countryCode: 'CV',
    symbol: 'Esc',
    defaultRateToUsd: 118,
    autoSync: true,
  },
  {
    code: 'DJF',
    name: 'Djiboutian franc',
    countryCode: 'DJ',
    symbol: 'Fdj',
    defaultRateToUsd: 177.7,
    autoSync: true,
  },
  {
    code: 'DZD',
    name: 'Algerian dinar',
    countryCode: 'DZ',
    symbol: 'د.ج',
    defaultRateToUsd: 134,
    autoSync: true,
  },
  {
    code: 'EGP',
    name: 'Egyptian pound',
    countryCode: 'EG',
    symbol: 'ج.م',
    defaultRateToUsd: 48.5,
    autoSync: true,
  },
  {
    code: 'ERN',
    name: 'Eritrean nakfa',
    countryCode: 'ER',
    symbol: 'Nfk',
    defaultRateToUsd: 15,
    autoSync: true,
  },
  {
    code: 'ETB',
    name: 'Ethiopian birr',
    countryCode: 'ET',
    symbol: 'Br',
    defaultRateToUsd: 135,
    autoSync: true,
  },
  {
    code: 'GHS',
    name: 'Ghanaian cedi',
    countryCode: 'GH',
    symbol: '₵',
    defaultRateToUsd: 15.5,
    autoSync: true,
  },
  {
    code: 'GMD',
    name: 'Gambian dalasi',
    countryCode: 'GM',
    symbol: 'D',
    defaultRateToUsd: 67,
    autoSync: true,
  },
  {
    code: 'GNF',
    name: 'Guinean franc',
    countryCode: 'GN',
    symbol: 'FG',
    defaultRateToUsd: 8600,
    autoSync: true,
  },
  {
    code: 'KES',
    name: 'Kenyan shilling',
    countryCode: 'KE',
    symbol: 'KSh',
    defaultRateToUsd: 129,
    autoSync: true,
  },
  {
    code: 'KMF',
    name: 'Comorian franc',
    countryCode: 'KM',
    symbol: 'CF',
    defaultRateToUsd: 450,
    autoSync: true,
  },
  {
    code: 'KWD',
    name: 'Kuwaiti dinar',
    countryCode: 'KW',
    symbol: 'د.ك',
    defaultRateToUsd: 0.307,
    autoSync: true,
  },
  {
    code: 'LRD',
    name: 'Liberian dollar',
    countryCode: 'LR',
    symbol: 'L$',
    defaultRateToUsd: 185,
    autoSync: true,
  },
  {
    code: 'LSL',
    name: 'Lesotho loti',
    countryCode: 'LS',
    symbol: 'L',
    defaultRateToUsd: 18.3,
    autoSync: true,
  },
  {
    code: 'LYD',
    name: 'Libyan dinar',
    countryCode: 'LY',
    symbol: 'ل.د',
    defaultRateToUsd: 4.85,
    autoSync: true,
  },
  {
    code: 'MAD',
    name: 'Moroccan dirham',
    countryCode: 'MA',
    symbol: 'د.م.',
    defaultRateToUsd: 10.1,
    autoSync: true,
  },
  {
    code: 'MGA',
    name: 'Malagasy ariary',
    countryCode: 'MG',
    symbol: 'Ar',
    defaultRateToUsd: 4450,
    autoSync: true,
  },
  {
    code: 'MRU',
    name: 'Mauritanian ouguiya',
    countryCode: 'MR',
    symbol: 'UM',
    defaultRateToUsd: 40,
    autoSync: true,
  },
  {
    code: 'MUR',
    name: 'Mauritian rupee',
    countryCode: 'MU',
    symbol: '₨',
    defaultRateToUsd: 45,
    autoSync: true,
  },
  {
    code: 'MWK',
    name: 'Malawian kwacha',
    countryCode: 'MW',
    symbol: 'MK',
    defaultRateToUsd: 1750,
    autoSync: true,
  },
  {
    code: 'MZN',
    name: 'Mozambican metical',
    countryCode: 'MZ',
    symbol: 'MT',
    defaultRateToUsd: 64,
    autoSync: true,
  },
  {
    code: 'NAD',
    name: 'Namibian dollar',
    countryCode: 'NA',
    symbol: 'N$',
    defaultRateToUsd: 18.3,
    autoSync: true,
  },
  {
    code: 'NGN',
    name: 'Nigerian naira',
    countryCode: 'NG',
    symbol: '₦',
    defaultRateToUsd: 1600,
    autoSync: true,
  },
  {
    code: 'OMR',
    name: 'Omani rial',
    countryCode: 'OM',
    symbol: 'ر.ع.',
    defaultRateToUsd: 0.385,
    autoSync: true,
  },
  {
    code: 'QAR',
    name: 'Qatari riyal',
    countryCode: 'QA',
    symbol: 'ر.ق',
    defaultRateToUsd: 3.64,
    autoSync: true,
  },
  {
    code: 'RWF',
    name: 'Rwandan franc',
    countryCode: 'RW',
    symbol: 'FRw',
    defaultRateToUsd: 1360,
    autoSync: true,
  },
  {
    code: 'SAR',
    name: 'Saudi riyal',
    countryCode: 'SA',
    symbol: 'ر.س',
    defaultRateToUsd: 3.75,
    autoSync: true,
  },
  {
    code: 'SCR',
    name: 'Seychellois rupee',
    countryCode: 'SC',
    symbol: '₨',
    defaultRateToUsd: 13.8,
    autoSync: true,
  },
  {
    code: 'SDG',
    name: 'Sudanese pound',
    countryCode: 'SD',
    symbol: 'ج.س',
    defaultRateToUsd: 1305,
    autoSync: true,
  },
  {
    code: 'SLE',
    name: 'Sierra Leonean leone',
    countryCode: 'SL',
    symbol: 'Le',
    defaultRateToUsd: 22000,
    autoSync: true,
  },
  {
    code: 'SOS',
    name: 'Somali shilling',
    countryCode: 'SO',
    symbol: 'Sh',
    defaultRateToUsd: 570,
    autoSync: true,
  },
  {
    code: 'SSP',
    name: 'South Sudanese pound',
    countryCode: 'SS',
    symbol: 'SS£',
    defaultRateToUsd: 1300,
    autoSync: true,
  },
  {
    code: 'STN',
    name: 'São Tomé and Príncipe dobra',
    countryCode: 'ST',
    symbol: 'Db',
    defaultRateToUsd: 24.5,
    autoSync: true,
  },
  {
    code: 'SZL',
    name: 'Swazi lilangeni',
    countryCode: 'SZ',
    symbol: 'L',
    defaultRateToUsd: 18.3,
    autoSync: true,
  },
  {
    code: 'TND',
    name: 'Tunisian dinar',
    countryCode: 'TN',
    symbol: 'د.ت',
    defaultRateToUsd: 3.1,
    autoSync: true,
  },
  {
    code: 'TZS',
    name: 'Tanzanian shilling',
    countryCode: 'TZ',
    symbol: 'TSh',
    defaultRateToUsd: 2700,
    autoSync: true,
  },
  {
    code: 'UGX',
    name: 'Ugandan shilling',
    countryCode: 'UG',
    symbol: 'USh',
    defaultRateToUsd: 3750,
    autoSync: true,
  },
  {
    code: 'XAF',
    name: 'Central African CFA franc',
    // Shared by six markets, so it has no single country.
    countryCode: null,
    symbol: 'FCFA',
    defaultRateToUsd: 710,
    autoSync: true,
  },
  {
    code: 'XOF',
    name: 'West African CFA franc',
    // Shared by eight markets, so it has no single country.
    countryCode: null,
    symbol: 'CFA',
    defaultRateToUsd: 710,
    autoSync: true,
  },
  {
    code: 'ZAR',
    name: 'South African rand',
    countryCode: 'ZA',
    symbol: 'R',
    defaultRateToUsd: 17.5,
    autoSync: true,
  },
  {
    code: 'ZMW',
    name: 'Zambian kwacha',
    countryCode: 'ZM',
    symbol: 'K',
    defaultRateToUsd: 27,
    autoSync: true,
  },
  {
    code: 'ZWG',
    name: 'Zimbabwe Gold',
    countryCode: 'ZW',
    symbol: 'ZiG',
    defaultRateToUsd: 13.4,
    autoSync: true,
  },
];

/** The base currency every conversion is expressed against. */
export const BASE_CURRENCY = 'USD';

export function currencyByCode(code: string): CurrencyDefinition | undefined {
  return CURRENCY_CATALOGUE.find((currency) => currency.code === code);
}
