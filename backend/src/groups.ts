import { randomUUID } from 'node:crypto';
import { BadRequest, handle, text } from './http.js';
import { Router } from 'express';
import type { Query } from './db.js';

export const groups = Router();

/** Demo profiles accept at once; everyone else is only invited. RLS rejects anything else. */
const invite = (q: Query, groupId: string, by: string, profileId: string) =>
  q(
    `insert into group_members (group_id, profile_id, invited_by, status)
     values ($1, $2, $3, case when is_demo_profile($2) then 'accepted' else 'invited' end)`,
    [groupId, profileId, by],
  );

/** My groups and invitations. RLS limits every row to groups I belong to. */
groups.get('/', handle(async (q) => ({
  // last_* feed the Chats list (latest activity); they are null while the group has no message or I have not joined yet (RLS).
  groups: await q(
    `select g.id, g.name, g.created_at, group_chat_open(g.id) as chat_open,
            (select m.sent_at from group_messages m where m.group_id = g.id order by m.sent_at desc limit 1) as last_at,
            (select m.body from group_messages m where m.group_id = g.id order by m.sent_at desc limit 1) as last_body,
            (select m.sender_id from group_messages m where m.group_id = g.id order by m.sent_at desc limit 1) as last_sender
     from groups g
     where exists (select 1 from group_members m where m.group_id = g.id)
     order by coalesce((select max(m.sent_at) from group_messages m where m.group_id = g.id), g.created_at) desc`,
  ),
  members: await q('select group_id, profile_id, status, invited_by from group_members order by created_at'),
  // Accepted members of groups I joined, two by two (empty for invitations).
  // Who could join a group of three as its fourth.
  fourth: await q('select g.id as group_id, c.profile_id from groups g cross join lateral group_fourth_candidates(g.id) as c(profile_id)'),
  matchPairs: await q('select a, b, score from my_group_match_pairs()'),
  pairs: await q('select g.id as group_id, p.a, p.b, p.matched, p.score from groups g cross join lateral group_pairs(g.id) p'),
})));

groups.post('/', handle(async (q, user, req) => {
  const ids: unknown = req.body?.memberIds;
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 2) throw new BadRequest('invalid group');
  const memberIds = [...new Set(ids.map((x) => text(x, 200)))].filter((x) => x !== user.id);
  const id = randomUUID();
  // Groups are shown by their members' names; the column is left over and only needs some text.
  await q("insert into groups (id, name, created_by) values ($1, '-', $2)", [id, user.id]);
  await q("insert into group_members (group_id, profile_id, invited_by, status) values ($1, $2, $2, 'accepted')", [id, user.id]);
  for (const profileId of memberIds) await invite(q, id, user.id, profileId);
  return { id };
}));

groups.post('/:id/members', handle(async (q, user, req) => {
  await invite(q, text(req.params.id, 36), user.id, text(req.body?.profileId, 200));
}));

groups.put('/:id/accept', handle(async (q, user, req) => {
  await q("update group_members set status = 'accepted' where group_id = $1 and profile_id = $2", [text(req.params.id, 36), user.id]);
}));

/** Leaves the group, or declines an invitation. */
groups.delete('/:id/membership', handle(async (q, user, req) => {
  await q('delete from group_members where group_id = $1 and profile_id = $2', [text(req.params.id, 36), user.id]);
}));

groups.get('/:id/messages', handle(async (q, _user, req) =>
  q('select id, sender_id, body, sent_at from group_messages where group_id = $1 order by sent_at', [text(req.params.id, 36)]),
));

groups.post('/:id/messages', handle(async (q, user, req) => {
  await q('insert into group_messages (id, group_id, sender_id, body) values ($1, $2, $3, $4)', [
    text(req.body?.id, 36),
    text(req.params.id, 36),
    user.id,
    text(req.body?.body, 4000),
  ]);
}));
