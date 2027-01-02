import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowIcon } from '../components/icons';
import { useT, type MessageKey } from '../i18n';

/** The same address as in the accessibility statement. */
const EMAIL = 'michelle.mor@mail.huji.ac.il';
/** Change together with the text. */
const UPDATED = '2027-01-02';

/**
 * Privacy policy. Public: opens without login. Every sentence describes what the code does today,
 * so a change to what is stored or who can read it (migrations, routes.ts, cloud.ts) must change the text.
 */
const SECTIONS: { title: MessageKey; items: MessageKey[] }[] = [
  { title: 'privacy.whyTitle', items: ['privacy.whyMatch', 'privacy.whyShow', 'privacy.whyChat'] },
  { title: 'privacy.collectTitle', items: ['privacy.collectAccount', 'privacy.collectProfile', 'privacy.collectLife', 'privacy.collectOlder', 'privacy.collectActivity'] },
  { title: 'privacy.whereTitle', items: ['privacy.whereCloud', 'privacy.wherePhoto', 'privacy.whereReset', 'privacy.whereVerify', 'privacy.whereBrowser', 'privacy.whereLocal'] },
  { title: 'privacy.whoTitle', items: ['privacy.whoProfile', 'privacy.whoEmail', 'privacy.whoSwipes', 'privacy.whoChat', 'privacy.whoGroups', 'privacy.whoReports', 'privacy.whoTeam'] },
  { title: 'privacy.otherTitle', items: ['privacy.otherFonts', 'privacy.otherNone'] },
  { title: 'privacy.controlTitle', items: ['privacy.controlEdit', 'privacy.controlUnmatch', 'privacy.controlDelete'] },
];

export default function Privacy() {
  const { t, locale } = useT();
  const navigate = useNavigate();
  // 'default' is the first page of this tab: there is nothing to go back to.
  const canGoBack = useLocation().key !== 'default';
  const back = 'inline-block py-2 text-sm font-medium text-brand-700 underline';
  const arrow = <ArrowIcon width={16} height={16} className="me-1 inline-block align-[-3px] ltr:rotate-180" />;
  return (
    <div className="space-y-4 break-words px-4 pt-16 pb-8">
      {canGoBack ? (
        <button type="button" onClick={() => navigate(-1)} className={back}>{arrow}{t('privacy.back')}</button>
      ) : (
        <Link to="/" className={back}>{arrow}{t('privacy.toApp')}</Link>
      )}
      <h1 className="text-2xl font-extrabold">{t('privacy.title')}</h1>
      <p className="text-sm text-slate-600">
        {t('privacy.updated')} <time dateTime={UPDATED}>{new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(UPDATED))}</time>
      </p>
      <p className="text-sm leading-relaxed text-slate-800">{t('privacy.intro')}</p>
      {SECTIONS.map((s) => (
        <section key={s.title} className="space-y-2 rounded-2xl bg-white p-4 text-sm leading-relaxed text-slate-800 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">{t(s.title)}</h2>
          <ul className="list-disc space-y-2 ps-5">
            {s.items.map((key) => <li key={key}>{t(key)}</li>)}
          </ul>
        </section>
      ))}
      <p className="text-sm">
        <span className="font-medium">{t('privacy.contact')} </span>
        <a href={`mailto:${EMAIL}`} className="text-brand-700 underline"><bdi>{EMAIL}</bdi></a>
      </p>
    </div>
  );
}
