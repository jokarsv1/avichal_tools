/** Audio jobs on decoded PCM: volume, normalise, speed/pitch, reverse, mono, fades, convert, info; tone and noise generators. */
import type { Opts } from '../types';

type Out = { rows?: [string, string][]; html?: string; note?: string; files?: { name: string; blob: Blob }[]; error?: string; out?: string };
/** Plain PCM, so the maths works in Node tests as well as browsers. */
export interface Pcm { rate: number; ch: Float32Array[] }
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const base = (f: File) => f.name.replace(/\.[^.]+$/, '');
export const fmtDur = (s: number) => { const m = Math.floor(s / 60), r = s - m * 60; return `${m}:${r.toFixed(1).padStart(4, '0')}`; };
export const db = (x: number) => (x > 0 ? 20 * Math.log10(x) : -Infinity);

/* ---------- Encoding ---------- */
export function wav(p: Pcm): Uint8Array {
  const n = p.ch[0]?.length ?? 0, c = p.ch.length, data = n * c * 2;
  const b = new ArrayBuffer(44 + data), v = new DataView(b);
  const str = (o: number, s: string) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + data, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, c, true); v.setUint32(24, p.rate, true);
  v.setUint32(28, p.rate * c * 2, true); v.setUint16(32, c * 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, data, true);
  let o = 44;
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) { const s = Math.max(-1, Math.min(1, p.ch[k][i])); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
  return new Uint8Array(b);
}
async function encode(p: Pcm, fmt: string, kbps = 192): Promise<{ blob: Blob; ext: string }> {
  if (fmt === 'wav') return { blob: new Blob([wav(p) as BlobPart], { type: 'audio/wav' }), ext: 'wav' };
  const { ensureEncoders, loadMediabunny } = await import('../../lib/media');
  await ensureEncoders();
  const mb = await loadMediabunny();
  const buf = new AudioBuffer({ length: p.ch[0].length, numberOfChannels: p.ch.length, sampleRate: p.rate });
  p.ch.forEach((d, i) => buf.copyToChannel(d as Float32Array<ArrayBuffer>, i));
  const output = new mb.Output({ format: fmt === 'mp3' ? new mb.Mp3OutputFormat() : new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mb.BufferTarget() });
  const source = new mb.AudioBufferSource({ codec: fmt === 'mp3' ? 'mp3' : 'aac', bitrate: kbps * 1000 });
  output.addAudioTrack(source);
  await output.start(); await source.add(buf); source.close(); await output.finalize();
  return { blob: new Blob([output.target.buffer!], { type: fmt === 'mp3' ? 'audio/mpeg' : 'audio/mp4' }), ext: fmt === 'mp3' ? 'mp3' : 'm4a' };
}
async function decode(f: File): Promise<Pcm> {
  const ctx = new AudioContext();
  try {
    const b = await ctx.decodeAudioData(await f.arrayBuffer());
    return { rate: b.sampleRate, ch: Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, i) => b.getChannelData(i).slice()) };
  } catch { throw new Error('This file could not be decoded. Try MP3, M4A, WAV, OGG, FLAC or an MP4 video.'); }
  finally { ctx.close(); }
}

/* ---------- DSP ---------- */
export const peak = (p: Pcm) => { let m = 0; for (const d of p.ch) for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > m) m = a; } return m; };
export const rms = (p: Pcm) => { let s = 0, n = 0; for (const d of p.ch) { for (let i = 0; i < d.length; i++) s += d[i] * d[i]; n += d.length; } return n ? Math.sqrt(s / n) : 0; };
export const gain = (p: Pcm, g: number): Pcm => ({ rate: p.rate, ch: p.ch.map((d) => d.map((x) => x * g)) });
/** Soft limiter: transparent below 0.8, smoothly squeezes louder samples under 1.0 instead of clipping. */
export const limit = (p: Pcm): Pcm => ({ rate: p.rate, ch: p.ch.map((d) => d.map((x) => { const a = Math.abs(x); return a <= 0.8 ? x : Math.sign(x) * (0.8 + 0.2 * Math.tanh((a - 0.8) / 0.2)); })) });
/** Linear resample (also used for "tape" speed changes, where pitch moves with speed). */
export function resample(d: Float32Array, ratio: number): Float32Array {
  const n = Math.max(1, Math.floor(d.length / ratio)), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i * ratio, j = Math.floor(x), t = x - j; out[i] = (d[j] ?? 0) * (1 - t) + (d[j + 1] ?? d[j] ?? 0) * t; }
  return out;
}
/**
 * WSOLA time-stretch: change duration without changing pitch. Frames of ~46 ms are overlap-added with a Hann window;
 * each next frame is searched within ±12 ms for the best match with what's already written, so there's no phasey echo.
 * Channels share the same alignment (from their mix) so stereo stays in sync.
 */
