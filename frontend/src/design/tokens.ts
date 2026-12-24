/**
 * Shared design tokens (from the approved Stitch design system, "Shutafit — Final UI").
 * Colour values live in tailwind.config.js (brand, ok, no, life, fem, masc); this file maps them to
 * semantic roles so screens never pick colours ad hoc.
 *
 * Rules:
 *  - Unselected options are always neutral gray. Only a SELECTED option gets its semantic colour.
 *  - Never use purple (brand) for ✓ required / ✕ excluded / ○ lifestyle chips.
 *  - A colour is never the only cue: every semantic chip also shows an icon and/or a text label.
 */
export type ChipVariant = 'brand' | 'required' | 'excluded' | 'lifestyle' | 'female' | 'male' | 'any';

/** Classes for a chip that is NOT selected (all variants look the same: neutral gray). */
export const CHIP_NEUTRAL = 'border-slate-300 bg-slate-100 text-slate-700';

/** Classes for a SELECTED chip, by variant. Stronger border + bold text make the selection obvious. */
export const CHIP_SELECTED: Record<ChipVariant, string> = {
  brand: 'border-brand-500 bg-brand-500 text-white',
  required: 'border-2 border-ok-600 bg-ok-50 font-bold text-ok-800',
  excluded: 'border-2 border-no-600 bg-no-50 font-bold text-no-800',
  lifestyle: 'border-2 border-life-600 bg-life-50 font-bold text-life-800',
  female: 'border-2 border-fem-600 bg-fem-50 font-bold text-fem-800',
  male: 'border-2 border-masc-600 bg-masc-50 font-bold text-masc-800',
  /** "Doesn't matter": neutral selected look; its ♀ ♂ symbols keep their own colours. */
  any: 'border-2 border-slate-700 bg-white font-bold text-slate-900',
};

/** Glyph shown inside a chip: [selected, unselected]. Hidden from screen readers (the label is real text). */
export const CHIP_MARK: Record<ChipVariant, [string, string]> = {
  brand: ['✓', ''],
  required: ['✓', ''],
  excluded: ['✕', ''],
  lifestyle: ['●', '○'],
  female: ['♀', '♀'],
  male: ['♂', '♂'],
  any: ['', ''],
};

/** Minimum touch target for every interactive control (WCAG 2.5.5 / Stitch: 48px). */
export const TAP_TARGET = 'min-h-[48px] min-w-[48px]';
