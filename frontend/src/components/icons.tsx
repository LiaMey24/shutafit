import type { SVGProps } from 'react';

/** Small stroke icons (24×24, currentColor). Decorative: always aria-hidden; the label is real text. */
function base(props: SVGProps<SVGSVGElement>) {
  return { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false, ...props } as SVGProps<SVGSVGElement>;
}

export const CompassIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></svg>
);
export const HeartIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>
);
export const PersonIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
);
export const GlobeIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" /></svg>
);
export const ChatIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M4 5h16v11H9l-5 4z" /></svg>
);
export const MoreIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)} fill="currentColor" stroke="none"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg>
);
/** Paper-plane send icon pointing to the right; flip it with `rtl:-scale-x-100` where needed. */
export const SendIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" /></svg>
);
/** Arrow pointing right. As a "back" arrow it is right for Hebrew (RTL); add ltr:rotate-180 for English. */
export const ArrowIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);

/**
 * Outline icons from Lucide (rounded 2 px strokes, currentColor) for interface controls, so every icon
 * shares one design language with the bottom navigation. They are decorative (aria-hidden): the label is
 * always real text or an aria-label on the button. Size with className (default 20 px), colour with text-*.
 */
import { createElement, type ComponentType } from 'react';
import {
  Accessibility, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpDown, Aperture, Camera, Image as ImageLucide, BedDouble, CalendarDays, Eye, LogOut, Pencil, Volume2, Cigarette, Check, Flame, PawPrint, Users, Utensils, ChevronDown, ChevronRight, ChevronUp, Crown, Flag, Heart, HeartHandshake, House, Languages, MapPin, MessageCircle,
  Moon, SearchX, Settings, SlidersHorizontal, Sparkles, Sun, TriangleAlert, Wallet, X, Zap,
  type LucideProps,
} from 'lucide-react';

function ui(Icon: ComponentType<LucideProps>) {
  return function UiIcon({ size = 20, strokeWidth = 2, ...p }: LucideProps) {
    return createElement(Icon, { size, strokeWidth, 'aria-hidden': true, focusable: false, ...p });
  };
}

export const HouseIcon = ui(House);
export const SettingsIcon = ui(Settings);
export const MoonIcon = ui(Moon);
export const SunIcon = ui(Sun);
export const UsersIcon = ui(Users);
export const GalleryIcon = ui(ImageLucide);
export const CameraIcon = ui(Camera);
export const ShutterIcon = ui(Aperture);
// Physical directions (move the photo): they never mirror with the language.
export const MoveLeftIcon = ui(ArrowLeft);
export const MoveRightIcon = ui(ArrowRight);
export const MoveUpIcon = ui(ArrowUp);
export const MoveDownIcon = ui(ArrowDown);
export const FiltersIcon = ui(SlidersHorizontal);
export const CrownIcon = ui(Crown);
export const MapPinIcon = ui(MapPin);
export const WalletIcon = ui(Wallet);
export const CalendarIcon = ui(CalendarDays);
export const LanguagesIcon = ui(Languages);
export const LikeIcon = ui(Heart);
export const CloseIcon = ui(X);
export const GapIcon = ui(Zap);
export const WarningIcon = ui(TriangleAlert);
export const SparklesIcon = ui(Sparkles);
export const CheckIcon = ui(Check);
export const ChevronUpIcon = ui(ChevronUp);
export const ChevronRightIcon = ui(ChevronRight);
export const ChevronDownIcon = ui(ChevronDown);
export const MessageIcon = ui(MessageCircle);
export const NoResultsIcon = ui(SearchX);
export const FinishIcon = ui(Flag);
export const MatchesIcon = ui(HeartHandshake);
export const SmokingIcon = ui(Cigarette);
export const PetsIcon = ui(PawPrint);
export const ShabbatIcon = ui(Flame);
export const KosherIcon = ui(Utensils);
export const HostingIcon = ui(Users);
export const SortIcon = ui(ArrowUpDown);
export const PencilIcon = ui(Pencil);
export const EyeIcon = ui(Eye);
export const AccessibilityIcon = ui(Accessibility);
export const BedIcon = ui(BedDouble);
export const NoiseIcon = ui(Volume2);
export const LogOutIcon = ui(LogOut);
