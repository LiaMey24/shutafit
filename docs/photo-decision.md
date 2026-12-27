# Profile photo: decision for this version

**One profile photo per person.** The specification (`Shutafit-Spec-v2.docx`, the registration paragraph and the list of
collected personal data) now says "one profile photo". The earlier proposal for up to three photos is dropped.

What the app does, and keeps doing, is Lia's picker from PR #18 (`frontend/src/photo/*`): gallery, camera, crop,
view/replace and remove, one JPEG data URL (512 px, at most 160,000 characters) in `profiles.photo`.
No schema, API or upload-limit change is needed, and no new migration.

## Check after the Dev integration (not done yet: the integration has not happened)

Run on the integrated branch, with an isolated test account or the offline demo, never someone's real data.

1. Add: a person without a photo adds one (gallery, then camera, then crop) and it appears in My Profile.
2. Replace: view, choose another photo, crop, save; the old one is gone everywhere.
3. Remove: confirm removal; initials/silhouette appear in My Profile, Discover and Matches.
4. Persistence: reload the page, then sign out and in (or, offline, reopen the tab); the same photo state remains.
5. Display: the photo shows in My Profile, on the Discover card and the full profile, in Matches, Chats, the conversation
   header and the match screen, in Hebrew and English, light and dark.
6. Storage full: with nearly full browser storage the picker reports the failure and keeps the previous photo.
7. Another user's view: a second account sees the new photo after its next refresh.

Report each failure with exact steps, expected and actual result, and the screen.
