import { AREAS } from './questions';
import { areaLabel } from './areas';
import { optionLabel } from '../i18n/labels';
import type { Lang } from '../i18n';

/**
 * Display text of an area id in the interface language. The eight original cities are translated; neighborhoods and
 * text a person typed are shown as written (a neighborhood is "name, city" with the city translated). Stored ids never change.
 */
export function areaText(lang: Lang, id: string): string {
  if (lang === 'he') return areaLabel(id);
  if (AREAS.some((a) => a.id === id)) return optionLabel(lang, AREAS, id);
  const [city, hood] = id.split(':');
  if (hood !== undefined && AREAS.some((a) => a.id === city)) return `${hood}, ${optionLabel(lang, AREAS, city)}`;
  return areaLabel(id);
}
