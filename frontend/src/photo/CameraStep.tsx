import { useEffect, useRef, useState } from 'react';
import { ShutterIcon } from '../components/icons';
import { PrimaryButton } from '../components/ui';
import { CircleGuide } from './CircleGuide';
import { sourceFromVideo, type PhotoSource } from './image';

function cameraMessage(e: unknown): string {
  const name = e instanceof Error ? e.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'אין הרשאה למצלמה. אפשר לאשר אותה בהגדרות הדפדפן, או לבחור באחת האפשרויות כאן.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'לא נמצאה מצלמה במכשיר.';
  if (name === 'NotReadableError') return 'המצלמה תפוסה, אולי על ידי אפליקציה אחרת.';
  return 'לא ניתן לפתוח את המצלמה כאן.';
}

const secondary = 'w-full rounded-2xl border border-slate-300 bg-white px-5 py-3 font-medium text-slate-700';

export type Facing = 'user' | 'environment';

/** Live camera preview. The stream is stopped whenever this unmounts, fails or switches camera. */
export default function CameraStep({ facing, onFacing, onCapture, onDeviceCamera, onGallery, onBack }: {
  facing: Facing;
  onFacing: (facing: Facing) => void;
  onCapture: (source: Promise<PhotoSource>) => void;
  /** Opens the phone's own camera app instead. */
  onDeviceCamera: () => void;
  onGallery: () => void;
  onBack: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [mirrored, setMirrored] = useState(true);
  const [ready, setReady] = useState(false);
  const [canSwitch, setCanSwitch] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let closed = false;
    let stream: MediaStream | null = null;
    const stop = () => stream?.getTracks().forEach((t) => t.stop());
    setReady(false);

    async function start() {
      try {
        // Missing on old browsers and on pages that are not served over HTTPS.
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 1280 } },
        });
        // Closed while the permission prompt was open.
        if (closed) return stop();
        const track = stream.getVideoTracks()[0];
        track.addEventListener('ended', () => {
          if (!closed) setError('המצלמה נותקה.');
        });
        setMirrored(track.getSettings().facingMode !== 'environment');
        if (video.current) video.current.srcObject = stream;
        const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        if (!closed) setCanSwitch(devices.filter((d) => d.kind === 'videoinput').length > 1);
      } catch (e) {
        stop();
        if (!closed) setError(cameraMessage(e));
      }
    }
    void start();

    return () => {
      closed = true;
      stop();
    };
  }, [facing]);

  return (
    <div className="space-y-3">
      <div role="alert">
        {error && (
          <p className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">{error}</p>
        )}
      </div>
      {error ? (
        <>
          <PrimaryButton type="button" className="w-full" onClick={onDeviceCamera}>פתיחת מצלמת המכשיר</PrimaryButton>
          <button type="button" className={secondary} onClick={onGallery}>בחירה מהגלריה</button>
        </>
      ) : (
        <>
          <div className="relative mx-auto aspect-square overflow-hidden rounded-3xl bg-black" style={{ width: 'min(100%, 60vh)' }}>
            <video
              ref={video}
              autoPlay
              playsInline
              muted
              aria-label="תצוגה חיה מהמצלמה"
              onPlaying={() => setReady(true)}
              className={`h-full w-full object-cover ${mirrored ? '-scale-x-100' : ''}`}
            />
            <CircleGuide />
          </div>
          <p role="status" className="text-center text-sm text-slate-600">
            {ready ? 'המצלמה מוכנה' : 'המצלמה נפתחת... ייתכן שהדפדפן יבקש הרשאה.'}
          </p>
          <PrimaryButton
            type="button"
            className="w-full"
            disabled={!ready}
            onClick={() => video.current && onCapture(sourceFromVideo(video.current))}
          >
            <span className="inline-flex items-center justify-center gap-2"><ShutterIcon size={20} />צילום</span>
          </PrimaryButton>
          {canSwitch && (
            <button type="button" className={secondary} onClick={() => onFacing(facing === 'user' ? 'environment' : 'user')}>
              החלפת מצלמה
            </button>
          )}
        </>
      )}
      <button type="button" className={secondary} onClick={onBack}>חזרה</button>
    </div>
  );
}
