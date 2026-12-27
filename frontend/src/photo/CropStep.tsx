import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { MoveDownIcon, MoveLeftIcon, MoveRightIcon, MoveUpIcon } from '../components/icons';
import { PrimaryButton } from '../components/ui';
import { CircleGuide } from './CircleGuide';
import { MAX_ZOOM, MIN_ZOOM, initialCrop, panCrop, previewBox, zoomCrop, type Crop } from './cropMath';
import type { PhotoSource } from './image';

/** Buttons share a row only while their text fits on one line; larger text stacks them. */
const secondary = 'flex-auto rounded-2xl border border-slate-300 bg-white px-3 py-3 font-medium text-slate-700';

/** One keyboard / button move, as a fraction of the frame. */
const STEP = 0.05;
const ZOOM_STEP = 0.1;

const MOVES = [
  { key: 'ArrowLeft', label: 'הזזת התמונה שמאלה', Icon: MoveLeftIcon, dx: -STEP, dy: 0 },
  { key: 'ArrowUp', label: 'הזזת התמונה למעלה', Icon: MoveUpIcon, dx: 0, dy: -STEP },
  { key: 'ArrowDown', label: 'הזזת התמונה למטה', Icon: MoveDownIcon, dx: 0, dy: STEP },
  { key: 'ArrowRight', label: 'הזזת התמונה ימינה', Icon: MoveRightIcon, dx: STEP, dy: 0 },
];

type Point = { x: number; y: number };

const middle = (pts: Point[]): Point => ({
  x: pts.reduce((sum, p) => sum + p.x, 0) / pts.length,
  y: pts.reduce((sum, p) => sum + p.y, 0) / pts.length,
});
const spread = (pts: Point[]) => (pts.length < 2 ? 0 : Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));

export default function CropStep({ source, onConfirm, onRetake, onChooseOther, onCancel }: {
  source: PhotoSource;
  onConfirm: (crop: Crop) => void;
  /** Only for photos that were just taken. */
  onRetake?: () => void;
  onChooseOther: () => void;
  onCancel: () => void;
}) {
  const [crop, setCrop] = useState(() => initialCrop(source));
  const [status, setStatus] = useState('');
  const frame = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());

  // React attaches wheel listeners as passive, which cannot stop the page from scrolling.
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    function onWheel(e: WheelEvent) {
      e.preventDefault();
      const box = el!.getBoundingClientRect();
      const fx = (e.clientX - box.left) / box.width;
      const fy = (e.clientY - box.top) / box.height;
      setCrop((c) => zoomCrop(c, c.zoom * Math.exp(-e.deltaY * 0.002), source, fx, fy));
    }
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [source]);

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (pointers.current.size >= 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }

  /** One finger drags; two fingers drag and pinch together. */
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(e.pointerId)) return;
    const before = [...pointers.current.values()];
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const after = [...pointers.current.values()];
    const box = e.currentTarget.getBoundingClientRect();
    const from = middle(before);
    const to = middle(after);
    const scale = spread(before) > 0 ? spread(after) / spread(before) : 1;
    setCrop((c) => {
      const moved = panCrop(c, (to.x - from.x) / box.width, (to.y - from.y) / box.height, source);
      return scale === 1 ? moved : zoomCrop(moved, moved.zoom * scale, source, (to.x - box.left) / box.width, (to.y - box.top) / box.height);
    });
  }

  function onPointerEnd(e: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
  }

  function move(dx: number, dy: number) {
    const next = panCrop(crop, dx, dy, source);
    setStatus(next.cx === crop.cx && next.cy === crop.cy ? 'הגעת לקצה התמונה. כדי להזיז עוד אפשר להגדיל.' : '');
    setCrop(next);
  }

  function onKeyDown(e: KeyboardEvent) {
    const arrow = MOVES.find((m) => m.key === e.key);
    if (arrow) move(arrow.dx, arrow.dy);
    else if (e.key === '+' || e.key === '=') setCrop(zoomCrop(crop, crop.zoom + ZOOM_STEP, source));
    else if (e.key === '-') setCrop(zoomCrop(crop, crop.zoom - ZOOM_STEP, source));
    else return;
    e.preventDefault();
  }

  const box = previewBox(crop, source);

  return (
    <div className="space-y-4">
      <p id="crop-help" className="text-sm text-slate-600">
        גוררים את התמונה כדי למקם אותה, ומגדילים בשתי אצבעות או במחוון. במקלדת: חצים להזזה, פלוס ומינוס להגדלה ולהקטנה.
      </p>
      <div
        ref={frame}
        role="group"
        tabIndex={0}
        aria-label="אזור החיתוך"
        aria-describedby="crop-help"
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        className="relative mx-auto aspect-square cursor-grab touch-none select-none overflow-hidden rounded-3xl bg-black active:cursor-grabbing"
        style={{ width: 'min(100%, 50vh)' }}
      >
        <img
          src={source.url}
          alt="התמונה שבחרת"
          draggable={false}
          className="absolute max-w-none"
          style={{ left: `${box.left}%`, top: `${box.top}%`, width: `${box.width}%`, height: `${box.height}%` }}
        />
        <CircleGuide />
      </div>
      <p className="text-center text-xs text-slate-600">העיגול מראה את התמונה הקטנה. הריבוע המלא יופיע בכרטיס שלך.</p>

      <label className="block text-sm font-medium">
        הגדלה
        <input
          type="range"
          min={MIN_ZOOM}
          max={MAX_ZOOM}
          step={ZOOM_STEP}
          value={crop.zoom}
          aria-valuetext={`${Math.round(crop.zoom * 100)}%`}
          onChange={(e) => setCrop(zoomCrop(crop, Number(e.target.value), source))}
          className="mt-2 w-full accent-brand-500"
        />
      </label>
      {/* Physical left-to-right order, so each arrow sits on the side it moves toward. */}
      <div role="group" aria-label="הזזת התמונה" dir="ltr" className="flex justify-center gap-2">
        {MOVES.map((m) => (
          <button
            key={m.key}
            type="button"
            aria-label={m.label}
            onClick={() => move(m.dx, m.dy)}
            className="h-11 w-11 rounded-full border border-slate-300 bg-white flex items-center justify-center text-slate-700"
          >
            <m.Icon size={20} />
          </button>
        ))}
      </div>
      <p role="status" className="min-h-5 text-center text-xs text-slate-600">{status}</p>

      <PrimaryButton type="button" className="w-full" onClick={() => onConfirm(crop)}>שמירת התמונה</PrimaryButton>
      <div className="flex flex-wrap gap-3">
        {onRetake && (
          <button type="button" onClick={onRetake} className={secondary}>
            צילום מחדש
          </button>
        )}
        <button type="button" onClick={onChooseOther} className={secondary}>
          בחירת תמונה אחרת
        </button>
        <button type="button" onClick={onCancel} className={`${secondary} ${onRetake ? 'w-full' : ''}`}>
          ביטול
        </button>
      </div>
    </div>
  );
}