export function stretch(p: Pcm, speed: number): Pcm {
  if (Math.abs(speed - 1) < 1e-3) return p;
  const N = 2 ** Math.round(Math.log2(p.rate * 0.046)), H = N / 2, S = Math.round(p.rate * 0.012);
  const len = p.ch[0].length, outLen = Math.ceil(len / speed) + N;
  const mix = new Float32Array(len); for (const d of p.ch) for (let i = 0; i < len; i++) mix[i] += d[i] / p.ch.length;
  const win = new Float32Array(N).map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  const out = p.ch.map(() => new Float32Array(outLen)), norm = new Float32Array(outLen);
  let prev = 0;
  for (let o = 0; o + N < outLen; o += H) {
    const ideal = Math.round((o * speed)), target = prev + H;
    let best = Math.min(Math.max(0, ideal), Math.max(0, len - N));
    if (o > 0) {
      let bestScore = -Infinity;
      const lo = Math.max(0, ideal - S), hi = Math.min(len - N, ideal + S);
      for (let c = lo; c <= hi; c += 2) {
        let sc = 0; for (let i = 0; i < H; i += 4) sc += mix[c + i] * (mix[target + i] ?? 0);
        if (sc > bestScore) { bestScore = sc; best = c; }
      }
    }
    if (best + N > len) break;
    for (let k = 0; k < p.ch.length; k++) { const d = p.ch[k], od = out[k]; for (let i = 0; i < N; i++) od[o + i] += d[best + i] * win[i]; }
    for (let i = 0; i < N; i++) norm[o + i] += win[i];
    prev = best;
  }
  const n = Math.min(outLen, Math.round(len / speed));
  return { rate: p.rate, ch: out.map((od) => { const r = od.subarray(0, n); for (let i = 0; i < n; i++) if (norm[i] > 1e-3) r[i] /= norm[i]; return r.slice(); }) };
}
export const reverse = (p: Pcm): Pcm => ({ rate: p.rate, ch: p.ch.map((d) => d.slice().reverse()) });
export const mono = (p: Pcm): Pcm => { const n = p.ch[0].length, m = new Float32Array(n); for (const d of p.ch) for (let i = 0; i < n; i++) m[i] += d[i] / p.ch.length; return { rate: p.rate, ch: [m] }; };
export function fade(p: Pcm, inS: number, outS: number, curve = 'linear'): Pcm {
  const fi = Math.round(inS * p.rate), fo = Math.round(outS * p.rate);
  const shape = (t: number) => (curve === 'log' ? Math.sin((t * Math.PI) / 2) : curve === 'exp' ? t * t : t);
  return { rate: p.rate, ch: p.ch.map((d) => { const n = d.length, r = d.slice(); for (let i = 0; i < n; i++) { let g = 1; if (fi && i < fi) g = shape(i / fi); if (fo && i >= n - fo) g = Math.min(g, shape((n - 1 - i) / fo)); r[i] *= g; } return r; }) };
}
/** Trim leading/trailing silence below `thresh` dB, keeping `pad` seconds. */
export function trimSilence(p: Pcm, thresh = -45, pad = 0.15): Pcm {
  const t = 10 ** (thresh / 20), n = p.ch[0].length;
  const loud = (i: number) => p.ch.some((d) => Math.abs(d[i]) > t);
  let a = 0; while (a < n && !loud(a)) a++;
  let b = n - 1; while (b > a && !loud(b)) b--;
  const k = Math.round(pad * p.rate);
  a = Math.max(0, a - k); b = Math.min(n, b + k + 1);
  return { rate: p.rate, ch: p.ch.map((d) => d.slice(a, b)) };
}

