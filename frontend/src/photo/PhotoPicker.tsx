import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { useDialog } from '../a11y/useDialog';
import { Avatar, PrimaryButton } from '../components/ui';
import { CameraIcon, CloseIcon, GalleryIcon, PencilIcon } from '../components/icons';
import { useT, type MessageKey } from '../i18n';
import CameraStep, { type Facing } from './CameraStep';
import CropStep from './CropStep';
import type { Crop } from './cropMath';
import { PhotoError, exportCrop, releaseSource, sourceFromDataUrl, sourceFromFile, type PhotoSource } from './image';

type Step = 'view' | 'choose' | 'camera' | 'crop';
/** Where the photo in the crop step came from; decides whether and how it can be retaken. */
type Origin = 'gallery' | 'camera' | 'device' | 'adjust';

const TITLES: Record<Step, MessageKey> = { view: 'photo.view', choose: 'photo.choose', camera: 'photo.camera', crop: 'photo.crop' };

/** Gets the new picture (undefined = removed). Returns false when it could not be stored. */
type OnSave = (photo: string | undefined) => boolean;

const secondary = 'w-full rounded-2xl border border-slate-300 bg-white px-5 py-3 font-medium text-slate-700';

function PhotoDialog({ photo, onSave, onClose }: { photo?: string; onSave: OnSave; onClose: (saved?: string) => void }) {
  const { t } = useT();
  const ref = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const deviceCamera = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const [step, setStep] = useState<Step>(photo ? 'view' : 'choose');
  const [source, setSource] = useState<PhotoSource | null>(null);
  const [origin, setOrigin] = useState<Origin>('gallery');
  /** Kept here, so a retake opens the same camera. */
  const [facing, setFacing] = useState<Facing>('user');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  /** Asks inside the dialog before removing: native confirm() is blocked in some browsers and silently answers "cancel". */
  const [askRemove, setAskRemove] = useState(false);
  /** Number of the latest load; an older one, or one that ends after closing, is thrown away. */
  const job = useRef(0);
  const shown = useRef({ step, source });
  const alert = useRef<HTMLDivElement>(null);
  useDialog(ref, () => onClose());

  useEffect(() => () => void job.current++, []);

  useEffect(() => {
    if (source) return () => releaseSource(source);
  }, [source]);

  // The button that was pressed is gone after a step change or a new photo, so focus goes to the title.
  useEffect(() => {
    if (shown.current.step === step && shown.current.source === source) return;
    shown.current = { step, source };
    heading.current?.focus();
  }, [step, source]);

  // The buttons of the crop step can be far below the message.
  useEffect(() => {
    if (error) alert.current?.scrollIntoView({ block: 'nearest' });
  }, [error]);

  function go(next: Step) {
    setAskRemove(false);
    job.current++;
    setLoading(false);
    setError('');
    setSource(null);
    setStep(next);
  }

  async function load(pending: Promise<PhotoSource>, from: Origin) {
    const id = ++job.current;
    setError('');
    setLoading(true);
    try {
      const loaded = await pending;
      if (id !== job.current) return releaseSource(loaded);
      setSource(loaded);
      setOrigin(from);
      setStep('crop');
    } catch (e) {
      if (id !== job.current) return;
      setError(e instanceof PhotoError ? t(e.key, e.params) : t('photo.errLoad'));
      // A failed retake keeps the photo that is already being cropped.
      setStep(source ? 'crop' : 'choose');
    }
    setLoading(false);
  }

  function onFile(e: ChangeEvent<HTMLInputElement>, from: Origin) {
    const file = e.target.files?.[0];
    // Without the reset, choosing the same file again fires no change event.
    e.target.value = '';
    if (file) void load(sourceFromFile(file), from);
  }

  function retake() {
    if (origin === 'camera') go('camera');
    // The current photo stays until a new one arrives, so cancelling changes nothing.
    else deviceCamera.current?.click();
  }

  function save(next: string | undefined, message: string) {
    if (onSave(next)) onClose(message);
    else setError(t('photo.errNoRoom'));
  }

  function confirmCrop(crop: Crop) {
    if (!source) return;
    let data: string;
    try {
      data = exportCrop(source, crop);
    } catch {
      setError(t('photo.errProcess'));
      return;
    }
    save(data, t('photo.saved'));
  }

  return (
    <>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="fixed inset-0 z-[65] flex justify-center bg-black/50"
      >
        <div className="flex h-full w-full max-w-[430px] flex-col overflow-y-auto bg-slate-50">
          <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3">
            <button
              type="button"
              aria-label={t('photo.close')}
              onClick={() => onClose()}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700"
            >
              <CloseIcon size={20} />
            </button>
            <h2 ref={heading} id={titleId} tabIndex={-1} className="text-lg font-extrabold">{t(TITLES[step])}</h2>
          </header>

          <div className="space-y-3 p-5">
            <div ref={alert} role="alert">
              {error && <p className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">{error}</p>}
            </div>
            <p role="status" className={loading ? 'text-center text-sm text-slate-600' : 'sr-only'}>{loading ? t('photo.loading') : ''}</p>

            {step === 'view' && photo && (
              <>
                <img src={photo} alt={t('photo.view')} className="mx-auto aspect-square rounded-3xl object-cover" style={{ width: 'min(100%, 60vh)' }} />
                {askRemove ? (
                  <div role="group" aria-label={t('photo.removeConfirm')} className="space-y-3 rounded-2xl border border-slate-200 p-4 text-center">
                    <p className="font-bold">{t('photo.removeConfirm')}</p>
                    <div className="flex gap-2">
                      <button type="button" className={`${secondary} flex-1`} onClick={() => setAskRemove(false)}>{t('photo.keep')}</button>
                      <button type="button" className="min-h-[44px] flex-1 rounded-2xl bg-coral-700 px-5 py-3 font-medium text-white" onClick={() => save(undefined, t('photo.removed'))}>{t('photo.removeYes')}</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <PrimaryButton type="button" className="w-full" onClick={() => go('choose')}>{t('photo.replace')}</PrimaryButton>
                    {/* Reposition or zoom the saved picture again, in the same crop editor (works inside the saved picture only). */}
                    <button type="button" className={secondary} onClick={() => void load(sourceFromDataUrl(photo), 'adjust')}>
                      {t('photo.adjust')}
                    </button>
                    <button type="button" className={secondary} onClick={() => setAskRemove(true)}>
                      {t('photo.remove')}
                    </button>
                  </>
                )}
              </>
            )}

            {step === 'choose' && (
              <>
                <p className="text-sm text-slate-600">{t('photo.chooseHint')}</p>
                <p className="text-xs text-slate-600">{t('photo.keepOriginalNote')}</p>
                <PrimaryButton type="button" className="w-full" onClick={() => gallery.current?.click()}>
                  <span className="inline-flex items-center gap-2"><GalleryIcon size={18} />{t('photo.gallery')}</span>
                </PrimaryButton>
                <button
                  type="button"
                  className={secondary}
                  onClick={() => {
                    setFacing('user');
                    go('camera');
                  }}
                >
                  <span className="inline-flex items-center gap-2"><CameraIcon size={18} />{t('photo.takeWithCamera')}</span>
                </button>
              </>
            )}

            {step === 'camera' && (
              <CameraStep
                facing={facing}
                onFacing={setFacing}
                onCapture={(pending) => void load(pending, 'camera')}
                onDeviceCamera={() => deviceCamera.current?.click()}
                onGallery={() => gallery.current?.click()}
                onBack={() => go('choose')}
              />
            )}

            {step === 'crop' && source && origin === 'adjust' && <p className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">{t('photo.adjustNote')}</p>}
            {step === 'crop' && source && (
              <CropStep
                // A retake can replace the photo without leaving this step: start its crop afresh.
                key={source.url}
                source={source}
                onConfirm={confirmCrop}
                onRetake={origin === 'gallery' || origin === 'adjust' ? undefined : retake}
                onChooseOther={() => go('choose')}
                onCancel={() => onClose()}
              />
            )}
          </div>
        </div>
      </div>
      {/* Outside the dialog element: hidden inputs cannot take focus and would break its focus trap. */}
      <input ref={gallery} type="file" accept="image/*" hidden onChange={(e) => onFile(e, 'gallery')} />
      <input ref={deviceCamera} type="file" accept="image/*" capture="user" hidden onChange={(e) => onFile(e, 'device')} />
    </>
  );
}

/** My profile picture as a button: opens it large, or the choice of a source when there is none. */
export default function PhotoPicker({ photo, onSave, showLabel = false }: {
  photo?: string;
  onSave: OnSave;
  /** Also shows the action as text next to the picture. */
  showLabel?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  const { t } = useT();
  const label = photo ? t('photo.change') : t('photo.add');

  // One wrapper element: a parent's space-y margin would otherwise push the full-screen dialog down.
  return (
    <div className="shrink-0">
      <button
        type="button"
        aria-label={showLabel ? undefined : label}
        aria-haspopup="dialog"
        onClick={() => {
          setStatus('');
          setOpen(true);
        }}
        className="flex max-w-full shrink-0 flex-wrap items-center gap-4 rounded-full text-start"
      >
        <span className="relative block shrink-0">
          <Avatar photo={photo} id="me" className="h-20 w-20" />
          <span aria-hidden="true" className="absolute -bottom-1 -end-1 flex h-8 w-8 items-center justify-center rounded-full border border-brand-200 bg-white text-brand-700 shadow">
            {photo ? <PencilIcon size={16} /> : <CameraIcon size={16} />}
          </span>
        </span>
        {showLabel && <span className="min-w-0 break-words pe-4 text-sm font-medium text-brand-600 underline">{label}</span>}
      </button>
      <span role="status" className="sr-only">{status}</span>
      {open && (
        <PhotoDialog
          photo={photo}
          onSave={onSave}
          onClose={(message = '') => {
            setOpen(false);
            setStatus(message);
          }}
        />
      )}
    </div>
  );
}
