/** Video frames and info, using the browser's own <video> decoder (no upload, no big library). */
import type { Opts } from '../types';

type Out = { rows?: [string, string][]; html?: string; note?: string; files?: { name: string; blob: Blob }[]; error?: string; canvas?: HTMLCanvasElement; previewOnly?: boolean };
const base = (f: File) => f.name.replace(/\.[^.]+$/, '');
const hms = (s: number) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return `${h ? h + ':' : ''}${String(m).padStart(h ? 2 : 1, '0')}:${r.toFixed(2).padStart(5, '0')}`; };
/** "1:23.5", "83.5", "1:02:03" → seconds. */
export const secs = (t: string) => t.split(':').reduce((a, x) => a * 60 + (Number(x) || 0), 0);

async function open(f: File): Promise<HTMLVideoElement> {
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto';
  v.src = URL.createObjectURL(f);
  await new Promise<void>((res, rej) => { v.onloadeddata = () => res(); v.onerror = () => rej(new Error('This browser can\'t play this video. Convert it with MOV to MP4 first, or try Chrome.')); });
  return v;
}
const seek = (v: HTMLVideoElement, t: number) => new Promise<void>((res) => { v.onseeked = () => res(); v.currentTime = Math.min(Math.max(0, t), Math.max(0, v.duration - 0.04)); });

const F: Record<string, (files: File[], o: Opts) => Promise<Out>> = {
  'video-frame-extractor': async ([f], o) => {
    const v = await open(f);
    try {
      const dur = v.duration, mode = String(o.mode || 'every');
      let times: number[];
      if (mode === 'at') times = String(o.at || '0').split(/[,\s]+/).filter(Boolean).map(secs).filter((t) => t <= dur + 0.5);
      else if (mode === 'count') { const n = Math.min(100, Math.max(1, Number(o.count) || 10)); times = Array.from({ length: n }, (_, i) => (dur * (i + 0.5)) / n); }
      else { const step = Math.max(0.1, Number(o.every) || 1); times = []; for (let t = 0; t < dur && times.length < 300; t += step) times.push(t); }
      if (!times.length) return { error: `The video is only ${hms(dur)} long.` };
      const type = o.format === 'png' ? 'image/png' : 'image/jpeg', ext = o.format === 'png' ? 'png' : 'jpg';
      const scale = Math.min(1, (Number(o.max) || 99999) / Math.max(v.videoWidth, v.videoHeight));
      const W = Math.round(v.videoWidth * scale), H = Math.round(v.videoHeight * scale);
      const files: { name: string; blob: Blob }[] = [];
      let first: HTMLCanvasElement | undefined;
      for (const t of times) {
        await seek(v, t);
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        c.getContext('2d')!.drawImage(v, 0, 0, W, H);
        files.push({ name: `${base(f)}-${hms(t).replace(/[:.]/g, '-')}.${ext}`, blob: await new Promise<Blob>((r) => c.toBlob((b) => r(b!), type, 0.92)) });
        if (!first) first = c;
      }
      const strip = files.slice(0, 24).map((x) => `<img src="${URL.createObjectURL(x.blob)}" alt="" loading="lazy">`).join('');
      return { canvas: first, previewOnly: true, files, html: files.length > 1 ? `<div class="vf-strip">${strip}</div>` : '', rows: [['Frames', String(files.length)], ['Size', `${W}×${H}`], ['Video length', hms(dur)]] };
    } finally { URL.revokeObjectURL(v.src); v.removeAttribute('src'); v.load(); }
  },
  'video-info': async ([f]) => {
    const rows: [string, string][] = [['File', `${f.name}, ${(f.size / 1048576).toFixed(2)} MB`]];
    let dur = 0;
    try {
      const { probe } = await import('../../lib/media');
      const i = await probe(f);
      dur = i.duration;
      rows.push(['Container', i.format || f.type || '–'], ['Duration', hms(i.duration)]);
      if (i.hasVideo) rows.push(['Resolution', `${i.width}×${i.height}${i.height >= 2160 ? ' (4K)' : i.height >= 1080 ? ' (Full HD)' : i.height >= 720 ? ' (HD)' : ''}`], ['Orientation', i.width > i.height ? 'Landscape' : i.width < i.height ? 'Portrait (vertical)' : 'Square'], ['Video codec', i.videoCodec ?? 'unknown']);
      rows.push(['Audio', i.hasAudio ? i.audioCodec ?? 'yes' : 'No audio track']);
    } catch {
      const v = await open(f); dur = v.duration;
      rows.push(['Duration', hms(dur)], ['Resolution', `${v.videoWidth}×${v.videoHeight}`]);
      URL.revokeObjectURL(v.src);
    }
    if (dur) rows.push(['Average bitrate', `${((f.size * 8) / dur / 1e6).toFixed(2)} Mbps`]);
    return { rows };
  },
};
export default F;
