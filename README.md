# LU PlaceMate — placement portal concept

A student project: a placement portal concept for University of Lucknow students, the Central Placement Cell and recruiters, across the Badshah Bagh and Jankipuram campuses.

**Student project. Not an official University of Lucknow website.** It does not use the university logo or crest. Sample jobs, events and companies are labelled as sample data throughout.

## Run it

No backend and no build step. Either:

1. Open `index.html` directly in a browser, or
2. Serve the folder (closer to GitHub Pages):

```bash
python3 -m http.server 4173
# then visit http://127.0.0.1:4173
```

To publish on GitHub Pages, push these files to a repository and enable Pages for the branch/folder that contains `index.html`. Hash routing (`#home`, `#jobs`, `#dashboard`, …) means refresh and the back button work without server rewrites.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | Page shell: header, footer, toast and confirm dialog |
| `styles.css` | All styling, including light/dark themes and the mobile layout |
| `script.js` | Routing, state, and every view (public pages, student, recruiter, placement officer) |
| `data.js` | Sample drives, sample events and programme lists (deadlines are day offsets, so they stay in the future) |
| `users.js` | Seed demo accounts |
| `assets/skyline.svg`, `assets/stitch.svg` | Monochrome line artwork drawn for this project |
| `assets/fonts/` | Rozha One and Mukta fonts, self-hosted (SIL Open Font License, licences included) |

## Demo accounts

Demo only. Do not enter a real password anywhere in this project.

| Role | Name | Email | Password |
| --- | --- | --- | --- |
| Student | Aarav Sharma (LU-CS-001, B.Tech CSE, CGPA 8.4) | aarav.sharma@placemate.demo | Student@123 |
| Student | Ananya Verma (LU-MB-014, MBA, CGPA 7.9) | ananya.verma@placemate.demo | Student@123 |
| Student | Rohan Gupta (LU-MC-023, MCA, CGPA 8.1) | rohan.gupta@placemate.demo | Student@123 |
| Student | Fatima Khan (LU-EC-031, B.Tech ECE, CGPA 8.7) | fatima.khan@placemate.demo | Student@123 |
| Placement Officer | CPC Demo Officer | officer@placemate.demo | Officer@123 |
| Recruiter | Gomti Systems HR (sample company) | hr@gomtisystems.example | Recruiter@123 |

## Design

One direction, committed to: **editorial newspaper**, after Monocle and
The New York Times, with Bang & Olufsen warmth in the neutrals only.

- **Monocle** — black on newsprint cream (`#fdfcf3`), a serif masthead,
  tracked uppercase eyebrows, and one signal accent used sparingly:
  https://stylr.dev/styles/monocle and https://opendesign.cc/en/sites/monocle
- **The New York Times** — near-black ink (`#121212`), 1px hairline rules
  (`#dfdfdf`) doing the structural work, serif headlines with a small sans
  for labels, and breaking-news red reserved for urgency:
  https://brands.nickharty.com/new-york-times
- **Bang & Olufsen** — warm near-black (`#181716`) and cream (`#fcfaee`)
  neutrals, flat surfaces, no shadows: https://tastekit.dev/gallery/apps/bang-olufsen

Applied here: newsprint background `#fdfcf7`, white surface, ink
`#141310`, muted `#5c5952`, hairlines `#e3ded2` with black major rules,
and **one accent only** — editorial red `#b42318` — used for closing-soon
deadlines, the active nav underline, eyebrow markers, errors and hover
states. Primary buttons are black with newsprint text; secondary buttons
are white with a black hairline border. There are no gradients behind
text, no soft shadows, and no other colours.

The home page is a newspaper front page: an edition line (place, date,
drives open), the Hindi tagline, a large serif masthead, a deck, then
**The Open Drives Register** — every open drive as a ruled row with a
black last-date stub (the same for every programme), an uppercase
programme kicker, pay in serif on the right, and red only when a drive
is closing soon. A programme and CGPA check marks which drives you can
apply for. Key figures sit in a ruled strip. Badges are monochrome
outlined uppercase labels, black-filled for positive states
(approved/offer/shortlisted) and red-outlined for rejected/urgent.
Tables use hairline row rules and uppercase headers with no zebra
colour. The dark theme is true editorial dark: background `#111110`,
surface `#1a1a18`, cream-white text `#f5f2e9`, hairlines `#3a382f`,
red lightened to `#f97066` for contrast.

**Fonts:** Rozha One for the masthead and headings, Mukta for body text
and uppercase tracked labels, both including Devanagari and self-hosted
in `assets/fonts/` (SIL Open Font License, licences included), so the
site looks the same offline and on GitHub Pages. The brand carries the
Hindi tagline "लखनऊ विश्वविद्यालय के छात्रों के लिए". Layout is a strict
1180px container with 24px padding and left-aligned text throughout.

No university logo or crest, gradients, glass effects, emoji icons or
stock photography are used. A print stylesheet keeps drives clean on
paper.

Finishing touches: tabular numbers for pay, dates and figures, a short
red rule under the masthead, a diamond marker in the edition line and
empty states, register rows that tint with a left red tick on hover,
black buttons that turn red, animated link underlines, a sliding toast,
fading dialogs and page changes, a red text selection, and a footer
colophon. All motion is subtle and switches off with
`prefers-reduced-motion`.

## What works

- Public pages: editorial front page with the open-drives register and key figures, about, programmes, how applications work, contact, jobs with search/filters/sort and a detail page per drive, and an events table students can register for.
- Students: register, log in, edit profile (CGPA, skills, resume PDF up to 1 MB — only the file name and size are stored), profile completion meter, eligibility checks with reasons, apply once per drive, withdraw, application history, stage tracker and notifications.
- Recruiters: company profile, create/edit/close/delete drives, schedule pre-placement talks, see applicants for their own drives only, and shortlist, interview, offer or reject. Status changes appear in the student's dashboard.
- Placement officer: verify student profiles, search students, approve or reject drives before students see them, manage events, and view reports by faculty and programme (applications, offers, highest package) with simple bar charts and a CSV download. Reports are calculated from the demo data, never hard-coded.
- Light and dark themes, a mobile menu, stacked tables on phones, keyboard focus states, toasts, confirm dialogs before deletes, and inline form validation.

Try the full flow: log in as the recruiter and create a drive → log out, log in as the officer and approve it → log in as a student and apply → back as the recruiter, shortlist the applicant → the student sees the update and a notification → as the officer, download the CSV report.

## Data and limitations — read this

- **Not secure.** This is a front-end demo. Passwords are stored as plain text in the seed data and in `localStorage`. Anyone with access to the browser can read or change everything. Never enter a real password.
- **Data stays in one browser.** Accounts, applications, edits and notifications live in `localStorage` on that browser only. There is no server, no shared database, and no real email. Opening the site in another browser or device starts again from the seed data.
- **Reset demo data** (footer, and in the Demo accounts panel on the login page) restores the seed accounts, sample drives and sample events, and logs you out.
- Sample drives, companies, packages, events and venues are fictional. University facts, reported recruiters and Central Placement Cell contact details come from the university's public website and may change; check with the placement cell.
- A real portal would need a backend with proper authentication, a database, file storage for resumes, and the university's permission to use its name and marks.
