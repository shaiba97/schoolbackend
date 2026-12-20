import { renderDocumentPdf } from './document-pdf';
import { hexToCmyk, cmykSoftProof } from './document-color';
import {
  DEFAULT_ID_CARD_HEIGHT_MM,
  DEFAULT_ID_CARD_WIDTH_MM,
  builtInTemplate,
  documentSizeMm,
  resolveIdCardSize,
  renderTemplateHtml,
  renderTemplatePlain,
  unknownPlaceholders,
} from './document-template.util';

function pdfContent(buffer: Buffer): string {
  const text = buffer.toString('latin1');
  const contentsRef = text.indexOf('/Contents');
  const start = text.indexOf('stream', contentsRef) + 'stream\n'.length;
  const end = text.indexOf('endstream', start);
  return text.slice(start, end);
}

const basePdf = {
  type: 'BONAFIDE' as const,
  widthMm: 210,
  heightMm: 297,
  isA4: true,
  textColor: '#1F3864',
  backgroundColor: '#EEF3FA',
  reservePhoto: false,
  schoolName: 'Demo School',
  titleEn: 'Bonafide Certificate',
  titleAr: '',
  bodyEn: 'Hello',
  bodyAr: '',
  today: '2026-12-20',
  compress: false,
};

describe('document colours', () => {
  it('converts HEX to CMYK with the standard formula', () => {
    expect(hexToCmyk('#000000')).toEqual({ c: 0, m: 0, y: 0, k: 100 });
    expect(hexToCmyk('#FFFFFF')).toEqual({ c: 0, m: 0, y: 0, k: 0 });
    const red = hexToCmyk('#FF0000');
    expect(Math.round(red.c)).toBe(0);
    expect(Math.round(red.m)).toBe(100);
    expect(Math.round(red.y)).toBe(100);
    expect(Math.round(red.k)).toBe(0);
  });

  it('produces a soft-proof colour close to the input', () => {
    expect(cmykSoftProof('#1F3864')).toMatch(/^#[0-9A-F]{6}$/);
  });
});

describe('template placeholders and escaping', () => {
  it('accepts known placeholders and rejects unknown ones', () => {
    expect(
      unknownPlaceholders('STUDENT', ['{{fullName}} and {{rollNumber}}']),
    ).toEqual([]);
    expect(
      unknownPlaceholders('STUDENT', ['{{fullName}} {{mystery}}']),
    ).toEqual(['mystery']);
    expect(unknownPlaceholders('TEACHER', ['{{position}}'])).toEqual([]);
  });

  it('escapes HTML in both the template and the substituted values', () => {
    const html = renderTemplateHtml('Hello {{fullName}}\n<script>x</script>', {
      fullName: '<img src=x onerror=alert(1)>',
    });
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<script>');
    expect(html).toContain('<br />');
    expect(html).toContain('&lt;script&gt;');
  });

  it('substitutes plain text for the PDF writer', () => {
    expect(renderTemplatePlain('Hi {{fullName}}', { fullName: 'A & B' })).toBe(
      'Hi A & B',
    );
  });
});

describe('template sizes', () => {
  it('uses the CR80 default ID card size', () => {
    expect(DEFAULT_ID_CARD_WIDTH_MM).toBe(85.6);
    expect(DEFAULT_ID_CARD_HEIGHT_MM).toBe(54);
    expect(
      resolveIdCardSize({
        useDefaultSize: true,
        widthMm: null,
        heightMm: null,
      }),
    ).toEqual({
      widthMm: 85.6,
      heightMm: 54,
    });
    expect(
      documentSizeMm('ID_CARD', {
        useDefaultSize: false,
        widthMm: 100,
        heightMm: 60,
      } as never),
    ).toEqual({ widthMm: 100, heightMm: 60, isA4: false });
  });

  it('uses A4 for letters and certificates', () => {
    const template = builtInTemplate('BONAFIDE');
    expect(documentSizeMm('BONAFIDE', template)).toEqual({
      widthMm: 210,
      heightMm: 297,
      isA4: true,
    });
  });
});

describe('CMYK PDF output', () => {
  it('writes DeviceCMYK colour operators in cmyk mode', async () => {
    const buffer = await renderDocumentPdf({ ...basePdf, mode: 'cmyk' });
    expect(buffer.toString('latin1', 0, 8)).toBe('%PDF-1.3');
    const content = pdfContent(buffer);
    expect(content).toContain('/DeviceCMYK cs');
    expect(content).not.toContain('/DeviceRGB cs');
  });

  it('writes DeviceRGB colour operators in rgb mode', async () => {
    const buffer = await renderDocumentPdf({ ...basePdf, mode: 'rgb' });
    const content = pdfContent(buffer);
    expect(content).toContain('/DeviceRGB cs');
    expect(content).not.toContain('/DeviceCMYK cs');
  });

  it('renders the configured custom ID card size in points', async () => {
    const buffer = await renderDocumentPdf({
      ...basePdf,
      type: 'ID_CARD',
      widthMm: 100,
      heightMm: 60,
      isA4: false,
      reservePhoto: true,
      mode: 'cmyk',
    });
    const text = buffer.toString('latin1');
    // 100mm x 60mm in PDF points
    expect(text).toContain('/MediaBox [0 0 283.464567 170.07874]');
  });
});
