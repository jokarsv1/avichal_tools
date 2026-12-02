/** Every micro tool, from the per-family definition files. */
import type { MicroDef } from './types';
import { TEXT } from './defs/text.ts';
import { DEV } from './defs/dev.ts';
import { GEN } from './defs/gen.ts';
import { CALC } from './defs/calc.ts';
import { DESIGN } from './defs/design.ts';
import { IMAGE } from './defs/image.ts';

export const MICRO: MicroDef[] = [...TEXT, ...DEV, ...GEN, ...CALC, ...DESIGN, ...IMAGE];

// Catch copy-paste mistakes early: every slug must be unique.
const seen = new Set<string>();
for (const d of MICRO) {
  if (seen.has(d.slug)) throw new Error(`Duplicate micro tool slug: ${d.slug}`);
  seen.add(d.slug);
}
