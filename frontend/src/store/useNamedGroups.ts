import { useT } from '../i18n';
import { cloudUser } from './cloud';
import { getProfile, useApp } from './useApp';
import { useGroups, type Group } from './useGroups';

/** Groups have no name of their own: each is called after the other people in it. */
export function useNamedGroups(): Group[] {
  const { t } = useT();
  const groups = useGroups((s) => s.groups);
  useApp((s) => s.others); // the names arrive with the other profiles
  const uid = cloudUser();
  return groups.map((g) => ({
    ...g,
    name: g.members.filter((m) => m.profileId !== uid).map((m) => getProfile(m.profileId)?.name ?? t('groups.someone')).join(', ') || t('groups.detailTitle'),
  }));
}
