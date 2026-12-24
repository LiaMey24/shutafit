import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { useDialog } from '../a11y/useDialog';
import { Avatar, PrimaryButton } from '../components/ui';
import CameraStep from './CameraStep';
import CropStep from './CropStep';
import type { Crop } from './cropMath';
import { PhotoError, exportCrop, releaseSource, sourceFromFile, type PhotoSource } from './image';

type Step = 'view' | 'choose' | 'camera' | 'crop';

const TITLES: Record<Step, string> = {
  view: 'תמונת הפרופיל שלך',
  choose: 'בחירת תמונת פרופיל',
  camera: 'צילום תמונה',
  crop: 'מיקום וחיתוך',
};

/** Gets the new picture (undefined = removed). Returns false when it could not be stored. */
type OnSave = (photo: string | undefined) => boolean;

const secondary = 'w-full rounded-2xl border border-slate-300 bg-white px-5 py-3 font-medium text-slate-700';

function PhotoDialog({ photo, onSave, onClose }: { photo?: string; onSave: OnSave; onClose: (saved?: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const deviceCamera = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const [step, setStep] = useState<Step>(photo ? 'view' : 'choose');
  const [source, setSource] = useState<PhotoSource | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  /** Number of the latest load; an older one, or one that ends after closing, is thrown away. */
  const job = useRef(0);
  const shownStep = useRef(step);
  useDialog(ref, () => onClose());

  useEffect(() => () => void job.current++, []);

  useEffect(() => {
    if (source) return () => releaseSource(source);
  }, [source]);

  // The button that was pressed is gone after a step change, so focus goes to the new title.
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    heading.current?.focus();
  }, [step]);

  function go(next: Step) {
    job.current++;
    setLoading(false);
    setError('');
    setStep(next);
  }

  async function load(pending: Promise<PhotoSource>) {
    const id = ++job.current;
    setError('');
    setLoading(true);
    try {
      const loaded = await pending;
      if (id !== job.current) return releaseSource(loaded);
      setSource(loaded);
      setStep('crop');
    } catch (e) {
      if (id !== job.current) return;
      setError(e instanceof PhotoError ? e.message : 'משהו השתבש בטעינת התמונה. כדאי לנסות שוב.');
      setStep('choose');
    }
    setLoading(false);
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Without the reset, choosing the same file again fires no change event.
    e.target.value = '';
    if (file) void load(sourceFromFile(file));
  }

  function save(next: string | undefined, message: string) {
    if (onSave(next)) onClose(message);
    else setError('אין מספיק מקום פנוי בדפדפן, והשינוי לא נשמר.');
  }

  function confirmCrop(crop: Crop) {
    if (!source) return;
    let data: string;
    try {
      data = exportCrop(source, crop);
    } catch {
      setError('לא הצלחנו לעבד את התמונה. כדאי לנסות תמונה אחרת.');
      return;
    }
    save(data, 'התמונה נשמרה');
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
              aria-label="סגירה בלי לשמור"
              onClick={() => onClose()}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-lg text-slate-700"
            >
              ✕
            </button>
            <h2 ref={heading} id={titleId} tabIndex={-1} className="text-lg font-extrabold">{TITLES[step]}</h2>
          </header>

          <div className="space-y-3 p-5">
            <div role="alert">
              {error && <p className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">{error}</p>}
            </div>
            <p role="status" className={loading ? 'text-center text-sm text-slate-600' : 'sr-only'}>{loading ? 'התמונה נטענת...' : ''}</p>

            {step === 'view' && photo && (
              <>
                <img src={photo} alt="תמונת הפרופיל שלך" className="mx-auto aspect-square rounded-3xl object-cover" style={{ width: 'min(100%, 60vh)' }} />
                <PrimaryButton type="button" className="w-full" onClick={() => go('choose')}>החלפת תמונה</PrimaryButton>
                <button
                  type="button"
                  className={secondary}
                  onClick={() => {
                    if (confirm('להסיר את תמונת הפרופיל?')) save(undefined, 'התמונה הוסרה');
                  }}
                >
                  הסרת התמונה
                </button>
              </>
            )}

            {step === 'choose' && (
              <>
                <p className="text-sm text-slate-600">אפשר לבחור תמונה קיימת או לצלם עכשיו. לפני השמירה אפשר למקם ולחתוך.</p>
                <PrimaryButton type="button" className="w-full" onClick={() => gallery.current?.click()}>
                  <span aria-hidden="true">🖼️ </span>בחירה מהגלריה
                </PrimaryButton>
                <button type="button" className={secondary} onClick={() => go('camera')}>
                  <span aria-hidden="true">📷 </span>צילום במצלמה
                </button>
              </>
            )}

            {step === 'camera' && (
              <CameraStep
                onCapture={(pending) => void load(pending)}
                onDeviceCamera={() => deviceCamera.current?.click()}
                onGallery={() => gallery.current?.click()}
                onBack={() => go('choose')}
              />
            )}

            {step === 'crop' && source && (
              <CropStep source={source} onConfirm={confirmCrop} onChooseOther={() => go('choose')} onCancel={() => onClose()} />
            )}
          </div>
        </div>
      </div>
      {/* Outside the dialog element: hidden inputs cannot take focus and would break its focus trap. */}
      <input ref={gallery} type="file" accept="image/*" hidden onChange={onFile} />
      <input ref={deviceCamera} type="file" accept="image/*" capture="user" hidden onChange={onFile} />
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
  const label = photo ? 'הצגה או החלפה של תמונת הפרופיל' : 'הוספת תמונת פרופיל';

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
        className="flex shrink-0 items-center gap-4 rounded-full text-start"
      >
        <span className="relative block shrink-0">
          <Avatar photo={photo} id="me" className="h-20 w-20" />
          <span aria-hidden="true" className="absolute -bottom-1 -end-1 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-sm shadow">
            {photo ? '✏️' : '📷'}
          </span>
        </span>
        {showLabel && <span className="pe-4 text-sm font-medium text-brand-600 underline">{label}</span>}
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
