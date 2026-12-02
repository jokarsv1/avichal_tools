/**
 * "Drop any file" on the home page: which tools to offer for each kind of file, best first.
 * Slugs that don't exist (yet) are skipped automatically.
 */
import { LIVE_TOOLS, getCategory } from './tools';

export type DropKind = 'pdf' | 'image' | 'heic' | 'video' | 'audio' | 'csv' | 'json' | 'text' | 'zip' | 'other';

const MAP: Record<DropKind, string[]> = {
  pdf: ['compress-pdf', 'merge-pdf', 'pdf-to-jpg', 'split-pdf', 'edit-pdf', 'sign-pdf', 'unlock-pdf', 'pdf-to-text', 'organize-pdf', 'rotate-pdf', 'protect-pdf', 'pdf-page-counter'],
  image: ['image-compressor', 'resize-image-to-kb', 'exam-photo-resizer', 'resize-image', 'crop-image', 'image-converter', 'background-remover', 'jpg-to-pdf', 'image-to-text', 'passport-photo-maker', 'exif-viewer', 'image-to-base64'],
  heic: ['heic-to-jpg', 'image-compressor', 'jpg-to-pdf', 'resize-image'],
  video: ['compress-video', 'trim-video', 'video-to-mp3', 'video-to-gif', 'mov-to-mp4', 'remove-audio-from-video', 'video-frame-extractor'],
  audio: ['audio-cutter', 'audio-volume-booster', 'audio-speed-changer', 'audio-info'],
  csv: ['csv-viewer', 'csv-to-json', 'csv-cleaner', 'csv-to-sql', 'csv-to-markdown-table'],
  json: ['json-formatter', 'json-to-csv', 'json-to-typescript', 'json-to-yaml'],
  text: ['word-counter', 'case-converter', 'remove-duplicate-lines', 'find-and-replace'],
  zip: ['zip-extractor', 'file-type-detector'],
  other: ['file-type-detector', 'file-hash-checker', 'hex-viewer', 'zip-creator'],
};

export interface DropTool { u: string; n: string; i: string; c: string }

export function dropMap(): Record<DropKind, DropTool[]> {
  const bySlug = new Map(LIVE_TOOLS.map((t) => [t.slug, t]));
  const out = {} as Record<DropKind, DropTool[]>;
  for (const [k, slugs] of Object.entries(MAP) as [DropKind, string[]][]) {
    out[k] = slugs.map((s) => bySlug.get(s)).filter((t) => !!t).slice(0, 7).map((t) => ({ u: `/${t!.slug}`, n: t!.name, i: t!.icon, c: getCategory(t!.category).color }));
  }
  return out;
}
