/**
 * "Micro tools": small, focused tools described by data and rendered by one page template
 * (src/pages/[micro].astro). Each definition names a family module in src/micro/impl/ that holds the
 * actual function, loaded only on that tool's page. Pure functions, so they're unit-testable.
 */
import type { CategoryId } from '../data/tools';

export type OptDef = (
  | { id: string; label: string; type: 'select'; options: [value: string, label: string][]; value?: string; hint?: string }
  | { id: string; label: string; type: 'checkbox'; value?: boolean; hint?: string }
  | { id: string; label: string; type: 'number' | 'range'; value?: number; min?: number; max?: number; step?: number; hint?: string; unit?: string }
  | { id: string; label: string; type: 'text' | 'color' | 'date' | 'time' | 'datetime-local'; value?: string; placeholder?: string; hint?: string }
  | { id: string; label: string; type: 'textarea'; value?: string; placeholder?: string; rows?: number; hint?: string }
) & {
  /** Show this option only while another option has one of these values, e.g. { mode: ['decode'] }. */
  show?: Record<string, string[]>;
};

export type MicroKind =
  /** Text in, text (or a list / table) out, live as you type. */
  | 'text'
  /** Options in, generated values out (Generate button + runs on load). */
  | 'gen'
  /** Number/date fields in, answer rows out (shareable URL, embeddable). */
  | 'calc'
  /** One image in, processed image (or info) out. */
  | 'image'
  /** Any file(s) in, information or new files out. */
  | 'file'
  /** Its own interface, in src/micro/ui/<slug>.astro. */
  | 'custom';

export interface MicroDef {
  slug: string;
  name: string;
  /** One-line card text. */
  short: string;
  /** SEO title (brand appended when it fits). Keyword first. */
  title: string;
  /** Meta description, ≤ ~155 characters. */
  description: string;
  category: CategoryId;
  icon: string;
  keywords?: string;
  kind: MicroKind;
  /** Family module in src/micro/impl/ that exports the function under this slug. */
  fam: string;
  opts?: OptDef[];
  /** Text tools: example input loaded on first visit (also used for the "Example" in the guide). */
  sample?: string;
  inLabel?: string;
  outLabel?: string;
  /** How results show: plain text box (default), a list of copyable rows, a label/value table, or HTML. */
  out?: 'text' | 'list' | 'rows' | 'html';
  /** Download name for text output, e.g. "data.json". */
  file?: string;
  /** Image/file tools: accepted types for the file picker. */
  accept?: string;
  multiple?: boolean;
  /** 1–3 sentences shown at the top of the guide (HTML allowed). */
  about?: string;
  faqs?: { q: string; a: string }[];
  steps?: string[];
  /** One-click starts: set options (by id) and/or the input ('in'). */
  presets?: { label: string; set: Record<string, string | number | boolean> }[];
  popular?: boolean;
}

/** What a text/gen function may return. */
export type TextResult = string | {
  out?: string;
  /** Copyable rows, e.g. fancy-text styles: [label, value]. */
  list?: [string, string][];
  /** Read-only answer table: [label, value]. */
  rows?: [string, string][];
  /** Rendered HTML (impl must escape user input). */
  html?: string;
  error?: string;
  note?: string;
};
export type CalcResult = { big?: [string, string]; rows?: [string, string][]; note?: string; error?: string; html?: string };
export type Opts = Record<string, string | number | boolean>;
