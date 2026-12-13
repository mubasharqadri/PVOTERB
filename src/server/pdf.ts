import PDFDocument from 'pdfkit';
import path from 'node:path';
import bidiFactory from 'bidi-js';
import type { Report } from '@/lib/model';
import { pageLabel, translate } from '@/lib/locale';
import { packet } from './common';

const bidi = bidiFactory();
const arabic = /\p{Script=Arabic}/u;
const letters = new Intl.Segmenter('ur', { granularity: 'grapheme' });
const ink = '#15372f',
  emerald = '#00694e';
const font = (s: string) => path.join(process.cwd(), 'node_modules', s);
// Unicode bidi determines run order. Keep each Arabic run in logical order so
// Fontkit shapes connected glyphs once. Latin text and numbers stay LTR.
export function visualRuns(line: string) {
  if (!arabic.test(line)) return [line];
  const embedding = bidi.getEmbeddingLevels(line);
  const order = bidi.getReorderedIndices(line, embedding);
  const runs: string[] = [];
  for (let start = 0; start < order.length;) {
    const first = order[start],
      level = embedding.levels[first],
      step = level % 2 ? -1 : 1;
    let end = start + 1;
    while (
      end < order.length &&
      embedding.levels[order[end]] === level &&
      order[end] === order[end - 1] + step
    )
      end++;
    const last = order[end - 1];
    let part = line.slice(Math.min(first, last), Math.max(first, last) + 1);
    if (step === -1 && !arabic.test(part))
      part = Array.from(part)
        .reverse()
        .map((c) => bidi.getMirroredCharacter(c) || c)
        .join('');
    runs.push(part);
    start = end;
  }
  return runs;
}

