# Shutafit launch experience: visual QA record

Separate from the design decisions (`launch-experience-design-decisions.md`) and from the implementation commits. It lists what was checked, by whom and when,
what the evidence is, and what is **not** covered.

## 1. Acceptance criteria (Mary's briefs, 24-25 Dec 2026)
- Loading loop unchanged by every later refinement (geometry, colours, one circuit about 1550 ms, stream 20-46 % of the track, house stationary).
- On "ready": no jump, no restart, no designated meeting point; the fill continues clockwise from the exact visible frame; the final meeting point depends on the moment of readiness.
- Then the heart docks on the i, the wordmark recedes, the app is revealed.
- Tested at several arbitrary readiness moments, in the preview **and** in the real start-up.

## 2. QA done during the work (25 Dec 2026, from the session reports)
Evidence: the assistant's reports in session `c63e1870` ("Liquid-fill completion animation"), which Mary reviewed.
- **Continuity at the moment of ready (10:45):** position and speed continuous; head at constant clockwise speed, trailing edge easing to rest over 220 ms; the tail dip is at most 2 % of the track and is covered by a test.
- **Coverage (10:45):** the final frame was rendered without the extra solid layer: the liquid alone covered the whole heart in **7 cases** (ready at 0, 300, 600, 775, 1000, 1300 and 1540 ms), no light pixels left.
- **Live runs (10:45):** ready pressed at 300, 900 and 1400 ms; each run went filling, docking, receding, finished.
- **Jump report (10:56) and fix (10:59):** the cause found was the animation clock using wall-clock time: when the app became ready and blocked the main thread for a few hundred ms, the next frame jumped ahead. Fix: the clock advances by the time between frames, capped at 34 ms (`MAX_FRAME_MS`). Stall simulation (head movement on the first completion frame): 3.0 on a normal frame, 6.2 for stalls of 250 ms to 2000 ms (at most about two frames), where before it would have jumped by the whole stall. Replay at a controlled 60 fps clock with ready after 12, 40, 70 and 95 frames: head moved 3.0 on the last loading frame and 3.0 on the first completion frame. Noted limit: with a very fast load the app can be ready before the first frame, so completion starts from the start of the cycle by design.
- **Approval (11:04):** Mary approved the loading animation. Final regression the same day (session `1b6587f1`), and the first 3 s of the 30 s demo video show the approved start-up.

## 3. Re-verification done for this review (27 Dec 2026)
At the original commit `afecbe5` plus the `App.tsx` wiring commit:
- Type check clean, **94 frontend tests pass**, production build works. The brand tests (`brand.test.ts`) cover: the approved paths exactly, clockwise track, stream length stays within 20-46 %, one circuit per 1550 ms, completion identical to loading until ready, continuity of position and speed at the moment of ready, constant head speed and tail never moving backwards, fill ends exactly at full coverage, dock and recede timings, and the dock tip landing on the i stem.
- **Recordings** (headless Chrome, 360 x 640, light theme, motion on):
  - `launch-animation-preview.gif`: the design preview stage, complete cycle: loading loop (two circuits), "ready", the fill, the house closing while the heart shrinks, docking on the i, the wordmark receding. Frame strip: `frames-design-preview.jpg`.
  - `launch-animation-startup.gif`: the real app start-up, from page load, the loading loop, docking and recession revealing the actual first screen. Frame strip: `frames-real-startup.jpg`.
  - `ready-at-three-moments.jpg`: ready pressed 350, 900 and 1350 ms into the loading cycle (one row each; first image just before, then the next five about 33 ms apart): the liquid keeps going from where it was and the fill continues from a different place each time.
  - `reduced-motion-startup.jpg`: with reduced motion the start-up shows only a static wordmark that fades; no liquid or docking.
  - Reproduce with `record-launch-animation.mjs` (Playwright and Chrome; start the app with `npm run dev` first).

## 4. Not covered (stated plainly)
- The recordings are screenshots at about 25 frames per second, not frame-perfect; frame-exact continuity is established by the unit tests and by the session QA above, not by these GIFs.
- The `ready-at-three-moments` strips show only the first ~200 ms after ready; the fill continues for about 0.9-1.3 s.
- Dark theme, Hebrew/English wordmark placement and real devices were reviewed by Mary in the preview in the original sessions but were **not** re-recorded here.
- No end-to-end or security review of this feature exists separately. It adds no network request, storage, input handling or API.
