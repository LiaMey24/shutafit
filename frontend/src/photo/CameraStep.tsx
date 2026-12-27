import { useEffect, useRef, useState } from 'react';
import { CameraIcon } from '../components/icons';
import { PrimaryButton } from '../components/ui';
import { useT, type MessageKey } from '../i18n';
import { CircleGuide } from './CircleGuide';
import { sourceFromVideo, type PhotoSource } from './image';

function cameraMessage(e: unknown): MessageKey {
  const name = e instanceof Error ? e.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'photo.camDenied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'photo.camNone';
  if (name === 'NotReadableError') return 'photo.camBusy';
  return 'photo.camError';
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
  const { t } = useT();
  const video = useRef<HTMLVideoElement>(null);
  const [mirrored, setMirrored] = useState(true);
  const [ready, setReady] = useState(false);
  const [canSwitch, setCanSwitch] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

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
          if (!closed) setError('photo.camEnded');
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
          <p className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">{t(error)}</p>
        )}
      </div>
      {error ? (
        <>
          <PrimaryButton type="button" className="w-full" onClick={onDeviceCamera}>{t('photo.deviceCamera')}</PrimaryButton>
          <button type="button" className={secondary} onClick={onGallery}>{t('photo.gallery')}</button>
        </>
      ) : (
        <>
          <div className="relative mx-auto aspect-square overflow-hidden rounded-3xl bg-black" style={{ width: 'min(100%, 60vh)' }}>
            <video
              ref={video}
              autoPlay
              playsInline
              muted
              aria-label={t('photo.preview')}
              onPlaying={() => setReady(true)}
              className={`h-full w-full object-cover ${mirrored ? '-scale-x-100' : ''}`}
            />
            <CircleGuide />
          </div>
          <p role="status" className="text-center text-sm text-slate-600">
            {ready ? t('photo.camReady') : t('photo.camOpening')}
          </p>
          <PrimaryButton
            type="button"
            className="w-full"
            disabled={!ready}
            onClick={() => video.current && onCapture(sourceFromVideo(video.current))}
          >
            <span className="inline-flex items-center gap-2"><CameraIcon size={18} />{t('photo.shoot')}</span>
          </PrimaryButton>
          {canSwitch && (
            <button type="button" className={secondary} onClick={() => onFacing(facing === 'user' ? 'environment' : 'user')}>
              {t('photo.switchCamera')}
            </button>
          )}
        </>
      )}
      <button type="button" className={secondary} onClick={onBack}>{t('common.back')}</button>
    </div>
  );
}
