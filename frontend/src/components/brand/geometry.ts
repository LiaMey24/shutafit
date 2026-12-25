/** Approved Shutafit brand geometry (icon coordinate system: 140 × 140). */

export const BRAND_PURPLE = '#7845b5';
/** Unfilled heart container in light mode (dark mode uses a deep tint of the same hue, see CONTAINER_DARK). */
export const CONTAINER_LIGHT = '#e9def4';
export const CONTAINER_DARK = '#3a2c57';

/** Heart silhouette. */
export const HEART_PATH = 'M70 120 C50 104 12 76 12 44 C12 15 47 6 70 33 C93 6 128 15 128 44 C128 76 90 104 70 120Z';

/** Rounded, house-shaped negative-space cutout. */
export const HOUSE_PATH = 'M44 66 Q41 63 45 59 L66 40 Q70 36 74 40 L95 59 Q99 63 96 66 L96 89 Q96 94 91 94 H49 Q44 94 44 89Z';

/** Closed curved track the liquid follows, clockwise (top centre → right lobe → bottom tip → left lobe). */
export const TRACK_PATH = 'M70 35 C94 12 116 24 114 48 C112 72 91 94 70 107 C49 94 28 72 26 48 C24 24 46 12 70 35Z';

/** Liquid stroke width in icon units. */
export const LIQUID_WIDTH = 60;

/** Pivot of the house cutout (used to close it by scaling to zero). */
export const HOUSE_CENTER = { x: 70, y: 66 } as const;

/** Extent of the heart silhouette (its tip is the docking point on the i). */
export const HEART_BOX = { x: 12, y: 6, width: 116, height: 114 } as const;
export const HEART_TIP = { x: 70, y: 120 } as const;

/** Loading animation. */
export const CIRCUIT_MS = 1550;

/**
 * Completion sequence (milliseconds after the app is ready). There is no separate fill phase: the liquid
 * keeps circulating at its loading speed, its tail eases to a stop over TAIL_STOP_MS, and the stream grows
 * until it has filled the heart (how long that takes depends on where in the cycle the app became ready).
 * The docking starts the moment the heart is full (no hold).
 */
export const TAIL_STOP_MS = 220;
export const REVEAL_MS = 0;
export const DOCK_MS = 1000;
export const RECEDE_MS = 550;
