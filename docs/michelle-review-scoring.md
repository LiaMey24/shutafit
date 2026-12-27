# Compatibility scores and the Discover minimum: notes for Michelle's review

> Note (27 Dec 2026): written on `feat/mary-ui-languages`. When the branch was merged into `Dev`, some of it changed: the languages migration is `008_profile_languages.sql`, and the questionnaire wording, the own-practice questions, the personality display, the 0% default minimum and the filters on Matches stayed as in `Dev`. Groups are built. `CLAUDE.md` describes the current state.

Nothing in `matchScore`, the weights, `hardFilters.ts`, the score colour thresholds (55 / 75) or the questionnaire was
changed. Everything below is presentation on Discover, or a finding for you to decide.

## 1. Proposed: default minimum compatibility 60 %

- `SearchFilters.minScore` (default **60**, slider 0–100 in steps of 5) in the existing Discover filter sheet.
- Applied only to the **Discover** deck, after the unchanged hard filters and the unchanged descending sort
  (`buildDeckFrom`). It hides, it never reorders and never edits a score. At 0 % the deck is exactly the old deck.
- Counts as an active filter when it differs from 60; "Reset all" restores 60. The Matches screen shares the filter
  sheet but neither shows nor counts it (existing matches are not hidden by score).
- When nobody reaches the minimum, Discover says so and offers "Lower the minimum to N %" (the lowest 5 % step that
  reveals the best hidden profile) and a shortcut to the filters. The "I swiped everyone" and "your search matches
  nobody" states are unchanged.
- The intended UX "prioritise 70 %+": the existing sort already puts 70 %+ first. The ring colours / labels still use
  55 and 75 (`scoreLevelKey`, `scoreColor` in `ui.tsx`); aligning them to 60 / 70 is a one-line change for you to decide.

**Decision needed:** is 60 right as the default, should it be user-adjustable (as built), and with a small real-user pool
is an empty Discover acceptable (it will happen often) or should the default be lower until the pool grows?

## 2. Bug: `scaleSimilarity` is not clamped for out-of-range answers

`scaleSimilarity(a, b) = 1 - |a - b| / 4` assumes both answers are 1–5. The blank onboarding draft stores unanswered
habits as `0`, and `0` against a `5` gives `1 - 5/4 = -0.25`, so a sub-score can go **negative**: in an audit with all
answers unanswered, one profile had a habits score of -1 % and the totals were 10–47 %. Onboarding cannot save without
answering every habit (`valid` in `Onboarding.tsx`), so real saved profiles are not affected today, but any profile
with a 0 / missing value (a half-migrated row, a future skipped question, a test fixture) is scored against a wrong
scale. Proposed fix (yours to decide, not made): treat a value outside 1–5 as "unknown" (neutral 0.5, like empty tag
lists in `jaccard`) or clamp the result to 0–1. Not touched here because it changes the algorithm.

## 3. Demo data

- Four new highly compatible demo users (d21–d24, 80 %+ for the sample profile "Dana") were added without touching any
  existing profile; the low-score examples (d4 and d15 at 35 %, d8 at 45 %) are preserved for testing the threshold.
- They are **frontend-only**: `swipes`, `matches` and `messages` reference `profiles(id)` by foreign key, so a like on a
  profile that has no database row would fail. They are therefore offered only in offline demo mode (no login). Seeding
  them for the shared demo would need a new migration (not prepared, not applied).

## 4. Other findings from the audit (unchanged)

- Scores depend only on the five habit answers and the personality answers; conditions, lifestyle chips and languages
  are not inputs. The "Conditions" bar on the match tab compares the two people's own practices (smokes, has a pet,
  keeps kosher / Shabbat), which new users no longer answer (defaults `false`).
- The sample profile gives an average of 63 % across the original 20 demo users; 6 of 17 deck candidates are at 70 %+.
