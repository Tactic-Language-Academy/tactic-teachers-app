# TACTIC Teachers — Release setup

## Important
This package has been prepared and syntax-checked, but it has NOT been deployed to or tested against your live spreadsheet or Apps Script deployments. Back up the ERP spreadsheet and Apps Script before changes. Test with one active and one inactive teacher before releasing.

## 1. Apps Script
Use the EXISTING spreadsheet-bound ERP Apps Script project that contains `TeachersInfo`, `Teachers_143`, `Teachers_144`, and the current `doGet` (do not create a second `doGet`). Add two files:

- `TACTIC_Teachers_Auth.gs` — copy the file contents into a new `.gs` file.
- `TACTIC_Teachers_Bridge.html` — copy into a new HTML file with that exact name.

At the TOP of your existing `doGet(e)`, immediately after `var p = (e && e.parameter) || {};`, insert:

```javascript
if (p.teachersappbridge === '1') {
  return ttaBridgePage_();
}
```

If the existing `doGet` contains another `var p`, do not create an extra `doGet` and do not duplicate this router.

## 2. Script properties
In Apps Script > Project Settings > Script properties:

- `TEACHERS_APP_ORIGIN`: exact GitHub Pages origin, e.g. `https://YOURNAME.github.io` (no path or trailing slash).
- `TTA_DOC_FOLDER_ID`: existing teacher-document parent Drive folder ID. For your prior code this was `169u0hzZ0oAbMYHzQ-lFw8neHzyUlToCx`; verify it is still correct.

MailApp needs permission to send verification emails. Apps Script quotas apply.

## 3. Sheets and migration
In Apps Script editor run `ttaSetup()` once. It appends three columns to `TeachersInfo` without altering existing values:

- `TeachersID` (last 5 digits of existing `National ID`, as text)
- `Status` (`ACTIVE` / `INACTIVE`)
- `TeachersEnglishName`

Then run `ttaBackfillExisting()` once to populate IDs from existing ten-digit national IDs and set blank statuses to `ACTIVE`. Check for duplicates and verify five-digit IDs (including leading zeros). The existing eight original columns are preserved.

The setup also creates hidden `TeacherAppSessions` to store token hashes, not raw tokens. This sheet is used for revocation. Do not edit it manually.

**Important:** A teacher must appear in the latest `Teachers_<term>` sheet, AND have a matching email and ID in `TeachersInfo`, AND have an active status. An old teacher can sign in without signing up again. A new teacher must be in the current roster before registering.

## 4. Deploy
Deploy Apps Script as a new version of the EXISTING web app (execute as owner; access as appropriate for your staff). Copy its `/exec` URL.

In `assets/app.js`, replace:

`__SET_YOUR_APPS_SCRIPT_EXEC_URL__`

with the actual `/exec` URL, without a query string. Do not alter the other six module endpoint URLs.

Upload the web files to a SEPARATE test GitHub Pages repository first. Once verified, release to your production Pages repository.

## 5. Original slider files
Copy your ORIGINAL `Slide1.png`, `Slide2.png`, `Slide3.png` into `assets/`. These images were referenced in your original index.html but their actual image files were not in the supplied package. The slider scales images without cropping, using blurred background fill.

## 6. Security / known limitations
- Login requires the email address, five-digit Teacher ID and a six-digit verification code delivered to that email. Email+ID alone is insufficient to protect personal data.
- Every new in-app module launch rechecks the teacher's active status. An open app rechecks every 60 seconds; inactive users are logged out. This is not a real-time push logout.
- **The EXISTING legacy Apps Script module URLs are NOT access-controlled by this new bridge.** A teacher who knows a direct old module URL may still access it. Full revocation requires adding server-side authorization checks to each old endpoint, including the separately deployed Lesson Plan endpoint. Do this before claiming complete access revocation.
- Profile photos and cover selection are local browser previews only, not saved to Drive or Sheets.
- Performance cards show dashes until actual tracking is integrated; no sample statistics are displayed.
- Current term is calculated from the highest `Teachers_<term>` and latest `Levels_<term>` sheets. Only teacher roster terms are selectable. Confirm your roster sheet naming before launch.
- Sign-up stores three submitted documents in the configured Drive folder, and the links in `TeachersInfo`. Existing document permissions are not changed; new files are private by default.
- The full national ID is collected only at sign-up and stored in the existing `National ID` column; the app uses the last five digits as Teacher ID. Log In asks only for the five-digit Teacher ID.
- Never expose `TeachersInfo` directly to a public browser. The bridge returns only the authenticated teacher's profile.

## 7. Smoke test
1. Existing active teacher: email + 5-digit ID -> email code -> own name and profile visible.
2. New teacher on current roster: sign up with 10-digit national ID, matching last five digits, details and three documents -> email code -> profile saved.
3. Invalid five-digit ID, wrong email, wrong verification code -> denied.
4. Change `Status` to `INACTIVE`: app logs out within about one minute; next login fails.
5. Remove teacher from latest `Teachers_<term>`: same result.
6. Course defaults to latest `Teachers_<term>`; reports defaults to latest relevant `Levels_<term>`; older terms only when available.
7. Check all six existing module links open the SAME original HTML forms.
8. Check Books, Audios, Videos links, mobile slider, dark theme and safe-area bottom tabs.


## Registration and approval workflow (V3)
- Sign Up asks for the **10-digit National ID** and never asks for Teacher ID. The server derives `TeachersID` from its last five digits.
- Existing teacher Log In still uses Email + five-digit Teacher ID + email OTP.
- `ttaSetup()` adds `RegistrationStatus`, `RegistrationSubmittedAt`, `EmailVerifiedAt`, `ReviewedAt`, `ReviewedBy`, `ApprovedAt`, `RejectedAt`, `FirstLoginAt`, and `LastLoginAt`. It also creates `TeacherRegistrationEvents`.
- **New registration is `PENDING` + `INACTIVE`. No session is created.** Email verification precedes registration submission.
- Existing records: run `ttaBackfillExisting()` to set blank `RegistrationStatus` to `APPROVED`; existing `Status` values are preserved.
- After reviewing a new applicant, an authorized administrator runs `ttaReviewRegistration('12345', true, 'Admin')` in Apps Script. Reject with `false`. This function is not exposed to the public bridge.
- For successful login, approval, `ACTIVE` status, and presence in the **latest** `Teachers_<term>` sheet are all required.
- **Do not approve registrations solely based on the submitted National ID**. Check documents and roster identity; five-digit suffixes can collide.
- Historical timestamp columns and events begin tracking after installing V3. They do not reconstruct past events.
- Previous setup instructions mentioning instant access after signup are superseded by this workflow.
