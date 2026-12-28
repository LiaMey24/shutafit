import type { ReactNode } from 'react';
import { useT } from '../i18n';
import { groupCompatibility } from '../matching/group';
import { groupMatches, MAX_GROUP_MATCHES } from '../matching/groupMatches';
import { cloudUser } from '../store/cloud';
import { getProfile, useApp } from '../store/useApp';
import { useGroups, type Group } from '../store/useGroups';
import type { Profile } from '../types';
import { Avatar, ScoreRing } from './ui';

export interface GroupMatch {
  /** The others; I am part of it too. */
  members: Profile[];
  score: number;
  /** The group that already has exactly these people, if any. */
  group?: Group;
}

/** My group matches, best first. */
export function useGroupMatches(): GroupMatch[] {
  const me = useApp((s) => s.me)!;
  const matches = useApp((s) => s.matches);
  const pairs = useGroups((s) => s.matchPairs);
  const groups = useGroups((s) => s.groups);
  const uid = cloudUser();
  return groupMatches(pairs, matches.map((m) => m.profileId))
    .flatMap((ids) => {
      const members = ids.flatMap((id) => getProfile(id) ?? []);
      if (members.length !== ids.length) return [];
      const all = new Set([uid, ...ids]);
      const group = groups.find((g) => g.members.length === all.size && g.members.every((m) => all.has(m.profileId)));
      return { members, score: groupCompatibility([me, ...members]).score!, group };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_GROUP_MATCHES);
}

export function GroupMatchList({ items, action }: { items: GroupMatch[]; action: (item: GroupMatch, names: string) => ReactNode }) {
  const { t } = useT();
  return (
    <ul className="space-y-3">
      {items.map((item) => {
        const names = item.members.map((p) => p.name).join(', ');
        return (
          <li key={item.members.map((p) => p.id).join()} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="flex shrink-0 -space-x-3 rtl:space-x-reverse">
                {item.members.map((p) => (
                  <Avatar key={p.id} photo={p.photo} id={p.id} className="h-11 w-11" />
                ))}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="break-words font-bold"><bdi>{names}</bdi></h3>
                <p className="text-xs text-slate-600">{t('groups.withYou', { n: item.members.length + 1 })}</p>
              </div>
              <ScoreRing score={item.score} size={44} />
            </div>
            <div className="mt-2">{action(item, names)}</div>
          </li>
        );
      })}
    </ul>
  );
}
