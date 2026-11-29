import type { ReactNode } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { useApp } from './store/useApp';
import Onboarding from './screens/Onboarding';
import Discover from './screens/Discover';
import CandidateDetail from './screens/CandidateDetail';
import Matches from './screens/Matches';
import Chat from './screens/Chat';
import MyProfile from './screens/MyProfile';
import AccessibilityStatement from './screens/AccessibilityStatement';
import { MotionConfig } from 'framer-motion';
import AccessibilityMenu from './a11y/AccessibilityMenu';
import { useA11y } from './a11y/useA11y';
import { useRouteA11y } from './a11y/useRouteA11y';

function RequireProfile({ children }: { children: ReactNode }) {
  const me = useApp((s) => s.me);
  return me ? <>{children}</> : <Navigate to="/onboarding" replace />;
}

/** The screen's main landmark: target of the skip link and of focus after navigation. */
function Main({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main id="main" tabIndex={-1} className={className}>
      {children}
    </main>
  );
}

function BottomNav() {
  const unread = useApp((s) => s.matches.filter((m) => !(s.messages[m.profileId]?.length)).length);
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
          <span className="sr-only"> התאמות חדשות</span>
        </span>
      )}
    </NavLink>
  );
  return (
    <nav aria-label="ניווט ראשי" className="sticky bottom-0 z-20 flex border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      {item('/discover', '🏠', 'גילוי')}
      {item('/matches', '💬', 'התאמות', unread)}
      {item('/me', '👤', 'הפרופיל שלי')}
    </nav>
  );
}

function WithNav({ children }: { children: ReactNode }) {
  return (
    <RequireProfile>
      <div className="flex min-h-full flex-col">
        <Main className="flex-1">{children}</Main>
        <BottomNav />
      </div>
    </RequireProfile>
  );
}

export default function App() {
  const me = useApp((s) => s.me);
  const stopMotion = useA11y((s) => s.stopMotion);
  useRouteA11y();
  return (
    <MotionConfig reducedMotion={stopMotion ? 'always' : 'user'}>
    <div className="mx-auto min-h-full max-w-[430px] bg-slate-50 sm:my-0 sm:shadow-2xl">
      <AccessibilityMenu />
      <Routes>
        <Route path="/" element={<Navigate to={me ? '/discover' : '/onboarding'} replace />} />
        <Route path="/onboarding" element={<Main><Onboarding /></Main>} />
        <Route path="/discover" element={<WithNav><Discover /></WithNav>} />
        <Route path="/profile/:id" element={<RequireProfile><Main><CandidateDetail /></Main></RequireProfile>} />
        <Route path="/matches" element={<WithNav><Matches /></WithNav>} />
        <Route path="/chat/:id" element={<RequireProfile><Main><Chat /></Main></RequireProfile>} />
        <Route path="/me" element={<WithNav><MyProfile /></WithNav>} />
        <Route path="/accessibility" element={<Main><AccessibilityStatement /></Main>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
    </MotionConfig>
  );
}
