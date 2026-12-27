# Integration with `origin/Dev`: known conflicts (for the team session)

> Note (27 Dec 2026): written on `feat/mary-ui-languages`. When the branch was merged into `Dev`, some of it changed: the languages migration is `008_profile_languages.sql`, and the questionnaire wording, the own-practice questions, the personality display, the 0% default minimum and the filters on Matches stayed as in `Dev`. Groups are built. `CLAUDE.md` describes the current state.

Nothing was merged, rebased or resolved. This branch (`feat/mary-ui-languages`) was cut from `origin/Dev` at `f940115`.
At handover time `origin/Dev` was at `97cf347` (5 commits ahead of that base):

- `97cf347` Merge pull request #18 (profile picture) and its commits `da688d0`, `10d9edf`, `41b461f`, `29a1771`: profile picture picker
  (gallery, camera, crop, view, remove) in `frontend/src/photo/*`, `store/safeStorage.ts`, a `pfp` subagent, and edits to
  onboarding, My Profile, the shared UI helpers and the store.

A read-only dry run (`git merge-tree --write-tree`) of this branch against `origin/Dev` reports **8 content conflicts**
(and clean auto-merges for `CLAUDE.md` and `frontend/src/index.css`):

| File | Dev side (PR #18) | This branch | Resolution notes |
|---|---|---|---|
| `frontend/src/screens/Onboarding.tsx` | photo step now uses `PhotoPicker`; step markup moved | step 1 uses the language multi-select, interface-language menu, shared `HousingFields`/`HabitFields`, simplified step 3/4 | keep both: Dev's picker in the details step plus the new fields; re-check the dialog spacing fix |
| `frontend/src/screens/MyProfile.tsx` | avatar / photo editing hooks | rewritten as read-only sections with Save/Cancel | add Dev's photo view/change/remove actions to the new header |
| `frontend/src/store/useApp.ts` | `safeStorage` for persistence | `seenMatches`, `markMatchesSeen`, demo matches, unmatched handling | combine: keep `safeStorage` as the persist storage and keep the new state |
| `frontend/src/types.ts` | photo field type change | `languages`, `conditionPrefs`, `hostsPartners`, `lifestyle`, `moveIn`, `gender` | union of both |
| `frontend/src/components/ui.tsx` | `Avatar`/`Hero` photo handling | `PageTitle`, score ring tweaks, `ScalePicker` untouched | keep Dev's photo rendering plus `PageTitle` |
| `frontend/src/components/MatchModal.tsx` | small avatar change | icons, `bdi` names, send icon | keep both |
| `frontend/src/screens/Chat.tsx` | small avatar change | date separators, composer, relative log fix, bdi | keep both |
| `frontend/src/screens/Matches.tsx` | small avatar change | rewritten list, tabs, sort menu, rings | keep both |

After resolving: re-run `npm test` (frontend and backend), `npx tsc -b`, `npm run build`, then check by hand: choose a photo
(gallery, camera, crop), remove it, avatars on Discover, Matches, Chats and My Profile, onboarding to completion, language
switching, and reload persistence. `docs/final-acceptance-qa.md` lists the flows already verified on this branch.

A local-only recovery branch `backup/mary-ui-languages-checkpoint` (not pushed) holds the exact working tree from before the
commits.
