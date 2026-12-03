/** Small PDF jobs: text, page count, metadata, delete/extract/reverse pages, n-up, PNG, grayscale. */
import type { Opts } from '../types';
import { loadDoc, loadPdfLib, openPdfJs, renderPage, readFile, pdfBlob, parsePages, closePdf } from '../../lib/pdf';

type Out = { rows?: [string, string][]; html?: string; note?: string; files?: { name: string; blob: Blob }[]; error?: string; canvas?: HTMLCanvasElement; previewOnly?: boolean };
type FileFn = (files: File[], o: Opts) => Promise<Out>;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const base = (f: File) => f.name.replace(/\.pdf$/i, '');
const size = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(2)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** "odd", "even", "last", "1-3, 7" → 1-based page numbers. */
export function pickPages(input: string, max: number): number[] | null {
  const s = input.trim().toLowerCase();
  if (s === 'odd') return Array.from({ length: Math.ceil(max / 2) }, (_, i) => i * 2 + 1);
  if (s === 'even') return Array.from({ length: Math.floor(max / 2) }, (_, i) => i * 2 + 2);
  if (s === 'all' || s === '') return Array.from({ length: max }, (_, i) => i + 1);
  return parsePages(s.replace(/last/g, String(max)), max);
}
const PAPER: Record<string, [number, number]> = { a4: [595.28, 841.89], letter: [612, 792], a3: [841.89, 1190.55] };
const sizeName = (w: number, h: number) => {
  const [a, b] = [Math.min(w, h), Math.max(w, h)];
  const near = (x: number, y: number) => Math.abs(a - x) < 4 && Math.abs(b - y) < 4;
  const n = near(595, 842) ? 'A4' : near(612, 792) ? 'Letter' : near(842, 1191) ? 'A3' : near(420, 595) ? 'A5' : near(612, 1008) ? 'Legal' : '';
  return `${n ? n + ', ' : ''}${Math.round((w / 72) * 25.4)} × ${Math.round((h / 72) * 25.4)} mm`;
};

async function copyPages(f: File, pages: number[]) {
  const { PDFDocument } = await loadPdfLib();
  const src = await loadDoc(await readFile(f));
  const out = await PDFDocument.create();
  for (const p of await out.copyPages(src, pages.map((n) => n - 1))) out.addPage(p);
  return out.save({ useObjectStreams: true });
}

