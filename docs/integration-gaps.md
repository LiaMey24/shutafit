# Stitch UI: data and logic that do not exist yet

Written on branch `feat/mary-ui-languages` for integration with the rest of the team's work.
The approved Stitch screens ("Shutafit — Final UI") assume some data and behaviour that the app does not have.
Each item below was **left out of the UI on purpose** instead of being faked. "Owner" is a suggestion.

## Profile fields (`frontend/src/types.ts`, DB `profiles`)

| Needed by the design | Today | What to add |
|---|---|---|
| Roommate count ("how many roommates are you looking for?", filter + onboarding step 2). The number means *additional* roommates, not counting the user. | No field. | `Profile.roommateCount` (1, 2, 3, or "any") + DB column + a filter in `matching/searchFilters.ts`. |
| Room count (onboarding step 2). | No field. | `Profile.roomCount` + DB column (+ filter if wanted). |
| Housing type (shared apartment / room in an apartment / shared studio, onboarding step 2). | No field. | `Profile.housingType` + DB column. |
| Budget range (the design has min and max). | Only `filters.maxBudget`. | `filters.minBudget` if a minimum matters. |
| Spoken languages (multi-select in onboarding and My Profile). | `Profile.languages?: string[]` exists in the type and is shown on the Discover card, but nothing sets it, there is no DB column, and `useApp.ts` keeps only `gender` and `moveIn` across the login sync, so it would be lost on login. | Editing UI (planned in this branch), DB column, cloud mapping in `store/cloud.ts`, and add `languages` to the local-only merge in `useApp.ts` until the column exists. |
| `gender`, `moveIn` | Local-only (no DB column), already documented in CLAUDE.md. Real users without them are hidden by gender / move-in filters. | DB columns + cloud mapping. |

## Conditions and lifestyle

- **"Hosting a partner overnight"** (one of the five approved conditions): no field. Needs a boolean pair like the other deal-breakers (`hostsPartners` / `okWithPartners`) in `HardFilters`, in `passesHardFilters`, in the card (`matching/cardData.ts`) and in the filter sheet.
- **Lifestyle chips LGBTQ+ Friendly, vegetarian, vegan**: no data. The five other chips (works from home, quiet home, early bird, night owl, hosts friends) are *derived* from the 1–5 habit answers in `cardTraits()` (thresholds: presence ≥ 4, noise ≤ 2, sleep ≤ 2 / ≥ 4, guests ≥ 4). Those thresholds are a product decision to confirm; the card and the lifestyle filter both use them.
- **Filter locations**: the design wants searchable Israeli localities. The data model has 8 `AREAS` ids only.

## Matching and swipe logic

- **Daily swipe reset**: `today()` in `store/useApp.ts` uses the UTC date, so the free counter renews at 02:00/03:00 Israel time, not midnight. Left unchanged on request. The limit screen says "tomorrow", not "at midnight".
- **Per-category percentages on the card** (budget, area, conditions, lifestyle, move-in) are computed in `matching/cardData.ts` only to *explain* the result. The overall score is still `matchScore()`; the formulas for the categories are ours and should be reviewed.
- **Conversation starter** on the "It's a FIT!" screen: not built. CLAUDE.md says the product spec excludes auto-generated ice-breakers; the screen shows up to two shared traits from `buildInsights` instead.

## Chats and Matches

- **Unread counts** on the chat list: there is no read-state (no "last read" timestamp per conversation, locally or in the DB). Needs e.g. `lastReadAt` per match and a column/endpoint, then a badge.
- **Groups** (roommate groups, "Three-way FIT" suggestion, group chat, create-group flow, invitations that need every member's consent before a group is active): nothing exists. CLAUDE.md lists groups as planned but not built. Needs tables (groups, members, invitation status), RLS policies, group compatibility (pairwise scores of all members) and group messages. The Matches/Chats screens are built for individual matches only.
- **Per-chat options menu** is limited to what exists today (unmatch). Block/report/mute need backend support.
