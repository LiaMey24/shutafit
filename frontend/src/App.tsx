import { useEffect, type ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';
import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { isValidAge } from './data/age';
import { useApp } from './store/useApp';
import { useAuth } from './auth/useAuth';
import { SOCIAL_POLL_MS, useSocialSync } from './store/sync';
import A11yToolbar from './a11y/A11yToolbar';
import { SkipLink, useRouteA11y } from './a11y/RouteA11y';
import { useA11y, useApplyA11y } from './a11y/useA11y';
import Onboarding from './screens/Onboarding';
import Discover from './screens/Discover';
import CandidateDetail from './screens/CandidateDetail';
import Matches from './screens/Matches';
import Chat from './screens/Chat';
import MyProfile from './screens/MyProfile';
import Groups from './screens/Groups';
import GroupDetail from './screens/GroupDetail';
import { cloudUser } from './store/cloud';
import { useGroups, useGroupsSync } from './store/useGroups';
import Login from './screens/Login';
import AccessibilityStatement from './screens/AccessibilityStatement';
import HomeButton from './components/HomeButton';
import ThemeToggle from './components/ThemeToggle';
import SaveStatus from './components/SaveStatus';
import SplashIcon from './components/SplashIcon';

/** Everything except /login and /accessibility needs a logged-in user (no check when the database is not configured). */
function RequireAuth({ children }: { children: ReactNode }) {
  const status = useAuth((s) => s.status);
  if (status === 'loading' || status === 'syncing') {
    return <p role="status" className="p-8 text-center text-slate-700">טוען...</p>;
  }
  return status === 'in' ? <>{children}</> : <Navigate to="/login" replace />;
}

function RequireProfile({ children }: { children: ReactNode }) {
  const me = useApp((s) => s.me);
  // A profile saved before the 18+ limit can't be stored in the database: ask for the age again.
  return me && isValidAge(me.age) ? <>{children}</> : <Navigate to="/onboarding" replace />;
}

function BottomNav() {
  const unread = useApp((s) => s.matches.filter((m) => !(s.messages[m.profileId]?.length)).length);
  const invites = useGroups((s) => s.groups.filter((g) => g.members.some((m) => m.profileId === cloudUser() && m.status === 'invited')).length);
  const item = (to: string, icon: string, label: string, badge = 0) => (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `relative flex flex-1 flex-col items-center gap-0.5 py-2 text-xs ${isActive ? 'font-bold text-brand-600' : 'text-slate-600'}`
      }
    >
      <span aria-hidden="true" className="text-xl leading-none">{icon}</span>
      {label}
      {badge > 0 && (
        <span className="absolute top-1 left-1/2 -translate-x-4 rounded-full bg-coral-700 px-1.5 text-[0.625rem] font-bold text-white">
          {badge}
          <span className="sr-only"> חדשות</span>
        </span>
      )}
    </NavLink>
  );
  return (
    <nav aria-label="ניווט ראשי" className="sticky bottom-0 z-20 flex border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      {item('/discover', '🏠', 'גילוי')}
      {item('/matches', '💬', 'התאמות', unread)}
      {item('/groups', '👥', 'קבוצות', invites)}
      {item('/me', '👤', 'הפרופיל שלי')}
    </nav>
  );
}

function WithNav({ children }: { children: ReactNode }) {
  return (
    <RequireProfile>
      <div className="flex min-h-full flex-col">
        <div className="flex-1">{children}</div>
        <BottomNav />
      </div>
    </RequireProfile>
  );
}

export default function App() {
  const me = useApp((s) => s.me);
  const stopAnimations = useA11y((s) => s.stopAnimations);
  useApplyA11y();
  const initAuth = useAuth((s) => s.init);
  useEffect(() => {
    void initAuth();
  }, [initAuth]);
  useRouteA11y();
  useSocialSync();
  useGroupsSync(SOCIAL_POLL_MS);
  return (
    <MotionConfig reducedMotion={stopAnimations ? 'always' : 'user'}>
      <div className="mx-auto min-h-full max-w-[430px] bg-slate-50 sm:my-0 sm:shadow-2xl">
        <SplashIcon />
        <SkipLink />
        <A11yToolbar />
        <SaveStatus />
        <main id="main" tabIndex={-1} className="min-h-full">
          <Routes>
            <Route path="/" element={<Navigate to={me ? '/discover' : '/onboarding'} replace />} />
            <Route path="/login" element={<Login />} />
            <Route path="/onboarding" element={<RequireAuth><Onboarding /></RequireAuth>} />
            <Route path="/accessibility" element={<AccessibilityStatement />} />
            <Route path="/discover" element={<RequireAuth><WithNav><Discover /></WithNav></RequireAuth>} />
            <Route path="/profile/:id" element={<RequireAuth><RequireProfile><CandidateDetail /></RequireProfile></RequireAuth>} />
            <Route path="/matches" element={<RequireAuth><WithNav><Matches /></WithNav></RequireAuth>} />
            <Route path="/chat/:id" element={<RequireAuth><RequireProfile><Chat /></RequireProfile></RequireAuth>} />
            <Route path="/groups" element={<RequireAuth><WithNav><Groups /></WithNav></RequireAuth>} />
            <Route path="/groups/:id" element={<RequireAuth><WithNav><GroupDetail /></WithNav></RequireAuth>} />
            <Route path="/me" element={<RequireAuth><WithNav><MyProfile /></WithNav></RequireAuth>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <HomeButton />
        <ThemeToggle />
      </div>
    </MotionConfig>
  );
}
