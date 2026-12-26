import type { HardFilters } from '../types';
import { labelOf, PET_TYPES } from './questions';

/** "יש חיית מחמד: כלב, חתול · details", or null for someone without a pet. */
export function petSummary(f: HardFilters): string | null {
  if (!f.hasPet) return null;
  const kinds = (f.petTypes ?? []).map((id) => labelOf(PET_TYPES, id)).join(', ');
  return ['יש חיית מחמד' + (kinds ? `: ${kinds}` : ''), f.petDetails].filter(Boolean).join(' · ');
}