/* ---------- Generators ---------- */
export function tone(o: Opts): Pcm {
  const rate = 44100, dur = Math.min(60, Math.max(0.1, Number(o.dur) || 3)), n = Math.round(rate * dur), d = new Float32Array(n);
  const f = Math.min(22000, Math.max(1, Number(o.freq) || 440)), v = Math.min(1, Math.max(0, (o.vol === undefined || o.vol === '' ? 50 : Number(o.vol)) / 100)), w = String(o.wave || 'sine');
  const ramp = Math.round(rate * 0.01);
  for (let i = 0; i < n; i++) {
    const ph = (i * f / rate) % 1;
    let s = w === 'square' ? (ph < 0.5 ? 1 : -1) : w === 'sawtooth' ? 2 * ph - 1 : w === 'triangle' ? 1 - 4 * Math.abs(ph - 0.5) : Math.sin(2 * Math.PI * ph);
    if (w !== 'sine') s *= 0.6; // harsh waves are louder at the same peak
    const env = Math.min(1, i / ramp, (n - 1 - i) / ramp);
    d[i] = s * v * env;
  }
  return { rate, ch: [d] };
}
export function noise(o: Opts, seed = 1): Pcm {
  const rate = 44100, dur = Math.min(300, Math.max(1, Number(o.dur) || 30)), n = Math.round(rate * dur), d = new Float32Array(n), kind = String(o.color || 'white');
  let x = seed >>> 0 || 1; const rnd = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) / 4294967296) * 2 - 1; };
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
  for (let i = 0; i < n; i++) {
    const w = rnd();
    if (kind === 'pink') { b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926; }
    else if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    else d[i] = w * 0.5;
  }
  const v = Math.min(1, Math.max(0, (o.vol === undefined || o.vol === '' ? 50 : Number(o.vol)) / 100)), ramp = rate;
  for (let i = 0; i < n; i++) d[i] *= v * Math.min(1, i / ramp, (n - 1 - i) / ramp);
  return { rate, ch: [d] };
}
function player(blob: Blob, name: string): string {
  const url = URL.createObjectURL(blob);
  return `<audio controls src="${url}" style="width:100%"></audio><p><a class="btn btn-primary" href="${url}" download="${esc(name)}">⬇ Download ${esc(name)}</a></p>`;
}

/* ---------- File tools ---------- */
type FileFn = (files: File[], o: Opts) => Promise<Out>;
const done = async (f: File, p: Pcm, o: Opts, suffix: string, rows: [string, string][] = [], note = ''): Promise<Out> => {
  const fmt = String(o.format || 'mp3');
  const { blob, ext } = await encode(p, fmt, Number(o.kbps) || 192);
  const name = `${base(f)}-${suffix}.${ext}`;
  return { files: [{ name, blob }], html: player(blob, name).replace(/<p>.*<\/p>/, ''), rows: [...rows, ['Length', fmtDur(p.ch[0].length / p.rate)], ['File', `${ext.toUpperCase()}, ${(blob.size / 1048576).toFixed(2)} MB`]], note };
};

