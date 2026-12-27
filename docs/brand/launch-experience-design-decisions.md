# Shutafit launch experience: design decisions (Mary Sternlieb)

This document is the **design** record. It is separate from the implementation (commit `afecbe5` and its wiring commit) and from the visual QA record (`launch-experience-visual-qa.md`).
The decisions, the exact geometry, the numbers and the acceptance criteria below are Mary's, taken from her own briefs in the project sessions; the code was written
with Claude Code (the Claude assistant in the app) to that specification and reviewed and approved by Mary in the preview.

## Evidence (project session history)

| Date | Session transcript | What Mary specified |
|---|---|---|
| 22 Nov 2026 | `55f98498` (App opening animation brief) | First concept: a large filled lavender heart, centred, shrinks while moving to the dot of the **i** in "Shutafit", the wordmark fades in, the heart lands exactly on the i and replaces its dot, hold, fade into the app. About 1.5-2 s, smooth easing, no bouncing, plays only on launch (not on tab changes), reduced motion respected, heart aligned at every screen size. |
| 24 Dec 2026, 13:11 | `da4cc1d9` ("Shutafit - Final UI project") | The **approved logo and loading animation** brief (below). |
| 24 Dec 2026, 13:32 | `da4cc1d9` | Refinement 1: keep the circulating liquid exactly as it is; on ready, no convergence or predetermined finishing point, complete from wherever the liquid is, quickly (about 200-300 ms), then the existing docking. |
| 25 Dec 2026, 10:41 | `c63e1870` ("Liquid-fill completion animation") | Refinement 2: replace "Ready at once" with a **continuous liquid-fill transition**: continue from the exact current position and shape; the leading edge keeps moving clockwise along the heart path; the trailing edge stops, so the liquid grows until the heart is full; no simultaneous fill, colour change, restart, jump or forced meeting point; then become the heart-shaped dot above the i. "One uninterrupted motion." |
| 25 Dec 2026, 10:56 | `c63e1870` | Continuity bug report: the liquid jumped to the same place every time before the final fill. Required: start from the exact visible frame (head, tail, stream length, velocity), the meeting point depends on when readiness occurs, investigate phase resets, remounting, elapsed-time resets, preview timing differences, compare the last loading frame with the first completion frame in live playback, test arbitrary ready moments in the preview and the real start-up. Do not change geometry, colours, loading motion, tail easing or the wordmark transition. |
| 25 Dec 2026, 11:04 | `1b6587f1` ("Shutafit regression and demo video") | **Approval:** "The loading animation and questionnaire wording are approved." |

(The transcripts are in the author's local project history; this document quotes and summarises her own briefs. Session titles are the ones shown in the app.)

## What Mary designed

**Identity**
- Brand purple `#7845b5`. A heart with a rounded, house-shaped negative-space cutout. The wordmark is **Shutafit** with a small solid purple heart replacing the dot of the lowercase i, sitting directly on the stem without touching neighbouring letters, natural letter spacing preserved.
- Nothing else: no key, gradients, extra symbols or decorative effects.
- Exact geometry on a 140 x 140 grid (heart path, house path and the liquid track), given as paths in the brief and kept unchanged through every refinement (`geometry.ts`).

**Loading: a liquid that follows the contour**
- The heart is a **stationary container**; solid purple liquid circulates **clockwise** through it, masked to the heart minus the house.
- The liquid follows the **actual curved track** (not a rotating pie slice). Stroke 60 units, rounded caps and joins; unfilled colour `#e9def4`; one circuit about every **1550 ms**; the stream length "breathes" between **20 % and 46 %** of the track length (formula in the brief); about 65 sampled points; no gaps or ear-shaped holes above the house; the house never moves; no gradients or changing hues.

**Completion: one uninterrupted motion**
1. The fill **starts from the exact current position** of the liquid and keeps going clockwise; the head keeps its speed, the trailing edge eases to rest, the liquid grows until the heart is full. There is no meeting point chosen in advance: it depends on when the app became ready.
2. The completed heart shows briefly with the house cutout.
3. The heart **shrinks while the house closes** and **docks on the i** as the wordmark appears.
4. The finished wordmark **recedes into the distance and fades**, revealing the app.
- Reference timings (original spec): about 600 ms fill, 1000 ms docking, 550 ms recession; the final fill takes roughly 0.9-1.3 s depending on where in the loop readiness arrives. No artificial delay: it completes when the app is actually ready.

**Rules of use**
- The full launch animation plays once at start-up, never on ordinary navigation.
- Light and dark themes, Hebrew and English, responsive screens; reduced motion shows a static wordmark that only fades.
- Reusable SVG components; animation frames cleaned up on unmount; existing authentication, initialisation and error handling untouched.
- A development-only preview (`/dev/brand`) with manual loading and "ready" controls and a "ready at moment X" slider, so the animation can be reviewed independently of the app.

## How the design evolved (all by Mary's direction)
1. 22 Nov: heart shrinks to the i-dot (first concept, fixed 1.5-2 s).
2. 24 Dec: the liquid-in-a-container loading loop and the docking completion, with exact geometry and numbers.
3. 24 Dec: completion should not converge on a fixed point; quick seamless fill.
4. 25 Dec: replace the quick fill with a continuous clockwise fill that grows from the visible frame.
5. 25 Dec: continuity bug fixed (see the QA record); approved the same day.

## What is implementation, not design
`BrandAnimation.tsx`, `BrandSplash.tsx`, `Logo.tsx`, `motion.ts`, `wordmark.ts`, `geometry.ts`, `BrandPreview.tsx` and `brand.test.ts` (commit `afecbe5`), the `App.tsx` wiring (commit split from `79da2e1`). They realise the specification above; the specification and the acceptance decisions are the design contribution.
