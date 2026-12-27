# Living-habit questions: wording note for Michelle's review

> Note (27 Dec 2026): written on `feat/mary-ui-languages`. When the branch was merged into `Dev`, some of it changed: the languages migration is `008_profile_languages.sql`, and the questionnaire wording, the own-practice questions, the personality display, the 0% default minimum and the filters on Matches stayed as in `Dev`. Groups are built. `CLAUDE.md` describes the current state.

**Copy change only.** The numeric values (1 to 5), the scale directions, the required-answer validation, the stored fields,
the scoring weights and the matching formula are untouched. Only the question text, the endpoint/selected labels and the five
answer descriptions per scale changed (Hebrew in `frontend/src/data/questions.ts`, English in `frontend/src/i18n/labels.ts`).

## Principle

The questions now ask about **personal preferences and comfort**, not about reported behaviour, and no answer is worded as
better or worse than another. This matters for matching: the answers are used to find people whose *preferences* are compatible,
so asking "what do you prefer / feel comfortable with" is the more accurate input than "what do you do", and it avoids people
over- or under-reporting to look good.

| Habit (stored key) | Question (English) | 1 ... 5 (direction unchanged) |
|---|---|---|
| Cleanliness (`cleanliness`) | How important is a clean and tidy home to you? | Relaxed about it ... Very important |
| Sleeping hours (`sleep`) | What is your preferred sleep schedule? | Early bird ... Night owl |
| Presence at home (`presence`) | How much time do you prefer to spend at home? | Mostly out ... Mostly at home |
| Hosting frequency (`guests`) | How often do you feel comfortable hosting guests at home? | Prefer not to ... Very often |
| Noise level (`noise`) | What kind of atmosphere do you feel most comfortable with at home? | Very quiet ... Very lively |

Each position also has a one-line description in the first person ("I prefer ...", "... is comfortable for me"), shown under
the scale when it is selected. Hebrew equivalents are in `questions.ts`.

## Consistency

The same strings drive onboarding, the shortened-questionnaire preview, My Profile (editor and read-only scales) and the
candidate comparison, so the wording is identical everywhere. The scale titles ("Cleanliness and tidiness", "Noise level", ...) and
the gap texts keep their previous names.

## Points to confirm

1. A **semantic shift** for existing profiles: people who answered the old wording ("how tidy do you keep ...", scenario
   questions) now see their number under a preference wording. The numbers keep their direction, so scores do not change, but
   the meaning drifts from "behaviour" to "preference". No migration of stored answers is proposed.
2. The Hebrew wording has not been reviewed by a native speaker.
3. "Cleanliness" position 1 is worded as "Relaxed about it" (a preference), not "messy".
