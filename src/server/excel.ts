import { strToU8, zipSync } from 'fflate';
import { type Report } from '@/lib/model';
import { translate, pageLabel } from '@/lib/locale';
import { packet } from './common';

// Single-sheet Office Open XML writer. Only computed counts are numeric; literal strings preserve identifiers and never run formulas.
const xml = (s: string) => strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${s}`);
function escape(s: string) {
  return s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/gu, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
export function column(n: number): string {
  return (n >= 26 ? column(Math.floor(n / 26) - 1) : '') + String.fromCharCode((n % 26) + 65);
}
const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pkg = 'http://schemas.openxmlformats.org/package/2006/relationships';
const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
const styles = `<styleSheet xmlns="${ns}"><fonts count="2"><font><sz val="10"/><name val="Calibri"/><color rgb="FF152F2C"/></font><font><b/><sz val="10"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF00694E"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEFF8F4"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5">${[0, 1, 2, 3, 4].map((i) => `<xf numFmtId="${i >= 3 ? 0 : 49}" fontId="${i === 1 ? 1 : 0}" fillId="${[0, 2, 3, 0, 3][i]}" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
export function workbook(report: Report, name: string) {
  const locale = report.locale || 'en';
  const rtl = locale === 'ur';
  const t = (key: string) => translate(locale, key);
  const rows = [report.columns, ...report.data];
  const metrics = new Set(['Active', 'Inactive', 'Deceased', 'Overseas', 'Total', 'Living voters'].map(t));
  const last = column(report.columns.length - 1);
  const sizes = report.columns.map((key, i) =>
    Math.min(
      54,
      Math.max(key.length + 5, 14, ...report.data.slice(0, 250).map((r) => (r[i] || '').length + 3)),
    ),
  );
  const cols = sizes
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1" style="0"/>`)
    .join('');
  const cells = rows
    .map((row, i) => {
      const height = Math.min(
        400,
        Math.max(
          rtl ? 32 : 24,
          ...row.map((s, j) => Math.ceil((s || '').length / (sizes[j] - 2)) * (rtl ? 24 : 16) + 6),
        ),
      );
      return (
        `<row r="${i + 1}" ht="${height}" customHeight="1">` +
        row
          .map((s, j) => {
            const address = column(j) + (i + 1);
            if (i > 0 && metrics.has(report.columns[j]) && /^\d+$/.test(s))
              return `<c r="${address}" t="n" s="${i % 2 ? 3 : 4}"><v>${s}</v></c>`;
            return `<c r="${address}" t="inlineStr" s="${i === 0 ? 1 : i % 2 ? 0 : 2}"><is><t xml:space="preserve">${escape(s || '')}</t></is></c>`;
          })
          .join('') +
        '</row>'
      );
    })
    .join('');
  const page = pageLabel(locale, '&P', '&N');
  const head = escape(
    `&L&BParadise VoteRoll&B\n${t('Printed by')}: ${report.by.replaceAll('&', '&&').slice(0, 40)}&C${report.title.replaceAll('&', '&&')}\n${page}&R${t('Print time')}:\n${report.time}`,
  );
  const sheet = `<worksheet xmlns="${ns}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${last}${rows.length}"/><sheetViews><sheetView workbookViewId="0" rightToLeft="${rtl ? 1 : 0}"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${cells}</sheetData><autoFilter ref="A1:${last}${rows.length}"/><pageMargins left="0.28" right="0.28" top="0.85" bottom="0.6" header="0.26" footer="0.25"/><pageSetup paperSize="9" orientation="${report.orientation}" fitToWidth="1" fitToHeight="0"/><headerFooter><oddHeader>${head}</oddHeader><oddFooter>&amp;L${t('Confidential')} &amp;R${escape(page)}</oddFooter></headerFooter></worksheet>`;
  const zip = zipSync(
    {
      '[Content_Types].xml': xml(
        `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${mime}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${mime}.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${mime}.worksheet+xml"/></Types>`,
      ),
      '_rels/.rels': xml(
        `<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      ),
      'xl/workbook.xml': xml(
        `<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets><sheet name="VoteRoll" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">VoteRoll!$1:$1</definedName></definedNames></workbook>`,
      ),
      'xl/_rels/workbook.xml.rels': xml(
        `<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
      ),
      'xl/styles.xml': xml(
        rtl
          ? styles
              .replaceAll('Calibri', 'Arial')
              .replaceAll(
                '<alignment vertical=',
                '<alignment readingOrder=\"0\" horizontal=\"right\" vertical=',
              )
          : styles,
      ),
      'xl/worksheets/sheet1.xml': xml(sheet),
    },
    { level: 5 },
  );
  return packet(zip, `${name}.xlsx`, `${mime}.sheet`);
}
