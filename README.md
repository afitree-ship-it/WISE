# WISE: Internship and Co-op Portal

WISE is the web portal of the Work-Integrated Science Education Unit, Faculty of Science and Technology, Fatoni University (Thailand). Students use it to find placements and record their internship. Staff use it to track every student through the placement cycle.

It runs entirely on free services: a static React site (for example on Vercel) and a Google Apps Script backend that stores data in a Google Sheet and files in Google Drive. There is no paid server, database or API key. Any faculty with a Google account can run its own copy.

## Features

**Open to everyone, no login**
- Internship schedule with date ranges
- Document centre: PDF forms grouped by category, downloadable
- Placement sites, filterable by major
- Step-by-step checklist for students
- Interface in Thai, English, Arabic and Malay; content entered in Thai is translated automatically

**On phones and tablets**
- Bottom bar with a glass look: tap a tab, or slide a finger along the bar and let go on the one you want
- Home page that lists what the student has to do now, and a request form in five short steps
- Can be added to the home screen and opened like an app
- Buttons at least 44 px high, long names wrap instead of being cut, and the bar steps aside while the keyboard is open
- On a slow or lost connection the page says so, keeps what was typed, and never saves the same request twice
- Computers with a mouse keep the menu at the top (students) or on the left (staff)

**Students (own account: student ID + password, approved by staff)**
- Register from the landing page; staff approve the account before its first use
- Send a request for an internship or co-op placement, attach PDF files or photos of documents, edit it while it is waiting, and follow the decision
- Profile with photo and placement history
- Logbook: organisation, location on a map, mentor, lodging, coworkers
- Weekly diary (Monday to Sunday)
- Time clock with geofence: the student pins the workplace once, then can clock in and out only within its radius, using server time
- Attendance summary: days present, hours, late, left early
- Mentor evaluation: the student shares a QR code or link, the mentor scores 4 areas from 1 to 5 and the result is calculated automatically

**Staff (password checked on the server)**
- Student status tracking, with supervisors assigned live (field locking prevents two people editing at once)
- Manage schedules, sites and documents
- Drag-and-drop upload of several PDFs at once, saved to Google Drive in folders per category
- Drag to reorder documents
- View each student's logbook, diary, attendance map and evaluations
- Approve, refuse or suspend student accounts, and issue temporary passwords
- Review placement requests: approve, send back with a note, or refuse. An approved request is added to status tracking
- Open the files attached to a request
- Cancel a mentor's result that looks wrong; the student then gets a new link
- Close all lecturer links at once and make a new one
- Unlock a workplace pin
- Edit evaluation criteria and the student checklist
- Branding: logo, favicon, site title

## How it works

```
Browser (React 19 + Vite + TypeScript)
   │  GET  public data (sites, schedules, forms, statuses, settings)
   │  POST everything else (text/plain, so no CORS preflight)
   ▼
Google Apps Script web app (code.gs)
   ├── Google Sheet: one tab per data type, private tabs for student records
   └── Google Drive: uploaded PDFs and student photos
```

- Staff sign in with a password from the tab **รหัสผ่านเจ้าหน้าที่** (staff passwords) and get a session token. The server checks the token on every request, and removing a password ends the sessions opened with it.
- Student passwords are stored as salted, repeated SHA-256 hashes. Five wrong passwords lock the account for 15 minutes. Changing or resetting a password signs out every other device.
- Sessions are tokens. Normally they last up to 6 hours and end when the browser tab is closed. A student who ticks "stay signed in" stays signed in on that device for 30 days.
- Files attached to a request go to a private Drive folder that is not shared with anyone. Only that student and the staff can open them, through the server.
- Text typed by students is never run as a formula in the Sheet or as code in printed and exported reports.
- The public feed has no student names, IDs, supervisors or remarks. The list shared with lecturers needs the key inside the link; staff can cancel all old links with **ปิดลิงก์เดิมและสร้างใหม่** in the share window.
- The questions on the placement request are in `components/student/requestFields.ts`, and the server's copy is `REQUEST_FIELDS` in `code.gs`.
- The server keeps answers in a cache for a short time. After editing the Sheet by hand, reload the Sheet once and choose **WISE → อัปเดตเว็บให้ตรงกับชีต** in its menu to show the change at once.
- Fonts, styles and flags are served with the site, so only the map needs another server.
- Maps use Leaflet with OpenStreetMap tiles and Nominatim search, so no map API key is needed.

## Set up your own copy

