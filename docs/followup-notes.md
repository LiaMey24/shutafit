# Follow-up on top of Dev (`feat/followups-on-dev`)

Base: `origin/Dev` at `1b52890` (already contains Mary's redesign from PR #27 and everything merged up to #32). Reference kept, not merged:
`merge/dev-into-mary-ui`. Only what Dev was missing was brought over.

## What was already on Dev (not redone)
Photo picker with icons and translations (PR #18 follow-ups), Groups screens, custom areas, questionnaire update, landing page, 18+ age rule.

## What this branch adds
- **Theme button** (circular, sun in light / moon in dark) on Discover, Matches, Chats, My Profile and the card preview; same saved setting as Appearance.
- **Chats**: Private chats (default) and Group chats tabs; the bottom bar is four pages again (Groups tab removed; invitations are a badge on Chats, answered on `/groups`). `GET /api/groups` also returns the last message.
- **Photo picker**: removal is confirmed inside the dialog (native `confirm()` is blocked in some browsers and silently cancelled).
- **Sign-up**: step 3 keeps the "about me" questions (smoking, kosher, Shabbat, pets); step 4 is the five living habits plus optional hobbies. Finishing needs the habits only.
- **My Profile**: optional Hobbies (18 choices, up to five) and Personality (social energy, weekend, TV, music) sections with "add" buttons; a dismissible prompt after sign-up (bar on Discover, card on My Profile).
- **Full profile**: hobbies as tags under the bio; personality answers only when given. Hobbies are not on Discover cards or the card preview.
- **Scoring**: `livingScore` (the five habits only) is the score on Discover, Matches, Chat, the match screen and group pairs, orders the deck and feeds the 60 % filter. `personalityCompat` (explicit answers both people gave, proposed minimum 0.5 of the personality weight) is built and tested but **hidden** (`SHOW_PERSONALITY_SCORE = false`) until Michelle agrees the minimum.
- **Server**: hobbies validated (at most five known ids; the earlier choice "writing" stays valid); migration `010_optional_social_energy.sql`.

## Effect of living-only scoring (sample profile, 21 candidates after hard filters, offline demo data)
| | Before (60 % habits / 40 % personality) | Living only |
|---|---|---|
| Pass the 60 % filter | 13 | **19** |
| Pass 70 % / 80 % | 10 / 6 | 16 / 12 |
| Average score | 67 | 80 |
| Top 10 in common | | 9 of 10; 16 profiles change place, at most 6 places |
| Cross the 60 % line (all upward) | | d2 57→75, d10 46→61, d11 50→64, d14 47→65, d18 52→74, d19 58→80 |

The same 60 % cutoff is now much less selective. Whether to raise the default is a team decision.

## Needs the team
1. **Michelle**: the minimum comparable answers before any Personality percentage is shown, and approval of living-only as the main score (spec section 5 says the score mixes habits and personality).
2. **Lia, deploy order**: migration `010` (drops NOT NULL on `profiles.social_battery`) must be applied before or with the frontend. Without it the last sign-up step is rejected by the database. Not applied by me anywhere.
3. Default minimum score (60 %) now lets 19 of 21 demo candidates through.
4. Own-practice answers (smokes, kosher, Shabbat, pets) stay in sign-up: the team decided on 2026-12-27, because hard filters compare them with other people's deal-breakers.

## Verified on an isolated database (in-memory Postgres, migrations 000-010, no shared database)
Sign-up with five habits only is stored (social energy empty, other lists empty); editing hobbies/personality afterwards works; a second account sees the answers and sees them cleared again; the server rejects 6 hobbies, unknown ids and `social_battery` 0 or 6; the earlier "writing" choice still saves; without migration 010 the same sign-up is rejected.
