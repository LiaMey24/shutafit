import { useLocation, useNavigate } from 'react-router-dom';
import DiscoverCardBody from '../components/DiscoverCardBody';
import ProfileCardHead from '../components/ProfileCardHead';
import { PrimaryButton } from '../components/ui';
import { useT } from '../i18n';
import { useApp } from '../store/useApp';

/**
 * "My card as others see it": the same Discover card (upper section and lower tabs) without the
 * match ring and the match-details tab, because the score is per viewer.
 */
export default function ProfileCardPreview() {
  const { t } = useT();
  const navigate = useNavigate();
  const me = useApp((s) => s.me)!;
  // Opened from a group's member list: the button goes back there instead of to My Profile.
  const fromGroup = !!(useLocation().state as { fromGroup?: boolean } | null)?.fromGroup;
  return (
    <div className="flex min-h-[calc(100dvh-58px)] flex-col px-4 pt-14 pb-3">
      <h1 className="sr-only">{t('profile.previewTitle')}</h1>
      {/* Like the Discover card: the article is absolute, so the photo keeps its share and the panel scrolls inside. */}
      <div className="relative min-h-[calc(52rem-592px)] flex-1">
        <article aria-labelledby={`card-${me.id}`} className="absolute inset-0 flex flex-col overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-slate-200">
          <ProfileCardHead profile={me} />
          <DiscoverCardBody profile={me} />
        </article>
      </div>
      <div>
        <p className="mt-3 text-center text-xs text-slate-600">{t('profile.previewNote')}</p>
        <PrimaryButton className="mt-3 min-h-[48px] w-full" onClick={() => (fromGroup ? navigate(-1) : navigate('/me'))}>
          {t(fromGroup ? 'chat.back' : 'profile.backToEdit')}
        </PrimaryButton>
      </div>
    </div>
  );
}
