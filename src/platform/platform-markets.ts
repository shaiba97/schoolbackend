/**
 * The markets the platform sells into, and what each one bills in.
 *
 * The console offers a country, and the currency and timezone follow from
 * it, so an operator never types a mismatched SDG/Africa/Khartoum triple. The
 * backend derives the same values from the same table, so the values a
 * school ends up with do not depend on which client sent the request.
 *
 * The list is the platform's commercial footprint: the countries it sells
 * into. A country's currency is shared where the currency area crosses a
 * border (the West and Central African CFA francs), which is why the currency
 * catalogue gives those codes no single country of their own.
 */
export type MarketDefinition = {
  /** ISO 3166-1 alpha-2 country code. */
  iso: string;
  /** International dialling code, shown as a hint next to the phone field. */
  phoneCode: string;
  /** The country name in English and Arabic. */
  country: { en: string; ar: string };
  /** The currency the country bills in, named in both languages. */
  currency: { code: string; en: string; ar: string };
  /** IANA timezone the school runs on. */
  timezone: string;
};

export const MARKETS: MarketDefinition[] = [
  {
    iso: 'DZ',
    phoneCode: '+213',
    country: { en: 'Algeria', ar: 'الجزائر' },
    currency: { code: 'DZD', en: 'Algerian dinar', ar: 'دينار جزائري' },
    timezone: 'Africa/Algiers',
  },
  {
    iso: 'AO',
    phoneCode: '+244',
    country: { en: 'Angola', ar: 'أنغولا' },
    currency: { code: 'AOA', en: 'Angolan kwanza', ar: 'كوانزا أنغولي' },
    timezone: 'Africa/Luanda',
  },
  {
    iso: 'BJ',
    phoneCode: '+229',
    country: { en: 'Benin', ar: 'بنين' },
    currency: {
      code: 'XOF',
      en: 'West African CFA franc',
      ar: 'فرنك غرب أفريقيا (CFA)',
    },
    timezone: 'Africa/Porto-Novo',
  },
  {
    iso: 'BW',
    phoneCode: '+267',
    country: { en: 'Botswana', ar: 'بوتسوانا' },
    currency: { code: 'BWP', en: 'Botswana pula', ar: 'بولا بوتسواني' },
    timezone: 'Africa/Gaborone',
  },
  {
    iso: 'BF',
    phoneCode: '+226',
    country: { en: 'Burkina Faso', ar: 'بوركينا فاسو' },
    currency: {
      code: 'XOF',
      en: 'West African CFA franc',
      ar: 'فرنك غرب أفريقيا (CFA)',
    },
    timezone: 'Africa/Ouagadougou',
  },
  {
    iso: 'BI',
    phoneCode: '+257',
    country: { en: 'Burundi', ar: 'بوروندي' },
    currency: { code: 'BIF', en: 'Burundian franc', ar: 'فرنك بوروندي' },
    timezone: 'Africa/Bujumbura',
  },
  {
    iso: 'CV',
    phoneCode: '+238',
    country: { en: 'Cabo Verde', ar: 'الرأس الأخضر' },
    currency: {
      code: 'CVE',
      en: 'Cape Verdean escudo',
      ar: 'إسكودو الرأس الأخضر',
    },
    timezone: 'Atlantic/Cape_Verde',
  },
  {
    iso: 'CM',
    phoneCode: '+237',
    country: { en: 'Cameroon', ar: 'الكاميرون' },
    currency: {
      code: 'XAF',
      en: 'Central African CFA franc',
      ar: 'فرنك وسط أفريقيا (CFA)',
    },
    timezone: 'Africa/Douala',
  },
  {
    iso: 'CF',
    phoneCode: '+236',
    country: { en: 'Central African Republic', ar: 'جمهورية أفريقيا الوسطى' },
    currency: {
      code: 'XAF',
      en: 'Central African CFA franc',
      ar: 'فرنك وسط أفريقيا (CFA)',
    },
    timezone: 'Africa/Bangui',
  },
  {
    iso: 'TD',
    phoneCode: '+235',
    country: { en: 'Chad', ar: 'تشاد' },
    currency: {
      code: 'XAF',
      en: 'Central African CFA franc',
      ar: 'فرنك وسط أفريقيا (CFA)',
    },
    timezone: 'Africa/Ndjamena',
  },
  {
    iso: 'KM',
    phoneCode: '+269',
    country: { en: 'Comoros', ar: 'جزر القمر' },
    currency: { code: 'KMF', en: 'Comorian franc', ar: 'فرنك قمري' },
    timezone: 'Indian/Comoro',
  },
  {
    iso: 'CG',
    phoneCode: '+242',
    country: { en: 'Congo', ar: 'الكونغو' },
    currency: {
      code: 'XAF',
      en: 'Central African CFA franc',
      ar: 'فرنك وسط أفريقيا (CFA)',
    },
    timezone: 'Africa/Brazzaville',
  },
  {
    iso: 'CD',
    phoneCode: '+243',
    country: {
      en: 'Democratic Republic of the Congo',
      ar: 'جمهورية الكونغو الديمقراطية',
    },
    currency: { code: 'CDF', en: 'Congolese franc', ar: 'فرنك كونغولي' },
    timezone: 'Africa/Kinshasa',
  },
  {
    iso: 'CI',
    phoneCode: '+225',
    country: { en: "Côte d'Ivoire", ar: 'ساحل العاج' },
    currency: {
      code: 'XOF',
      en: 'West African CFA franc',
      ar: 'فرنك غرب أفريقيا (CFA)',
    },
    timezone: 'Africa/Abidjan',
  },
  {
    iso: 'DJ',
    phoneCode: '+253',
    country: { en: 'Djibouti', ar: 'جيبوتي' },
    currency: { code: 'DJF', en: 'Djiboutian franc', ar: 'فرنك جيبوتي' },
    timezone: 'Africa/Djibouti',
  },
  {
    iso: 'EG',
    phoneCode: '+20',
    country: { en: 'Egypt', ar: 'مصر' },
    currency: { code: 'EGP', en: 'Egyptian pound', ar: 'جنيه مصري' },
    timezone: 'Africa/Cairo',
  },
  {
    iso: 'GQ',
    phoneCode: '+240',
    country: { en: 'Equatorial Guinea', ar: 'غينيا الاستوائية' },
    currency: {
      code: 'XAF',
      en: 'Central African CFA franc',
      ar: 'فرنك وسط أفريقيا (CFA)',
    },
    timezone: 'Africa/Malabo',
  },
  {
    iso: 'ER',
    phoneCode: '+291',
    country: { en: 'Eritrea', ar: 'إريتريا' },
    currency: { code: 'ERN', en: 'Eritrean nakfa', ar: 'ناكفا إريتري' },
    timezone: 'Africa/Asmara',
  },
  {
    iso: 'SZ',
    phoneCode: '+268',
    country: { en: 'Eswatini', ar: 'إسواتيني' },
    currency: { code: 'SZL', en: 'Swazi lilangeni', ar: 'ليلانغيني سوازي' },
    timezone: 'Africa/Mbabane',
  },
  {
    iso: 'ET',
    phoneCode: '+251',
    country: { en: 'Ethiopia', ar: 'إثيوبيا' },
    currency: { code: 'ETB', en: 'Ethiopian birr', ar: 'بير إثيوبي' },
    timezone: 'Africa/Addis_Ababa',
  },
  {
    iso: 'GA',
    phoneCode: '+241',
    country: { en: 'Gabon', ar: 'الغابون' },
    currency: {
      code: 'XAF',
      en: 'Central African CFA franc',
      ar: 'فرنك وسط أفريقيا (CFA)',
    },
    timezone: 'Africa/Libreville',
  },
  {
    iso: 'GM',
    phoneCode: '+220',
    country: { en: 'Gambia', ar: 'غامبيا' },
    currency: { code: 'GMD', en: 'Gambian dalasi', ar: 'دالاسي غامبي' },
    timezone: 'Africa/Banjul',
  },
  {
    iso: 'GH',
    phoneCode: '+233',
    country: { en: 'Ghana', ar: 'غانا' },
    currency: { code: 'GHS', en: 'Ghanaian cedi', ar: 'سيدي غاني' },
    timezone: 'Africa/Accra',
  },
  {
    iso: 'GN',
    phoneCode: '+224',
    country: { en: 'Guinea', ar: 'غينيا' },
    currency: { code: 'GNF', en: 'Guinean franc', ar: 'فرنك غيني' },
    timezone: 'Africa/Conakry',
  },
  {
    iso: 'GW',
    phoneCode: '+245',
    country: { en: 'Guinea-Bissau', ar: 'غينيا بيساو' },
    currency: {
      code: 'XOF',
      en: 'West African CFA franc',
      ar: 'فرنك غرب أفريقيا (CFA)',
    },
    timezone: 'Africa/Bissau',
  },
  {
    iso: 'KE',
    phoneCode: '+254',
    country: { en: 'Kenya', ar: 'كينيا' },
    currency: { code: 'KES', en: 'Kenyan shilling', ar: 'شلن كيني' },
    timezone: 'Africa/Nairobi',
  },
  {
    iso: 'LS',
    phoneCode: '+266',
    country: { en: 'Lesotho', ar: 'ليسوتو' },
    currency: { code: 'LSL', en: 'Lesotho loti', ar: 'لوتي ليسوتو' },
    timezone: 'Africa/Maseru',
  },
  {
    iso: 'LR',
    phoneCode: '+231',
    country: { en: 'Liberia', ar: 'ليبيريا' },
    currency: { code: 'LRD', en: 'Liberian dollar', ar: 'دولار ليبيري' },
    timezone: 'Africa/Monrovia',
  },
  {
    iso: 'LY',
    phoneCode: '+218',
    country: { en: 'Libya', ar: 'ليبيا' },
    currency: { code: 'LYD', en: 'Libyan dinar', ar: 'دينار ليبي' },
    timezone: 'Africa/Tripoli',
  },
  {
    iso: 'MG',
    phoneCode: '+261',
    country: { en: 'Madagascar', ar: 'مدغشقر' },
    currency: { code: 'MGA', en: 'Malagasy ariary', ar: 'أرياري مدغشقري' },
    timezone: 'Indian/Antananarivo',
  },
  {
    iso: 'MW',
    phoneCode: '+265',
    country: { en: 'Malawi', ar: 'مالاوي' },
    currency: { code: 'MWK', en: 'Malawian kwacha', ar: 'كواشا مالاوي' },
    timezone: 'Africa/Blantyre',
  },
  {
    iso: 'ML',
    phoneCode: '+223',
    country: { en: 'Mali', ar: 'مالي' },
    currency: {
      code: 'XOF',
      en: 'West African CFA franc',
      ar: 'فرنك غرب أفريقيا (CFA)',
    },
    timezone: 'Africa/Bamako',
  },
  {
    iso: 'MR',
    phoneCode: '+222',
    country: { en: 'Mauritania', ar: 'موريتانيا' },
    currency: {
      code: 'MRU',
      en: 'Mauritanian ouguiya',
      ar: 'أوقية موريتانية',
    },
    timezone: 'Africa/Nouakchott',
  },
  {
    iso: 'MU',
    phoneCode: '+230',
    country: { en: 'Mauritius', ar: 'موريشيوس' },
    currency: {
      code: 'MUR',
      en: 'Mauritian rupee',
      ar: 'روبية موريشيوسية',
    },
    timezone: 'Indian/Mauritius',
  },
  {
    iso: 'MA',
    phoneCode: '+212',
    country: { en: 'Morocco', ar: 'المغرب' },
    currency: { code: 'MAD', en: 'Moroccan dirham', ar: 'درهم مغربي' },
    timezone: 'Africa/Casablanca',
  },
  {
    iso: 'MZ',
    phoneCode: '+258',
    country: { en: 'Mozambique', ar: 'موزمبيق' },
    currency: {
      code: 'MZN',
      en: 'Mozambican metical',
      ar: 'متكال موزمبيقي',
    },
    timezone: 'Africa/Maputo',
  },
  {
    iso: 'NA',
    phoneCode: '+264',
    country: { en: 'Namibia', ar: 'ناميبيا' },
    currency: { code: 'NAD', en: 'Namibian dollar', ar: 'دولار ناميبي' },
    timezone: 'Africa/Windhoek',
  },
  {
    iso: 'NE',
    phoneCode: '+227',
    country: { en: 'Niger', ar: 'النيجر' },
    currency: {
      code: 'XOF',
      en: 'West African CFA franc',
      ar: 'فرنك غرب أفريقيا (CFA)',
    },
    timezone: 'Africa/Niamey',
  },
  {
    iso: 'NG',
    phoneCode: '+234',
    country: { en: 'Nigeria', ar: 'نيجيريا' },
    currency: { code: 'NGN', en: 'Nigerian naira', ar: 'نايرا نيجيري' },
    timezone: 'Africa/Lagos',
  },
  {
    iso: 'RW',
    phoneCode: '+250',
    country: { en: 'Rwanda', ar: 'رواندا' },
    currency: { code: 'RWF', en: 'Rwandan franc', ar: 'فرنك رواندي' },
    timezone: 'Africa/Kigali',
  },
  {
    iso: 'ST',
    phoneCode: '+239',
    country: { en: 'São Tomé and Príncipe', ar: 'ساو تومي وبرينسيبي' },
    currency: {
      code: 'STN',
      en: 'São Tomé and Príncipe dobra',
      ar: 'دوبرا ساو تومي وبرينسيبي',
    },
    timezone: 'Africa/Sao_Tome',
  },
  {
    iso: 'SN',
    phoneCode: '+221',
    country: { en: 'Senegal', ar: 'السنغال' },
    currency: {
      code: 'XOF',
      en: 'West African CFA franc',
      ar: 'فرنك غرب أفريقيا (CFA)',
    },
    timezone: 'Africa/Dakar',
  },
  {
    iso: 'SC',
    phoneCode: '+248',
    country: { en: 'Seychelles', ar: 'سيشل' },
    currency: { code: 'SCR', en: 'Seychellois rupee', ar: 'روبية سيشلية' },
    timezone: 'Indian/Mahe',
  },
  {
    iso: 'SL',
    phoneCode: '+232',
    country: { en: 'Sierra Leone', ar: 'سيراليون' },
    currency: {
      code: 'SLE',
      en: 'Sierra Leonean leone',
      ar: 'ليون سيراليوني',
    },
    timezone: 'Africa/Freetown',
  },
  {
    iso: 'SO',
    phoneCode: '+252',
    country: { en: 'Somalia', ar: 'الصومال' },
    currency: { code: 'SOS', en: 'Somali shilling', ar: 'شلن صومالي' },
    timezone: 'Africa/Mogadishu',
  },
  {
    iso: 'ZA',
    phoneCode: '+27',
    country: { en: 'South Africa', ar: 'جنوب أفريقيا' },
    currency: { code: 'ZAR', en: 'South African rand', ar: 'راند جنوب أفريقي' },
    timezone: 'Africa/Johannesburg',
  },
  {
    iso: 'SS',
    phoneCode: '+211',
    country: { en: 'South Sudan', ar: 'جنوب السودان' },
    currency: {
      code: 'SSP',
      en: 'South Sudanese pound',
      ar: 'جنيه جنوب سوداني',
    },
    timezone: 'Africa/Juba',
  },
  {
    iso: 'SD',
    phoneCode: '+249',
    country: { en: 'Sudan', ar: 'السودان' },
    currency: { code: 'SDG', en: 'Sudanese pound', ar: 'جنيه سوداني' },
    timezone: 'Africa/Khartoum',
  },
  {
    iso: 'TZ',
    phoneCode: '+255',
    country: { en: 'Tanzania', ar: 'تنزانيا' },
    currency: { code: 'TZS', en: 'Tanzanian shilling', ar: 'شلن تنزاني' },
    timezone: 'Africa/Dar_es_Salaam',
  },
  {
    iso: 'TG',
    phoneCode: '+228',
    country: { en: 'Togo', ar: 'توغو' },
    currency: {
      code: 'XOF',
      en: 'West African CFA franc',
      ar: 'فرنك غرب أفريقيا (CFA)',
    },
    timezone: 'Africa/Lome',
  },
  {
    iso: 'TN',
    phoneCode: '+216',
    country: { en: 'Tunisia', ar: 'تونس' },
    currency: { code: 'TND', en: 'Tunisian dinar', ar: 'دينار تونسي' },
    timezone: 'Africa/Tunis',
  },
  {
    iso: 'UG',
    phoneCode: '+256',
    country: { en: 'Uganda', ar: 'أوغندا' },
    currency: { code: 'UGX', en: 'Ugandan shilling', ar: 'شلن أوغندي' },
    timezone: 'Africa/Kampala',
  },
  {
    iso: 'ZM',
    phoneCode: '+260',
    country: { en: 'Zambia', ar: 'زامبيا' },
    currency: { code: 'ZMW', en: 'Zambian kwacha', ar: 'كواشا زامبي' },
    timezone: 'Africa/Lusaka',
  },
  {
    iso: 'ZW',
    phoneCode: '+263',
    country: { en: 'Zimbabwe', ar: 'زيمبابوي' },
    currency: { code: 'ZWG', en: 'Zimbabwe Gold', ar: 'ذهب زيمبابوي' },
    timezone: 'Africa/Harare',
  },
  {
    iso: 'SA',
    phoneCode: '+966',
    country: { en: 'Saudi Arabia', ar: 'المملكة العربية السعودية' },
    currency: { code: 'SAR', en: 'Saudi riyal', ar: 'ريال سعودي' },
    timezone: 'Asia/Riyadh',
  },
  {
    iso: 'AE',
    phoneCode: '+971',
    country: { en: 'United Arab Emirates', ar: 'الإمارات العربية المتحدة' },
    currency: { code: 'AED', en: 'UAE dirham', ar: 'درهم إماراتي' },
    timezone: 'Asia/Dubai',
  },
  {
    iso: 'QA',
    phoneCode: '+974',
    country: { en: 'Qatar', ar: 'قطر' },
    currency: { code: 'QAR', en: 'Qatari riyal', ar: 'ريال قطري' },
    timezone: 'Asia/Qatar',
  },
  {
    iso: 'KW',
    phoneCode: '+965',
    country: { en: 'Kuwait', ar: 'الكويت' },
    currency: { code: 'KWD', en: 'Kuwaiti dinar', ar: 'دينار كويتي' },
    timezone: 'Asia/Kuwait',
  },
  {
    iso: 'BH',
    phoneCode: '+973',
    country: { en: 'Bahrain', ar: 'البحرين' },
    currency: { code: 'BHD', en: 'Bahraini dinar', ar: 'دينار بحريني' },
    timezone: 'Asia/Bahrain',
  },
  {
    iso: 'OM',
    phoneCode: '+968',
    country: { en: 'Oman', ar: 'سلطنة عمان' },
    currency: { code: 'OMR', en: 'Omani rial', ar: 'ريال عماني' },
    timezone: 'Asia/Muscat',
  },
];

export function marketByIso(iso: string): MarketDefinition | undefined {
  return MARKETS.find((market) => market.iso === iso.trim().toUpperCase());
}

/**
 * The countries that bill in a currency. A currency area can cross borders
 * (the CFA francs), so this is a list rather than a single country.
 */
export function marketsOfCurrency(currency: string): MarketDefinition[] {
  const code = currency.trim().toUpperCase();
  return MARKETS.filter((market) => market.currency.code === code);
}

/** The currency and timezone a market bills in. */
export function marketDefaults(iso: string): {
  currency: string;
  timezone: string;
} {
  const market = marketByIso(iso);
  return {
    currency: market?.currency.code ?? 'USD',
    timezone: market?.timezone ?? 'UTC',
  };
}
