# Media review

Generated from both LinkedIn exports (`Complete_LinkedInDataExport_12-19-2026` and `Basic_LinkedInDataExport_12-18-2026.Pt1`).
The two exports have identical profile data; the Basic one is a subset of the Complete one.

## Summary

**Neither export contains any image, video, or certificate files.** LinkedIn lists media only as signed CDN links in `Rich_Media.csv`, and those links:

- could not be downloaded here (the host is blocked from this workspace), and
- carry access tokens that expire in early January 2027, so they aren't safe or durable to put in the site.

So every `media` array in `data/portfolio.json` is empty except the headshot slot, and the site shows clean generated covers and icons until you add real files. **Nothing was mapped by guesswork.**

## Files the site already expects

| Slot | Expected path | Source in export | Status |
|---|---|---|---|
| About Me avatar | `assets/profile/headshot.jpg` | Profile photo uploaded Dec 18, 2026 | **Missing**: save your LinkedIn profile photo here (square, ≥400×400, under 300 KB). Initials show until then. |
| About Me hero banner (optional) | `assets/graphics/profile-banner.jpg` | Profile background photos uploaded Dec 18, 2026 (×2) | **Not wired**: add the file, then add `{ "type": "image", "src": "assets/graphics/profile-banner.jpg", "alt": "...", "role": "hero" }` to `profile.media`. |
| Resume button | `assets/resume/<name>.pdf` | not in export | **Missing**: drop in your PDF and set the Resume link `url`. |

## Unmatched uploads (need you to identify)

These uploads are attached somewhere on your LinkedIn profile (Featured, Projects, or Honors sections), but the export doesn't say which item they belong to. Download each one from your profile, put it in the folder shown, and add it to the right entry's `media` array.

| Upload date (GMT) | Kind | Count | Entries dated nearby (**unconfirmed**, only a hint) | Suggested folder |
|---|---|---|---|---|
| Dec 5, 2026 | Feed photo (CGI co-op announcement post) | 1 | `cgi-coop-2027` | `assets/graphics/` |
| Sep 1, 2026 | Profile photos | 4 | `dcla-2026` (Sep 2026) | `assets/certificates/` or `assets/projects/` |
| Jul 22, 2026 | Profile photo | 1 | none | review |
| Jun 21, 2026 | Profile photo | 1 | `cld-plotter` (May–Jun 2026) | `assets/projects/` |
| May 7, 2026 | Profile photos | 6 | `cld-plotter` (May–Jun 2026) | `assets/projects/` |
| May 1, 2026 / Apr 30, 2026 | Document covers (PDF/slide uploads) | 10 | none | `assets/certificates/` if they're certificates |
| May 1, 2026 / Apr 27, 2026 | Profile photos | 4 | none | review |
| Jul 11–26, 2025 | Profile photos | 7 | `stem-viewpoint-1st`, `uoft-organic-chem`, `basl-marketing` (Jul–Aug 2025) | review |
| Jul 6, 2025 | Feed photos (BetterMind Labs promo post) | 3 | `bettermind-labs` | `assets/graphics/` |
| Mar 14, 2025 | Profile photos | 2 | `kinetipillar` (Jan–Feb 2025) | `assets/projects/` |

## Placeholders left in `data/portfolio.json`

The site hides these on the live page (`meta.showPlaceholders: false`) and lists each one as a console warning.

- **Links:** LinkedIn URL, GitHub URL, email, resume PDF path (none are in the export).
- **Descriptions:** Powered By ARC, BetterMind Labs, Hamilton Fringe Festival, Greenpeace (blank on LinkedIn).
- **Issuers:** DCLA, National STEM Scholarly Viewpoint Challenge, AI & ML Specializations (not named in the export).
- **Verification links:** all five certifications and awards.
- **UWaterloo coursework/highlights.**

## Deliberately excluded from the site

Birth date, phone number, email address, postal code, street-level location, logins, security challenges, search queries, job applications and saved answers, invitations, ads/targeting data, inference files, reactions/votes/comments, learning-coach messages, and identity-verification data. None of it was copied into the site.

Skills left off the curated skill groups (still on LinkedIn; add any back in `skills`): Engineering, Ethics, Presentation Skills, Writing, Information Technology Infrastructure, Collaborative Problem Solving, Analytical Skills, File Management, Timeline Management, Project Coordination, Phone Etiquette, Critical Thinking, Color Management, Aesthetics, Attention to Detail, Accuracy, Time Management, Administration, Teamwork, Marketing, Entrepreneurship, Simplifying the Complex, Creativity and Innovation, Tracking Budget Expenses, Mathematics Education, Physics, Chemistry, Organization Skills, Mathematics, Teaching, Education, Communication, Leadership, Problem Solving.