export async function pdf(r: Report, name: string) {
  const locale = r.locale || 'en',
    rtl = locale === 'ur',
    t = (s: string) => translate(locale, s);
  const doc = new PDFDocument({
    margin: 0,
    bufferPages: true,
    size: 'A4',
    layout: r.orientation,
    info: { Title: r.title, Author: r.by, Creator: 'Paradise VoteRoll' },
  });
  doc.registerFont('Body', font('@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff'));
  doc.registerFont('Bold', font('@fontsource/noto-sans/files/noto-sans-latin-700-normal.woff'));
  doc.registerFont(
    'Urdu',
    font('@expo-google-fonts/noto-sans-arabic/400Regular/NotoSansArabic_400Regular.ttf'),
  );
  doc.registerFont(
    'UrduBold',
    font('@expo-google-fonts/noto-sans-arabic/700Bold/NotoSansArabic_700Bold.ttf'),
  );
  const chunks: Buffer[] = [];
  const written = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (b: Buffer) => chunks.push(b));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  const pad = 29,
    wide = doc.page.width - 2 * pad,
    bottom = doc.page.height - 42;
  const weights = r.widths || r.columns.map(() => 1),
    sum = weights.reduce((a, b) => a + b, 0);
  const widths = weights.map((w) => (wide * w) / sum);
  const size = r.orientation === 'portrait' && widths.length > 5 ? 7.5 : 8.6;
  const settings: PDFKit.Mixins.TextOptions = { features: ['liga'] };
  function select(s: string, pt: number, bold: boolean) {
    return doc
      .font(/[\u0600-\u06ff\u0750-\u077f]/u.test(s) ? (bold ? 'UrduBold' : 'Urdu') : bold ? 'Bold' : 'Body')
      .fontSize(pt);
  }
  function length(s: string, pt: number, bold: boolean) {
    return select(s, pt, bold).widthOfString(s, settings);
  }
  function drawLine(
    message: string,
    x: number,
    y: number,
    width: number,
    pt: number,
    bold = false,
    right = rtl,
    color = ink,
  ) {
    const runs = visualRuns(message);
    const natural = runs.reduce((n, s) => n + length(s, pt, bold), 0);
    const finalSize = natural > width ? (pt * width) / natural : pt;
    let cursor = x + (right ? Math.max(0, width - natural) : 0);
    for (const s of runs) {
      select(s, finalSize, bold)
        .fillColor(color)
        .text(s, cursor, y, { ...settings, baseline: 'alphabetic', lineBreak: false });
      cursor += length(s, finalSize, bold);
    }
  }
  function wrap(s: string, max: number, pt: number, bold: boolean) {
    const words = (s.trim() || '—').split(/\s+/u);
    let line = '';
    const lines: string[] = [];
    for (const word of words) {
      const next = line ? line + ' ' + word : word;
      if (length(next, pt, bold) <= max) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = word;
      if (length(line, pt, bold) > max) {
        line = '';
        for (const { segment } of letters.segment(word)) {
          if (line && length(line + segment, pt, bold) > max) {
            lines.push(line);
            line = '';
          }
          line += segment;
        }
      }
    }
    if (line) lines.push(line);
    return lines;
  }
  let y = 0;
  function drawRow(row: string[], header = false, alternate = false) {
    const lines = row.map((s, i) => wrap(s, widths[i] - 10, size, header));
    const gap = size * (row.some((s) => arabic.test(s)) ? 2.05 : 1.55);
    const n = Math.max(...lines.map((l) => l.length));
    let first = 0;
    while (first < n) {
      if (!header && (y + gap + 12 > bottom || (first === 0 && y + gap * n + 12 > bottom && y > 166))) {
        doc.addPage();
        pageHead();
      }
      const rows = Math.min(n - first, Math.max(1, Math.floor((bottom - y - 10) / gap)));
      const h = Math.max(25, rows * gap + 10);
      doc.rect(pad, y, wide, h).fill(header ? emerald : alternate ? '#eef7f3' : '#ffffff');
      let x = rtl ? pad + wide : pad;
      lines.forEach((list, i) => {
        const width = widths[i];
        if (rtl) x -= width;
        const part = list.slice(first, first + rows);
        const base = y + (h - part.length * gap) / 2 + gap * 0.5 + size * 0.32;
        part.forEach((line, j) =>
          drawLine(
            line,
            x + 5,
            base + j * gap,
            width - 10,
            size,
            header,
            rtl || arabic.test(line),
            header ? 'white' : ink,
          ),
        );
        if (!rtl) x += width;
      });
      y += h;
      doc
        .moveTo(pad, y)
        .lineTo(pad + wide, y)
        .lineWidth(0.4)
        .stroke('#dce8e3');
      first += rows;
      if (first < n) {
        doc.addPage();
        pageHead();
      }
    }
  }
  function pageHead() {
    drawLine('Paradise VoteRoll', pad, 31, wide, 10, true, rtl, emerald);
    drawLine(r.title, pad, 59, wide, 17, true);
    drawLine(
      `${t('Printed by')}: ${r.by}`,
      pad + (rtl ? wide * 0.5 : 0),
      80,
      wide * 0.5 - 4,
      8.5,
      false,
      rtl,
      '#415952',
    );
    drawLine(
      `${t('Print time')}: ${r.time}`,
      pad + (rtl ? 0 : wide * 0.5),
      80,
      wide * 0.5 - 4,
      8.5,
      false,
      !rtl,
      '#415952',
    );
    drawLine(
      `${r.data.length.toLocaleString('en-US')} ${t('rows')}   •   ${r.caption}`,
      pad,
      98,
      wide,
      8,
      false,
      rtl,
      '#415952',
    );
    y = 110;
    drawRow(r.columns, true);
  }
  pageHead();
  if (!r.data.length) drawLine(t('No matching records.'), pad, y + 24, wide, 10);
  r.data.forEach((row, i) => drawRow(row, false, i % 2 === 1));
  const { count } = doc.bufferedPageRange();
  for (let page = 0; page < count; page++) {
    doc.switchToPage(page);
    drawLine(pageLabel(locale, page + 1, count), pad, 31, wide, 9, true, !rtl);
    drawLine(
      t('Confidential   /   Authorized use only'),
      pad,
      doc.page.height - 24,
      wide,
      7.5,
      false,
      rtl,
      '#55736c',
    );
    drawLine(
      rtl
        ? t(r.orientation === 'portrait' ? 'A4 portrait' : 'A4 landscape')
        : `A4   /   ${r.orientation === 'portrait' ? 'Portrait' : 'Landscape'}`,
      pad,
      doc.page.height - 24,
      wide,
      7.5,
      false,
      !rtl,
      '#55736c',
    );
  }
  doc.end();
  return packet(await written, `${name}.pdf`, 'application/pdf');
}
