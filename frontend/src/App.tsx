import { Suspense, lazy, useEffect, type ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { isValidAge } from './data/age';
import { useApp } from './store/useApp';
import { useAuth } from './auth/useAuth';
import { SOCIAL_POLL_MS, useProfileRetry, useSocialSync } from './store/sync';
import LoadFailed from './components/LoadFailed';
import LogoutStatus from './components/LogoutStatus';
import SaveStatus from './components/SaveStatus';
import A11yToolbar from './a11y/A11yToolbar';
import { SkipLink, useRouteA11y } from './a11y/RouteA11y';
import { useA11y, useApplyA11y } from './a11y/useA11y';
import { cloudConfigured } from './lib/neon';
import { cloudUser } from './store/cloud';
import { useGroups, useGroupsSync } from './store/useGroups';
import Landing from './screens/Landing';
import NotFound from './screens/NotFound';
import HomeButton from './components/HomeButton';
import ThemeToggle from './components/ThemeToggle';
import LanguageToggle from './components/LanguageToggle';
import BrandSplash from './components/brand/BrandSplash';
import ScreenLoading, { LoadingAnnouncer } from './components/ScreenLoading';
import { ChatIcon, CompassIcon, HeartIcon, PersonIcon } from './components/icons';
import { useT } from './i18n';
import type { ReactElement } from 'react';

// Each screen is downloaded when first opened. Only the landing page (a visitor's first screen) and the tiny
// "not found" page are part of the first download.
const Onboarding = lazy(() => import('./screens/Onboarding'));
const Discover = lazy(() => import('./screens/Discover'));
const CandidateDetail = lazy(() => import('./screens/CandidateDetail'));
const Matches = lazy(() => import('./screens/Matches'));
const Chat = lazy(() => import('./screens/Chat'));
const MyProfile = lazy(() => import('./screens/MyProfile'));
const Groups = lazy(() => import('./screens/Groups'));
const GroupDetail = lazy(() => import('./screens/GroupDetail'));
const GroupChat = lazy(() => import('./screens/GroupChat'));
const Chats = lazy(() => import('./screens/Chats'));
const ProfileCardPreview = lazy(() => import('./screens/ProfileCardPreview'));
const Login = lazy(() => import('./screens/Login'));
const ForgotPassword = lazy(() => import('./screens/ForgotPassword'));
const ResetPassword = lazy(() => import('./screens/ResetPassword'));
const Privacy = lazy(() => import('./screens/Privacy'));
const AccessibilityStatement = lazy(() => import('./screens/AccessibilityStatement'));

/** Development-only brand preview (/dev/brand); not part of the production bundle. */
const ShortQuestionnairePreview = import.meta.env.DEV ? lazy(() => import('./screens/dev/ShortQuestionnairePreview')) : null;
const BrandPreview = import.meta.env.DEV ? lazy(() => import('./components/brand/BrandPreview')) : null;

/** Everything except /login, the password reset screens, /accessibility and /privacy needs a logged-in user (no check when the database is not configured). */
function RequireAuth({ children }: { children: ReactNode }) {
  const status = useAuth((s) => s.status);
  const { t } = useT();
  if (status === 'loading' || status === 'syncing') {
    return <p role="status" className="p-8 text-center text-slate-700">{t('common.loading')}</p>;
  }
  if (status === 'failed') return <LoadFailed />;
  return status === 'in' ? <>{children}</> : <Navigate to="/login" replace />;
}

function RequireProfile({ children }: { children: ReactNode }) {
  const me = useApp((s) => s.me);
  // A profile saved before the 18+ limit can't be stored in the database: ask for the age again.
  return me && isValidAge(me.age) ? <>{children}</> : <Navigate to="/onboarding" replace />;
}

/**
 * Bottom navigation (Stitch style: icon + label, the active tab is a soft purple pill).
 * Four tabs as in the Stitch design: Discover, Matches, Chats and My profile (group chats live inside Chats).
 */
function BottomNav() {
  const invites = useGroups((s) => s.groups.filter((g) => g.members.some((m) => m.profileId === cloudUser() && m.status === 'invited')).length);
  const { t } = useT();
  // Unseen matches: matches not yet seen by opening the Matches screen. Not the total, not unread messages, not the 48 h "New" label.
  const unseen = useApp((s) => s.matches.filter((m) => !s.seenMatches.includes(m.profileId)).length);
  const { pathname } = useLocation();
  const item = (to: string, icon: ReactElement, label: string, badge = 0, badgeLabel = t('nav.newBadge'), alsoActive = false) => (
    <NavLink
      to={to}
      className={({ isActive: on }) => {
        const isActive = on || alsoActive;
        return `flex min-h-[48px] min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-0.5 py-1.5 text-center text-[0.6875rem] leading-tight transition ${isActive ? 'bg-brand-100 font-bold text-brand-600' : 'text-slate-600'}`;
      }}
    >
      <span className="relative">
        {icon}
        {badge > 0 && (
          <span className="absolute -top-1.5 -end-3 rounded-full bg-coral-700 px-1.5 text-[0.625rem] font-bold leading-4 text-white">
            {badge}
            <span className="sr-only">{badgeLabel}</span>
          </span>
        )}
      </span>
      <span className="max-w-full break-words">{label}</span>
    </NavLink>
  );
  return (
    <nav aria-label={t('nav.main')} className="sticky bottom-0 z-20 flex gap-1 border-t border-slate-200 bg-white/95 px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] backdrop-blur">
      {/* Order: Profile, Matches, Chats, Groups, Discover. In Hebrew (RTL) that reads right to left, in English (LTR) left to right,
          so Profile sits at the start edge in both. The DOM order is the visual order: no row-reverse. */}
      {item('/me', <PersonIcon />, t('nav.profile'))}
      {item('/matches', <HeartIcon />, t('nav.matches'), unseen)}
      {item('/chats', <ChatIcon />, t('nav.chats'), invites, t('nav.invitesBadge'), pathname.startsWith('/groups'))}
      {item('/discover', <CompassIcon />, t('nav.discover'))}
    </nav>
  );
}

function WithNav({ children }: { children: ReactNode }) {
  return (
    <RequireProfile>
      <div className="flex min-h-dvh flex-col">
        {/* Its own boundary, so the bottom bar stays while a tab's screen downloads. */}
        <div className="flex-1">
          <Suspense fallback={<ScreenLoading />}>{children}</Suspense>
        </div>
        <BottomNav />
      </div>
    </RequireProfile>
  );
}

/** "/": the landing page is for visitors; anyone who already signed in continues where they belong. */
function Start() {
  const me = useApp((s) => s.me);
  const status = useAuth((s) => s.status);
  const { t } = useT();
  if (status === 'loading' || status === 'syncing') return <p role="status" className="p-8 text-center text-slate-700">{t('common.loading')}</p>;
  if (status === 'failed') return <LoadFailed />;
  if (me) return <Navigate to="/discover" replace />;
  return cloudConfigured && status === 'in' ? <Navigate to="/onboarding" replace /> : <Landing />;
}

export default function App() {
  const stopAnimations = useA11y((s) => s.stopAnimations);
  useApplyA11y();
  const initAuth = useAuth((s) => s.init);
  useEffect(() => {
    void initAuth();
  }, [initAuth]);
  useRouteA11y();
  useSocialSync();
  useGroupsSync(SOCIAL_POLL_MS);
  useProfileRetry();
  return (
    <MotionConfig reducedMotion={stopAnimations ? 'always' : 'user'}>
      <div className="mx-auto min-h-full max-w-[430px] bg-slate-50 sm:my-0 sm:shadow-2xl">
        <BrandSplash />
        <SkipLink />
        <A11yToolbar />
        <LoadingAnnouncer />
        <main id="main" tabIndex={-1} className="min-h-full">
          <SaveStatus />
          <Suspense fallback={<ScreenLoading />}>
            <Routes>
              <Route path="/" element={<Start />} />
              <Route path="/welcome" element={<Landing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/onboarding" element={<RequireAuth><Onboarding /></RequireAuth>} />
              <Route path="/accessibility" element={<AccessibilityStatement />} />
              <Route path="/privacy" element={<Privacy />} />
              {ShortQuestionnairePreview && <Route path="/dev/short-questionnaire" element={<Suspense fallback={null}><ShortQuestionnairePreview /></Suspense>} />}
              {BrandPreview && <Route path="/dev/brand" element={<Suspense fallback={null}><BrandPreview /></Suspense>} />}
              <Route path="/discover" element={<RequireAuth><WithNav><Discover /></WithNav></RequireAuth>} />
              <Route path="/profile/:id" element={<RequireAuth><RequireProfile><CandidateDetail /></RequireProfile></RequireAuth>} />
              <Route path="/matches" element={<RequireAuth><WithNav><Matches /></WithNav></RequireAuth>} />
              <Route path="/chats" element={<RequireAuth><WithNav><Chats /></WithNav></RequireAuth>} />
              <Route path="/chat/:id" element={<RequireAuth><RequireProfile><Chat /></RequireProfile></RequireAuth>} />
              <Route path="/groups" element={<RequireAuth><WithNav><Groups /></WithNav></RequireAuth>} />
              <Route path="/groups/:id" element={<RequireAuth><WithNav><GroupDetail /></WithNav></RequireAuth>} />
              <Route path="/groups/:id/chat" element={<RequireAuth><RequireProfile><GroupChat /></RequireProfile></RequireAuth>} />
              <Route path="/me/card" element={<RequireAuth><WithNav><ProfileCardPreview /></WithNav></RequireAuth>} />
              <Route path="/me" element={<RequireAuth><WithNav><MyProfile /></WithNav></RequireAuth>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </main>
        <LogoutStatus />
        <HomeButton />
        <ThemeToggle />
        <LanguageToggle />
      </div>
    </MotionConfig>
  );
}
