import type { ReactNode } from 'react';
import { useT } from '../i18n';
import { groupCompatibility } from '../matching/group';
import { strongestTrio } from '../matching/groupMatches';
import { matchPercent } from '../matching/preferences';
import { getProfile, useApp } from '../store/useApp';
import { groupUser, useGroups, type Group } from '../store/useGroups';
import type { Profile } from '../types';
import { Avatar, ScoreRing } from './ui';

export interface GroupMatch {
  /** The others; I am part of it too. */
  members: Profile[];
  score: number;
  /** The group that already has exactly these people, if any. */
  group?: Group;
}

/** My group match: the strongest group of three. A list, so that there is simply nothing to show without one. */
export function useGroupMatches(): GroupMatch[] {
  const me = useApp((s) => s.me)!;
  const matches = useApp((s) => s.matches);
  const pairs = useGroups((s) => s.matchPairs);
  const groups = useGroups((s) => s.groups);
  const mine = new Map(matches.flatMap((m) => {
    const p = getProfile(m.profileId);
    return p ? [[m.profileId, matchPercent(me, p)] as const] : [];
  }));
  const ids = strongestTrio(pairs, mine);
  if (!ids) return [];
  const members = ids.map((id) => getProfile(id)!);
  // A group that already holds both of them (with a fourth or not) is this group match's group.
  const group = groups.find((g) => ids.every((id) => g.members.some((m) => m.profileId === id)));
  return [{ members, score: groupCompatibility([me, ...members]).score!, group }];
}

export function GroupMatchList({ items, action }: { items: GroupMatch[]; action: (item: GroupMatch, names: string) => ReactNode }) {
  const { t } = useT();
  return (
    <ul className="space-y-3">
      {items.map((item) => {
        const names = item.members.map((p) => p.name).join(', ');
        const last = item.group?.last;
        // In a group it matters who wrote: my own message is marked as on a personal match, others by name.
        const sender = !last ? '' : last.senderId === groupUser() ? t('matches.you') : `${getProfile(last.senderId)?.name ?? t('groups.someone')}: `;
        return (
          <li key={item.members.map((p) => p.id).join()} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="flex flex-wrap items-center gap-3">
              <span aria-hidden="true" className="flex shrink-0 -space-x-3 rtl:space-x-reverse">
                {item.members.map((p) => (
                  <Avatar key={p.id} photo={p.photo} id={p.id} className="h-11 w-11" />
                ))}
              </span>
              <div className="min-w-[4.5rem] flex-1">
                <h3 className="break-words font-bold"><bdi>{names}</bdi></h3>
                <p className="text-xs text-slate-600">{t('groups.withYou', { n: item.members.length + 1 })}</p>
                {last ? (
                  <p className="truncate text-sm text-slate-700">{sender}<bdi>{last.text}</bdi></p>
                ) : (
                  <p className="text-sm font-medium text-brand-600">{t('matches.sayHi')}</p>
                )}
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