const F: Record<string, FileFn> = {
  'audio-volume-booster': async ([f], o) => {
    const p = await decode(f), g = 10 ** ((Number(o.db) || 0) / 20), pk = peak(p);
    let r = gain(p, g);
    const clipped = pk * g > 1;
    if (o.limit !== false) r = limit(r);
    return done(f, r, o, 'louder', [['Change', `${Number(o.db) > 0 ? '+' : ''}${o.db} dB (×${g.toFixed(2)})`], ['Peak before', `${db(pk).toFixed(1)} dB`]], clipped && o.limit === false ? '⚠️ Some peaks go over 0 dB and will crackle. Turn on "Prevent distortion".' : '');
  },
  'normalize-audio': async ([f], o) => {
    const p = await decode(f), pk = peak(p);
    if (!pk) return { error: 'This audio is completely silent.' };
    const mode = String(o.mode || 'peak');
    const g = mode === 'loud' ? Math.min(10 ** (24 / 20), 10 ** ((Number(o.target ?? -16) - db(rms(p))) / 20)) : 10 ** ((Number(o.peak ?? -1)) / 20) / pk;
    let r = gain(p, g); if (mode === 'loud') r = limit(r);
    return done(f, r, o, 'normalized', [['Peak before', `${db(pk).toFixed(1)} dB`], ['Gain applied', `${db(g) >= 0 ? '+' : ''}${db(g).toFixed(1)} dB`], ['Peak after', `${db(peak(r)).toFixed(1)} dB`]]);
  },
  'audio-speed-changer': async ([f], o) => {
    const p = await decode(f), sp = Math.min(4, Math.max(0.25, Number(o.speed) || 1));
    const r = o.pitch === false ? { rate: p.rate, ch: p.ch.map((d) => resample(d, sp)) } : stretch(p, sp);
    return done(f, r, o, `${sp}x`, [['Speed', `${sp}× (${o.pitch === false ? 'pitch changes, like a tape' : 'same pitch'})`], ['Was', fmtDur(p.ch[0].length / p.rate)]]);
  },
  'audio-pitch-changer': async ([f], o) => {
    const p = await decode(f), st = Math.max(-12, Math.min(12, Number(o.semi) || 0)), ratio = 2 ** (st / 12);
    // Stretch by the ratio (same pitch), then resample back to the original length: pitch moves, tempo stays.
    const s = stretch(p, 1 / ratio);
    const r = { rate: p.rate, ch: s.ch.map((d) => resample(d, ratio)) };
    return done(f, r, o, `pitch${st >= 0 ? '+' : ''}${st}`, [['Pitch', `${st >= 0 ? '+' : ''}${st} semitone${Math.abs(st) === 1 ? '' : 's'}`]]);
  },
  'reverse-audio': async ([f], o) => done(f, reverse(await decode(f)), o, 'reversed'),
  'stereo-to-mono': async ([f], o) => { const p = await decode(f); return done(f, mono(p), o, 'mono', [['Channels', `${p.ch.length} → 1`]], p.ch.length === 1 ? 'This file was already mono.' : ''); },
  'audio-fade-in-out': async ([f], o) => done(f, fade(await decode(f), Number(o.fin) || 0, Number(o.fout) || 0, String(o.curve || 'linear')), o, 'faded', [['Fade in', `${o.fin || 0} s`], ['Fade out', `${o.fout || 0} s`]]),
  'trim-silence': async ([f], o) => { const p = await decode(f), r = trimSilence(p, Number(o.thresh) || -45); return done(f, r, o, 'trimmed', [['Removed', `${((p.ch[0].length - r.ch[0].length) / p.rate).toFixed(2)} s of silence`]]); },
  'audio-converter': async ([f], o) => { const p = await decode(f); return done(f, p, o, 'converted', [['From', `${f.name.split('.').pop()?.toUpperCase()}, ${(f.size / 1048576).toFixed(2)} MB`]]); },
  'audio-info': async ([f]) => {
    const { probe } = await import('../../lib/media');
    let info: any = null; try { info = await probe(f); } catch { /* decode below still works for most files */ }
    const p = await decode(f), dur = p.ch[0].length / p.rate, pk = peak(p), r = rms(p);
    const clip = p.ch.reduce((t, d) => { let c = 0; for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) >= 0.999) c++; return t + c; }, 0);
    return { rows: [['File', `${f.name}, ${(f.size / 1048576).toFixed(2)} MB`], ['Duration', `${fmtDur(dur)} (${dur.toFixed(2)} s)`], ['Format', [info?.format, info?.audioCodec].filter(Boolean).join(' · ') || f.type || '–'], ['Average bitrate', `${Math.round((f.size * 8) / dur / 1000)} kbps`], ['Sample rate', `${p.rate.toLocaleString('en-IN')} Hz (as decoded)`], ['Channels', p.ch.length === 1 ? 'Mono' : 'Stereo'], ['Peak level', `${db(pk).toFixed(1)} dBFS`], ['Average loudness (RMS)', `${db(r).toFixed(1)} dBFS`], ['Clipped samples', clip ? `${clip.toLocaleString('en-IN')} ⚠️` : 'None']], note: pk < 0.3 ? 'Quiet recording: Volume Booster or Normalize Audio can bring it up.' : '' };
  },
};

/* ---------- Generators (gen kind: options in, playable audio out) ---------- */
export const GEN: Record<string, (o: Opts) => Out> = {
  'tone-generator': (o) => { const p = tone(o), name = `tone-${o.freq || 440}hz.wav`; return { html: player(new Blob([wav(p) as BlobPart], { type: 'audio/wav' }), name), note: 'Start with low volume: high tones can be harsh on headphones.' }; },
  'white-noise-generator': (o) => { const p = noise(o, Date.now()), name = `${o.color || 'white'}-noise.wav`; return { html: player(new Blob([wav(p) as BlobPart], { type: 'audio/wav' }), name), note: 'Press play, or download it and loop it while you study or sleep.' }; },
};
const ALIASES = ['wav-to-mp3', 'mp3-to-wav', 'm4a-to-mp3', 'ogg-to-mp3', 'flac-to-mp3', 'opus-to-mp3'];
const boost = F['audio-volume-booster'];
F['audio-volume-booster'] = (files, o) => (o.how && o.how !== 'boost' ? F['normalize-audio'](files, { ...o, mode: String(o.how) }) : boost(files, o));
// Audio and video details on one page: video files go to the video reader, everything else to the audio one.
F['media-info'] = async (files, o) => {
  const f = files[0];
  if (f && (f.type.startsWith('video/') || /\.(mp4|mov|mkv|webm|avi|m4v|3gp)$/i.test(f.name))) return ((await import('./video.ts')).default as any)['video-info'](files, o);
  return F['audio-info'](files, o);
};
export default { ...F, ...GEN, ...Object.fromEntries(ALIASES.map((s) => [s, F['audio-converter']])) };