const F: Record<string, FileFn> = {
  'pdf-to-text': async ([f], o) => {
    const doc = await openPdfJs(await readFile(f));
    const parts: string[] = [];
    let chars = 0;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      let line = '', lastY: number | null = null, text = '';
      for (const it of tc.items as any[]) {
        if (!('str' in it)) continue;
        const y = it.transform?.[5];
        if (lastY !== null && Math.abs(y - lastY) > 2 && line) { text += line.trimEnd() + '\n'; line = ''; }
        line += it.str; lastY = y;
        if (it.hasEOL) { text += line.trimEnd() + '\n'; line = ''; }
      }
      text += line;
      text = text.replace(/\n{3,}/g, '\n\n').trim();
      chars += text.length;
      parts.push(o.pages === false ? text : `--- Page ${i} ---\n${text}`);
      page.cleanup();
    }
    closePdf(doc);
    const all = parts.join('\n\n');
    const words = (all.match(/\S+/g) ?? []).length;
    const files = [{ name: `${base(f)}.txt`, blob: new Blob([all], { type: 'text/plain;charset=utf-8' }) }];
    if (chars < 20) return { files, rows: [['Pages', String(parts.length)]], note: '⚠️ Almost no text found. This looks like a scanned PDF (pages are photos). Use Image to Text (OCR) on it instead.', html: '<p><a class="btn" href="/image-to-text">🔎 Open Image to Text (OCR)</a></p>' };
    return { files, rows: [['Pages', String(parts.length)], ['Words', words.toLocaleString('en-IN')], ['Characters', chars.toLocaleString('en-IN')]], html: `<div class="mt-code"><textarea readonly rows="14" spellcheck="false" style="width:100%;font-size:.9rem;padding-right:110px">${esc(all)}</textarea><button type="button" class="btn btn-sm" onclick="navigator.clipboard.writeText(this.previousElementSibling.value);this.textContent='✅ Copied'">📋 Copy</button></div>` };
  },
  'pdf-page-counter': async (files) => {
    const rows: [string, string][] = [];
    let total = 0;
    for (const f of files.slice(0, 100)) {
      try {
        const doc = await loadDoc(await readFile(f));
        const n = doc.getPageCount(); total += n;
        const p0 = doc.getPage(0).getSize();
        rows.push([f.name, `${n} page${n === 1 ? '' : 's'} · ${sizeName(p0.width, p0.height)} · ${size(f.size)}`]);
      } catch (e) { rows.push([f.name, (e as Error).message]); }
    }
    return { rows: files.length > 1 ? [['Total pages', `${total} in ${files.length} files`], ...rows] : rows, note: files.length > 1 ? '' : 'Add more PDFs at once to get a total.' };
  },
  'pdf-metadata-editor': async ([f], o) => {
    const doc = await loadDoc(await readFile(f));
    const cur: [string, string | undefined][] = [['Title', doc.getTitle()], ['Author', doc.getAuthor()], ['Subject', doc.getSubject()], ['Keywords', doc.getKeywords()], ['Creator (app)', doc.getCreator()], ['Producer', doc.getProducer()], ['Created', doc.getCreationDate()?.toLocaleString('en-IN')], ['Modified', doc.getModificationDate()?.toLocaleString('en-IN')]];
    const set = (v: unknown, fn: (s: string) => void) => { const s = String(v ?? '').trim(); if (s) fn(s); };
    set(o.title, (s) => doc.setTitle(s, { showInWindowTitleBar: true }));
    set(o.author, (s) => doc.setAuthor(s));
    set(o.subject, (s) => doc.setSubject(s));
    set(o.keywords, (s) => doc.setKeywords(s.split(/\s*,\s*/)));
    doc.setModificationDate(new Date());
    const bytes = await doc.save({ useObjectStreams: true });
    return { rows: cur.map(([k, v]) => [k, v || '–']), files: [{ name: `${base(f)}.pdf`, blob: pdfBlob(bytes) }], note: 'The table shows what the file has now. Fill a box to change it; empty boxes keep the current value.' };
  },
  'remove-pdf-metadata': async ([f]) => {
    const doc = await loadDoc(await readFile(f));
    const had = [doc.getTitle(), doc.getAuthor(), doc.getSubject(), doc.getKeywords(), doc.getCreator(), doc.getProducer()].filter(Boolean).length;
    doc.setTitle(''); doc.setAuthor(''); doc.setSubject(''); doc.setKeywords([]); doc.setCreator(''); doc.setProducer('');
    const epoch = new Date(0); doc.setCreationDate(epoch); doc.setModificationDate(epoch);
    // XMP metadata (a second copy some apps write) lives in the catalog.
    const { PDFName } = await loadPdfLib();
    doc.catalog.delete(PDFName.of('Metadata'));
    const bytes = await doc.save({ useObjectStreams: true });
    return { files: [{ name: `${base(f)}-clean.pdf`, blob: pdfBlob(bytes) }], rows: [['Fields removed', `${had} (title, author, app, dates…)`], ['XMP metadata', 'Removed'], ['Size', `${size(f.size)} → ${size(bytes.length)}`]], note: 'Page content is untouched. Names typed inside the pages themselves are not changed.' };
  },
  'delete-pdf-pages': async ([f], o) => {
    const n = (await loadDoc(await readFile(f))).getPageCount();
    const del = pickPages(String(o.pages ?? ''), n);
    if (!String(o.pages ?? '').trim()) return { rows: [['Pages', String(n)]], note: 'Type the pages to delete, e.g. 2, 5-7 or "last".' };
    if (!del) return { error: `Use page numbers between 1 and ${n}, e.g. 2, 5-7.` };
    const keep = Array.from({ length: n }, (_, i) => i + 1).filter((p) => !del.includes(p));
    if (!keep.length) return { error: 'That would delete every page.' };
    return { files: [{ name: `${base(f)}-edited.pdf`, blob: pdfBlob(await copyPages(f, keep)) }], rows: [['Pages before', String(n)], ['Deleted', del.join(', ')], ['Pages after', String(keep.length)]] };
  },
  'extract-pdf-pages': async ([f], o) => {
    const n = (await loadDoc(await readFile(f))).getPageCount();
    const want = pickPages(String(o.pages ?? ''), n);
    if (!want) return { error: `Use page numbers between 1 and ${n}, e.g. 1-3, 8, or "odd" / "even".` };
    if (o.separate) {
      const files = [];
      for (const p of want.slice(0, 300)) files.push({ name: `${base(f)}-page-${p}.pdf`, blob: pdfBlob(await copyPages(f, [p])) });
      return { files, rows: [['Pages', `${want.length} separate PDFs`]] };
    }
    return { files: [{ name: `${base(f)}-pages.pdf`, blob: pdfBlob(await copyPages(f, want)) }], rows: [['From', `${n} pages`], ['Extracted', `${want.length} page${want.length === 1 ? '' : 's'}: ${want.length > 20 ? want.slice(0, 20).join(', ') + '…' : want.join(', ')}`]] };
  },
  'reverse-pdf': async ([f]) => {
    const n = (await loadDoc(await readFile(f))).getPageCount();
    return { files: [{ name: `${base(f)}-reversed.pdf`, blob: pdfBlob(await copyPages(f, Array.from({ length: n }, (_, i) => n - i))) }], rows: [['Pages', `${n}, now last to first`]] };
  },
  'pdf-pages-per-sheet': async ([f], o) => {
    const { PDFDocument, rgb } = await loadPdfLib();
    const src = await loadDoc(await readFile(f));
    const per = Number(o.per) || 2, n = src.getPageCount();
    const [pw, ph] = PAPER[String(o.paper || 'a4')] ?? PAPER.a4;
    const cols = per === 2 ? 2 : per === 6 ? 2 : per === 9 ? 3 : 2, rowsN = Math.ceil(per / cols);
    // 2-up goes landscape so two portrait pages sit side by side; 4/6/9-up stay portrait.
    const [W, H] = per === 2 ? [ph, pw] : [pw, ph];
    const out = await PDFDocument.create();
    const embedded = await out.embedPages(src.getPages());
    const m = 18, gap = 10, cw = (W - 2 * m - (cols - 1) * gap) / cols, ch = (H - 2 * m - (rowsN - 1) * gap) / rowsN;
    for (let i = 0; i < n; i += per) {
      const sheet = out.addPage([W, H]);
      for (let k = 0; k < per && i + k < n; k++) {
        const e = embedded[i + k], c = k % cols, r = Math.floor(k / cols);
        const s = Math.min(cw / e.width, ch / e.height), w = e.width * s, h = e.height * s;
        const x = m + c * (cw + gap) + (cw - w) / 2, y = H - m - (r + 1) * ch - r * gap + (ch - h) / 2;
        sheet.drawPage(e, { x, y, width: w, height: h });
        if (o.border !== false) sheet.drawRectangle({ x, y, width: w, height: h, borderColor: rgb(0.75, 0.75, 0.8), borderWidth: 0.6 });
      }
    }
    const bytes = await out.save({ useObjectStreams: true });
    return { files: [{ name: `${base(f)}-${per}-up.pdf`, blob: pdfBlob(bytes) }], rows: [['Pages', `${n} → ${Math.ceil(n / per)} sheets`], ['Paper saved', `${Math.round((1 - Math.ceil(n / per) / n) * 100)}%`]] };
  },
  'pdf-to-png': async ([f], o) => {
    const doc = await openPdfJs(await readFile(f));
    const want = pickPages(String(o.pages || 'all'), doc.numPages);
    if (!want) { closePdf(doc); return { error: `Use page numbers between 1 and ${doc.numPages}.` }; }
    const scale = (Number(o.dpi) || 150) / 72, files: { name: string; blob: Blob }[] = [];
    let first: HTMLCanvasElement | undefined;
    for (const p of want.slice(0, 200)) {
      const c = await renderPage(doc, p, scale, { white: !o.transparent });
      files.push({ name: `${base(f)}-page-${p}.png`, blob: await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png')) });
      if (!first) first = c; else c.width = c.height = 1;
    }
    closePdf(doc);
    return { canvas: first, previewOnly: true, files, rows: [['Pages', `${files.length} PNG image${files.length === 1 ? '' : 's'}`], ['Resolution', `${o.dpi || 150} DPI (${first?.width}×${first?.height}px for page ${want[0]})`]] };
  },
  'grayscale-pdf': async ([f], o) => {
    const { PDFDocument } = await loadPdfLib();
    const src = await openPdfJs(await readFile(f));
    const out = await PDFDocument.create();
    const dpi = Number(o.dpi) || 150;
    for (let i = 1; i <= src.numPages; i++) {
      const page = await src.getPage(i);
      const vp = page.getViewport({ scale: 1, rotation: page.rotate });
      const c = await renderPage(src, i, dpi / 72);
      const x = c.getContext('2d')!, d = x.getImageData(0, 0, c.width, c.height), px = d.data;
      for (let j = 0; j < px.length; j += 4) { const g = 0.2126 * px[j] + 0.7152 * px[j + 1] + 0.0722 * px[j + 2]; px[j] = px[j + 1] = px[j + 2] = g; }
      x.putImageData(d, 0, 0);
      const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.85));
      const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
      out.addPage([vp.width, vp.height]).drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
      c.width = c.height = 1;
    }
    closePdf(src);
    const bytes = await out.save({ useObjectStreams: true });
    return { files: [{ name: `${base(f)}-grayscale.pdf`, blob: pdfBlob(bytes) }], rows: [['Pages', String(out.getPageCount())], ['Size', `${size(f.size)} → ${size(bytes.length)}`]], note: 'Pages are turned into images, so text can no longer be selected. Good for printing.' };
  },
};
const editMeta = F['pdf-metadata-editor'];
F['pdf-metadata-editor'] = (files, o) => (o.wipe ? F['remove-pdf-metadata'](files, o) : editMeta(files, o));
export default F;
