import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { forwardRef, useImperativeHandle } from 'react';
import { Link } from 'react-router-dom';
import { useMotionOff } from '../a11y/useA11y';
import { useT } from '../i18n';
import type { Profile, SwipeDir } from '../types';
import DiscoverCardBody from './DiscoverCardBody';
import ProfileCardHead from './ProfileCardHead';
import { ArrowIcon } from './icons';

export interface SwipeCardHandle {
  fly: (dir: SwipeDir) => void;
}

interface Props {
  me: Profile;
  profile: Profile;
  score: number;
  onSwiped: (dir: SwipeDir) => void;
}

const THRESHOLD = 110;

/**
 * Discover card (Stitch "Final UI" 07–09). Upper section is fixed: photo, name, age, occupation,
 * area, budget, move-in month and the overall match ring. The lower section has three tabs
 * (see DiscoverCardBody). Swiping is physical in both languages: right = like, left = skip, and
 * only the upper section starts that drag.
 */
const SwipeCard = forwardRef<SwipeCardHandle, Props>(function SwipeCard({ me, profile, score, onSwiped }, ref) {
  const { t } = useT();
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-300, 300], [-14, 14]);
  const likeOpacity = useTransform(x, [20, THRESHOLD], [0, 1]);
  const passOpacity = useTransform(x, [-THRESHOLD, -20], [1, 0]);
  const motionOff = useMotionOff();

  function fly(dir: SwipeDir) {
    animate(x, dir === 'like' ? 600 : -600, { duration: motionOff ? 0 : 0.28, ease: 'easeIn' }).then(() => onSwiped(dir));
  }

  useImperativeHandle(ref, () => ({ fly }));


  return (
    <motion.article
      aria-labelledby={`card-${profile.id}`}
      className="absolute inset-0 flex cursor-grab touch-pan-y flex-col overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-slate-200 active:cursor-grabbing"
      style={{ x, rotate }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.9}
      onDragEnd={(_, info) => {
        if (info.offset.x > THRESHOLD) fly('like');
        else if (info.offset.x < -THRESHOLD) fly('pass');
      }}
      initial={{ scale: 0.95, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
    >
      {/* Fixed upper section */}
      <ProfileCardHead
        profile={profile}
        score={score}
        overlay={
          <>
            <motion.div aria-hidden="true" style={{ opacity: likeOpacity }} className="absolute top-20 right-5 rotate-12 rounded-lg border-4 border-ok-600 bg-white/80 px-3 py-1 text-2xl font-extrabold text-ok-800">
              ✓ {t('card.likeStamp')}
            </motion.div>
            <motion.div aria-hidden="true" style={{ opacity: passOpacity }} className="absolute top-20 left-5 -rotate-12 rounded-lg border-4 border-no-600 bg-white/80 px-3 py-1 text-2xl font-extrabold text-no-800">
              ✕ {t('card.passStamp')}
            </motion.div>
          </>
        }
      />

      {/* Lower section: tabs. Its pointer events never reach the card's drag. */}
      <DiscoverCardBody me={me} profile={profile} />

      <Link
        to={`/profile/${profile.id}`}
        onPointerDownCapture={(e) => e.stopPropagation()}
        className="shrink-0 border-t border-slate-200 bg-white py-2.5 text-center text-sm font-medium text-brand-600"
      >
        {t('card.fullProfile')}
        <span className="sr-only">{t('card.fullProfileOf', { name: profile.name })}</span> <ArrowIcon width={16} height={16} className="inline-block align-[-3px] rtl:rotate-180" />
      </Link>
    </motion.article>
  );
});

export default SwipeCard;
