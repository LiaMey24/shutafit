import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PrimaryButton, Section } from '../components/ui';
import { cloudConfigured } from '../lib/neon';
import { MAX_GROUP_SIZE } from '../matching/group';
import { cloudUser } from '../store/cloud';
import { getProfile, useApp } from '../store/useApp';
import { acceptInvite, createGroup, leaveGroup, useGroups } from '../store/useGroups';

export default function Groups() {
  const navigate = useNavigate();
  const matches = useApp((s) => s.matches);
  const groups = useGroups((s) => s.groups);
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const myStatus = (g: (typeof groups)[number]) => g.members.find((m) => m.profileId === cloudUser())?.status;
  const invites = groups.filter((g) => myStatus(g) === 'invited');
  const mine = groups.filter((g) => myStatus(g) === 'accepted');
  const candidates = matches.flatMap((m) => getProfile(m.profileId) ?? []);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch {
      setError('הפעולה לא הצליחה. כדאי לנסות שוב.');
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void run(async () => navigate(`/groups/${await createGroup(name.trim(), picked)}`));
  }

  if (!cloudConfigured) {
    return (
      <div className="space-y-4 px-4 pt-5 pb-4">
        <h1 className="ps-12 text-2xl font-extrabold">הקבוצות שלי</h1>
        <p className="text-slate-600">קבוצות זמינות רק כשמחוברים לחשבון.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 px-4 pt-5 pb-4">
      <h1 className="ps-12 text-2xl font-extrabold">הקבוצות שלי</h1>
      <p role="alert" className="text-sm font-semibold text-coral-700 empty:hidden">{error}</p>

      {invites.length > 0 && (
        <Section title="הזמנות">
          <ul className="space-y-3">
            {invites.map((g) => {
              const inviter = g.members.find((m) => m.profileId === cloudUser())!.invitedBy;
              return (
                <li key={g.id}>
                  <p className="text-sm">
                    <b>{g.name}</b> · הזמנה מאת {getProfile(inviter)?.name ?? 'משתמש/ת'}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" disabled={busy} onClick={() => void run(() => acceptInvite(g.id))} className="rounded-xl bg-brand-600 px-4 py-1.5 text-sm font-semibold text-white" aria-label={`הצטרפות לקבוצה ${g.name}`}>
                      הצטרפות
                    </button>
                    <button type="button" disabled={busy} onClick={() => void run(() => leaveGroup(g.id))} className="rounded-xl bg-slate-100 px-4 py-1.5 text-sm font-semibold" aria-label={`דחיית ההזמנה לקבוצה ${g.name}`}>
                      לא עכשיו
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {mine.length === 0 ? (
        <p className="text-sm text-slate-600">עוד אין קבוצה. אפשר לפתוח אחת עם ההתאמות שלך ולבדוק איך כולם מסתדרים יחד.</p>
      ) : (
        <ul className="space-y-2">
          {mine.map((g) => (
            <li key={g.id}>
              <Link to={`/groups/${g.id}`} className="block rounded-2xl bg-white p-3 shadow-sm">
                <span className="font-bold">{g.name}</span>
                <span className="block text-xs text-slate-600">{g.members.filter((m) => m.status === 'accepted').length} חברים</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Section title="קבוצה חדשה">
        {candidates.length === 0 ? (
          <p className="text-sm text-slate-600">
            כדי לפתוח קבוצה צריך קודם התאמה הדדית. <Link to="/discover" className="font-bold text-brand-600">לגלות שותפים</Link>
          </p>
        ) : (
          <form onSubmit={onSubmit} className="space-y-3">
            <label className="block text-sm font-medium">
              שם הקבוצה
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="mt-1 block w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2" />
            </label>
            <fieldset>
              <legend className="mb-1 text-sm font-medium">את מי להזמין? (עד {MAX_GROUP_SIZE - 1})</legend>
              {candidates.map((p) => (
                <label key={p.id} className="flex items-center gap-2 py-1 text-sm">
                  <input
                    type="checkbox"
                    checked={picked.includes(p.id)}
                    disabled={!picked.includes(p.id) && picked.length >= MAX_GROUP_SIZE - 1}
                    onChange={(e) => setPicked(e.target.checked ? [...picked, p.id] : picked.filter((x) => x !== p.id))}
                  />
                  {p.name}
                </label>
              ))}
            </fieldset>
            <PrimaryButton type="submit" disabled={busy || !name.trim() || picked.length === 0} className="w-full">
              יצירת קבוצה
            </PrimaryButton>
          </form>
        )}
      </Section>
    </div>
  );
}
