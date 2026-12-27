# Merge of `origin/Dev` (2d909b5) into `feat/mary-ui-languages`

Branch: `merge/dev-into-mary-ui` (local; nothing pushed, Dev untouched). Replaces the earlier prediction in `dev-integration-conflicts.md`:
16 files conflicted (the 8 predicted plus 8 from PRs #16, #19, #21, #22, #23). Both sides were kept; nothing was dropped.

## How each conflict was resolved
| File | Resolution |
|---|---|
| `backend/src/routes.ts` | Dev moved `BadRequest`/`text` to `http.ts`; kept my `languageIds` validation. |
| `App.tsx`, `RouteA11y.tsx` | Kept my four-tab bar and translated titles; Dev's group routes added (`/groups`, `/groups/:id`), group titles translated. |
| `MatchModal`, `SwipeCard`, `Chat`, `Matches`, `insights.ts`, `ui.tsx` (Hero) | My versions; Dev's silhouette placeholder for people without a photo is kept (`Avatar` takes an unused `name`). |
| `MyProfile.tsx` | My read-only sections; the header photo is now Lia's `PhotoPicker` (view, replace with reposition/zoom, remove); pets line shown. |
| `Onboarding.tsx` | My four steps; photo step uses `PhotoPicker`; weekend is a multi-choice list; TV answers use `pickShows`; area step uses Dev's `AreaPicker` through `HousingFields`. |
| `CandidateDetail.tsx` | My sections; areas via `areaText`, pets via `petSummary` (translated). |
| `types.ts`, `questions.ts`, `seedProfiles.ts` | Both sets of fields; Dev's new demo answers (weekend lists, trimmed tags) with my demo conditions/lifestyle and d21–d24. |
| `useApp.ts` | My store plus Dev's `safeStorage`, `saveProfile` returning a boolean, and the version-1 answers migration. |

## Added to make the two work together
- Spoken-language names, area text (`areaText`), pet summary and 12 English option labels (`writing`, `none`, `any`, `israeli`, `hosting`, `work`, `sleep`, `dog`, `cat`, ...).
- **Chats has two tabs** (Private chats default, Group chats). Group chats list only joined groups (database consent rules), newest activity first (`GET /api/groups` now also returns the last message), own search and empty state. Invitations are a badge on the Chats tab; creating a group and answering an invitation stay on `/groups`. The bottom bar stays at four pages.
- Photo remove asks inside the dialog (native `confirm()` is blocked in some browsers and silently cancelled). Picker emojis replaced with outline icons.
- Tests: `groupChats.test.ts`, `chatsTabs.test.tsx`; demo scores d4/d15/d8 updated (34/34/42) because Dev changed the demo answers.

## Decisions for the team (not made by this merge)
1. Habit-question wording: mine (preference/comfort, `docs/habit-question-wording.md`) vs Dev PR #19 (behaviour: dishes, "a regular Tuesday", visitors). Mine is in.
2. Pet owner details (kind, free text) and "prefer not" attitude from PR #22 exist in the data and show on profiles, but onboarding no longer asks "do you have a pet" (my earlier removal of own-practice questions). Re-add or keep?
3. Questionnaire wording of PR #23 for hobbies/TV titles was not applied (my titles kept).
4. Groups, group detail, picker dialogs and area suggestions are Hebrew only; the English interface shows Hebrew there.
5. Migration numbers: Dev has 004 groups, 005 pets, 006 questionnaire, 007 grants; mine is `004_profile_languages`: renumber to 008 before applying anywhere.

## Sign-up trimmed (after the merge)
- The last step asks only the five living habits and the hobbies. Social energy, weekend style, TV and music are no longer asked; hobbies gained "Music" and "Movies and series". Hobbies are editable in My Profile and show under the bio on the full profile (not on cards or the card preview); nothing else personality-related is shown.
- Existing answers are kept in the database and in saved profiles (not shown, still used by the score). Unanswered social energy is neutral in the score.
- **Needs migration `008_optional_social_energy.sql`** (drops NOT NULL on `profiles.social_battery`). Until Lia applies it, saving a profile without that answer is rejected by the database. Not applied by me.
