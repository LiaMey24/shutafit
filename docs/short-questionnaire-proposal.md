# Proposal for team review: onboarding questionnaire with only the five living habits

> Note (27 Dec 2026): written on `feat/mary-ui-languages`. When the branch was merged into `Dev`, some of it changed: the languages migration is `008_profile_languages.sql`, and the questionnaire wording, the own-practice questions, the personality display, the 0% default minimum and the filters on Matches stayed as in `Dev`. Groups are built. `CLAUDE.md` describes the current state.

**Status: dev-only preview.** Open `http://127.0.0.1:5173/#/dev/short-questionnaire` (development server only, it is not in the
production bundle). It shows just the five living-habit questions (the same interactive scales), requires all five before the
final button, and ends with **"Find my fit"** (Hebrew: "למצוא את הפיט שלי"). It saves nothing: no profile, no store, no
database. The real onboarding still has all its questions and validation.

## What is unchanged until the team approves

- Personality questions (social battery, weekend, hobbies, shows, music) and their required-answer validation
  (`valid` in `Onboarding.tsx`, step 4).
- `matchScore` (60 % habits / 40 % personality), the weights, the hard filters.
- The profile model and database columns.

## What adopting it would touch (integration dependencies)

1. **Database.** `profiles.social_battery` and `profiles.weekend` are `NOT NULL` with check constraints (migration 001), and
   `hobbies` / `shows` / `music` default to `{}`. A profile without those answers cannot be written today. Options: make the
   columns nullable (a migration, Lia to apply), or keep storing neutral defaults (which would be invented answers: not
   recommended).
2. **Backend.** `PUT /api/profile` is a full-row upsert and validates these columns; it would need to accept their absence.
3. **Matching (Michelle).** With no personality answers, the 40 % personality block has no inputs. Either the score becomes
   habits only (see `docs/scoring-simplification-proposal.md`: five habits, equal weights) or personality gets a defined
   "unknown" rule. Related: the unclamped `scaleSimilarity` for missing values (`docs/michelle-review-scoring.md`).
4. **Frontend.** `Profile.personality` is a required field in the type, the seeds and the cards; the onboarding `valid` check
   and the step-4 screen change; demo profiles would keep their personality data (display-only today).
5. **Existing users** keep their stored personality answers; nothing is deleted.
6. **Other questionnaire steps** (details, housing, conditions) are not part of this proposal and stay as they are.

## Decision needed

Whether to shorten the questionnaire, and with which matching rule for the missing personality part. Until then nothing in the
real onboarding changes.