You need a Google account, Node.js 18+, and a free [Vercel](https://vercel.com) account (any static host works).

### 1. Backend (Google Sheet + Apps Script)

1. Create a new Google Sheet.
2. Open **Extensions → Apps Script**, delete the sample code, and paste in the contents of [`code.gs`](code.gs). Then add a second script file (**+ → Script**) named `report` and paste in [`report.gs`](report.gs).
3. Create a folder in Google Drive for uploads. In Apps Script open **Project Settings (⚙) → Script Properties → Add script property**, name it `DRIVE_ROOT_ID`, and paste the folder's link or ID as the value. The ID stays out of the code.
4. Choose the function **`setupDrive`** in the toolbar and click **Run**. Google asks for permission: **Review permissions → choose your account → Allow**. If it shows "Google hasn't verified this app", click **Advanced → Go to … (unsafe)**; it is your own script. The execution log should report that the folders are ready.
5. **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
6. Copy the web app URL (ending in `/exec`).
7. In the Sheet, add a tab named **`รหัสผ่านเจ้าหน้าที่`** with the header `รหัสผ่าน` in cell A1. Put one staff password per row below it, at least 8 characters each. A second column named `ชื่อเจ้าหน้าที่` can say whose password it is. Nobody can sign in as staff until this tab has a password.

8. Open the website once, go back to the Sheet, reload it, and choose **WISE → จัดหน้าชีตใหม่ (สรุป กราฟ รายชื่อ)**. This makes the summary pages and the other tabs.

#### The Sheet is in Thai

Tab names, column headers and statuses are Thai in the Sheet, while the website uses English codes. `openTab()` in `code.gs` translates both ways, and the words are in one place (`TABS`, `HEADERS_TH`, `STATUS_TH`, `MAJOR_TH`, `TYPE_TH`). A Sheet with the older English names still works; **จัดหน้าชีตใหม่** converts it.

| Tab | What it is |
|---|---|
| **สรุป** | Totals, four charts and a table. Pick the academic year and the term in the yellow cells |
| **รายชื่อ** | The students for the chosen year and term (formulas, not for editing) |
| **ข้อมูลการฝึก** | The placements. Edit here or on the website |
| **อาจารย์นิเทศ** | Names offered in the supervisor column |
| **คู่มือ** | What every tab is for |

All other tabs are kept by the website and are hidden. **WISE → แสดงแท็บของระบบ** shows them.

To go back to an older version of `code.gs`, first run `sheetToEnglish` from the Apps Script editor, because older versions only know the English names.

When you change `code.gs` later, change `BACKEND_VERSION` too and publish it with **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**, so the URL stays the same. If the new version asks for permission, run **`setupDrive`** once more.

### 2. Frontend

```bash
git clone https://github.com/afitree-ship-it/WISE.git
cd WISE
npm install
```

Copy [`.env.example`](.env.example) to `.env.local` and put your web app URL in it:

```
VITE_SHEET_API_URL=https://script.google.com/macros/s/XXXX/exec
```

`.env.local` is ignored by git, so the URL is not committed. Then run it locally:

```bash
npm run dev
```

### 3. Deploy

Import the repository into Vercel. It detects Vite automatically: build command `npm run build`, output folder `dist`. Under **Settings → Environment Variables**, add `VITE_SHEET_API_URL` with your web app URL, then redeploy.

The URL is still visible to anyone who opens the site's network requests, as with any public web app. Keeping it out of the repository just means it is not published alongside the code.

### 4. First steps in the admin panel

1. Click **เจ้าหน้าที่** (Staff) on the home page and sign in with a password from the staff password tab.
2. Under Settings, set your logo and site title.
3. Add schedules, placement sites and documents.
4. Students register themselves on the home page. Approve them under **บัญชีนักศึกษา** (Student accounts), and handle their requests under **คำร้อง** (Requests).

## Adapting it

- **Majors, categories, statuses:** `types.ts` and `constants.ts`
- **UI text and translations:** `constants.ts` (`TRANSLATIONS`), `components/student/shared.tsx` and the files next to it
- **App icon:** `public/icons` and `public/manifest.webmanifest`
- **Colours:** the maroon and gold theme is set with Tailwind classes; search for `#630330`
- **Evaluation criteria and the checklist:** edited in the admin panel, no code changes needed

## Limitations

- Apps Script has [daily quotas](https://developers.google.com/apps-script/guides/services/quotas). These are fine for a faculty of a few hundred students, but this is not built for thousands of concurrent users.
- The geofence relies on the phone's GPS, which a determined user can spoof.
- Documents uploaded by staff and profile photos are shared as "anyone with the link" so the site can show them. Files attached to requests are not.
- New student features are translated into Thai and English. Arabic and Malay fall back to English.

## Contributing

Issues and pull requests are welcome. Please test changes against your own Sheet, never a production one.

## License

[MIT](LICENSE)

## Credits

The bottom bar (`components/GlassTabBar.tsx`) follows the look and motion of *LiquidBottomTabs* in [AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass) by Kyant (Apache License 2.0). It was rewritten for the web and contains none of the original Kotlin code. The bending of the page behind the glass needs a Chromium browser (Chrome, Edge, Samsung Internet). Safari on iPhone and iPad shows the same bar with blur only.

Flags are from [flag-icons](https://github.com/lipis/flag-icons) (MIT). Fonts are Kanit, Anuphan, Plus Jakarta Sans, Cairo and Amiri (SIL Open Font License).
