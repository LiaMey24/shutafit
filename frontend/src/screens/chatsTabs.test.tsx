import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { setCloudUser } from '../store/cloud';
import { useGroups, type Group } from '../store/useGroups';
import { useApp } from '../store/useApp';
import Chats, { GroupChats } from './Chats';

const now = Date.now();
const day = 86_400_000;
const members = (me: 'accepted' | 'invited') => [
  { profileId: 'u-test', status: me, invitedBy: 'u-test' },
  { profileId: 'd1', status: 'accepted' as const, invitedBy: 'u-test' },
];
const groups: Group[] = ([
  { id: 'g-old', name: 'Carmel flat', createdAt: now - 9 * day, members: members('accepted'), last: { ts: now - 3 * day, text: 'When do we meet?', senderId: 'd1' } },
  { id: 'g-new', name: 'Kitchen Crew', createdAt: now - 2 * day, members: members('accepted'), last: { ts: now - 3600_000, text: 'See you at 7', senderId: 'u-test' } },
  { id: 'g-quiet', name: 'Quiet group', createdAt: now - 5 * day, members: members('accepted') },
  { id: 'g-inv', name: 'Only invited', createdAt: now - day, members: members('invited') },
] satisfies Omit<Group, 'pairs' | 'chatOpen' | 'fourth'>[]).map((g) => ({ ...g, pairs: [], chatOpen: true, fourth: [] }));
const render = (tab: 'private' | 'group') =>
  tab === 'group'
    ? renderToStaticMarkup(<MemoryRouter><GroupChats groups={useGroups.getState().groups} myId="u-test" when={() => '10:00'} /></MemoryRouter>)
    : renderToStaticMarkup(<MemoryRouter><Chats /></MemoryRouter>);

describe('Chats tabs', () => {
  beforeEach(() => {
    setCloudUser('u-test');
    useGroups.setState({ groups, loaded: true, messages: {} });
    useApp.setState({ matches: [], messages: {} });
  });

  it('opens on Private chats; both tabs sit under the heading', () => {
    const html = render('private');
    expect(html).toMatch(/aria-pressed="true"[^>]*>[^<]*שיחות פרטיות/);
    expect(html.indexOf('aria-pressed')).toBeGreaterThan(html.indexOf('<h1'));
  });

  it('Group chats lists only joined groups with a message, newest activity first, each opening its own conversation', () => {
    const html = render('group');
    const hrefs = [...html.matchAll(/href="(\/groups\/[^"]+)"/g)].map((m) => m[1]);
    expect(hrefs).toEqual(['/groups/g-new/chat', '/groups/g-old/chat']); // no message yet, or only invited: not a chat
    expect(html).toContain('See you at 7');
    expect(html).not.toContain('Only invited</bdi>');
  });

  it('shows pending invitations as a link to the groups screen, and a search box only when there are groups', () => {
    const html = render('group');
    expect(html).toContain('href="/groups"');
    expect(html).toContain('type="search"');
  });

  it('has its own empty state when I have joined no group', () => {
    useGroups.setState({ groups: [groups[3]], loaded: true });
    const html = render('group');
    expect(html).not.toContain('type="search"');
    expect(html).toContain('href="/groups"');
    expect(html).not.toContain('href="/groups/g-inv"');
  });

  it('Private chats keeps its own empty state (no group content leaks in)', () => {
    const html = render('private');
    expect(html).not.toContain('/groups/g-');
    expect(html).toContain('href="/matches"');
  });
});
