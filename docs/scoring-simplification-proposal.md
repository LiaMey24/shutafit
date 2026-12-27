# Proposal for team discussion: simplify the compatibility score to the five living habits

> Note (27 Dec 2026): written on `feat/mary-ui-languages`. When the branch was merged into `Dev`, some of it changed: the languages migration is `008_profile_languages.sql`, and the questionnaire wording, the own-practice questions, the personality display, the 0% default minimum and the filters on Matches stayed as in `Dev`. Groups are built. `CLAUDE.md` describes the current state.

**Status: discussion only. Nothing is implemented.** `matchScore` is unchanged: 60 % living habits and 40 % personality
(`HABITS_SHARE` in `frontend/src/matching/score.ts`). Michelle owns the matching logic.

## Today

- Habits block (60 %): cleanliness 25 %, sleep 20 %, guests 20 %, noise 20 %, presence 15 % (`HABIT_WEIGHTS`), each as
  `1 - |a - b| / 4`.
- Personality block (40 %): hobbies 30 %, social battery 25 %, shows 15 %, music 15 %, weekend 15 %.
- Hard filters (smoking, pets, kosher, Shabbat, budget, areas) decide who is shown at all.
- Hobbies, shows, music, weekend and social energy are no longer displayed anywhere, but they still decide 40 % of the
  percentage. The full profile now shows the five habit scales next to the percentage, with a note that the percentage
  also reflects other answers: the visible comparison does **not** fully explain the score.

## Proposed (future) simplification

Score = the average of the five habit similarities with **equal weights** (20 % each), instead of 60 % habits (weighted
25/20/20/20/15) + 40 % personality. Then the five scales shown on the full profile would explain the percentage completely,
and the questionnaire's personality part would no longer affect matching.

## Questions to decide first

1. Should hobbies, shows, music, weekend and social battery stop affecting the score? (They would stay in the
   questionnaire, unless it is also simplified. Users already cannot see them.)
2. Equal weights or keep the current habit weights? Equal weights are easier to explain; cleanliness currently counts more.
3. What happens to existing scores, demo-profile scores (average 63 % for the sample user) and the 60 % Discover minimum?
   Dropping personality changes every percentage, so the default minimum should be re-checked.
4. Treatment of a missing or out-of-range answer (see `docs/michelle-review-scoring.md`, the unclamped `scaleSimilarity`).
5. Whether "Lifestyle" in the breakdown bars (which is the habits block) and the other category bars should be reworked at the
   same time.

## If approved: scope of the change

`score.ts` (weights and blocks), its tests (`matching.test.ts`, `minScore.test.tsx`), the score notes in the UI
(`habitScale.scoreNote`) and `docs/michelle-review-scoring.md`. No database change: all inputs already exist.
