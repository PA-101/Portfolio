# Pranav Anand: Portfolio

A static, zero-build portfolio site (HTML + CSS + vanilla JS). All content lives in `data/portfolio.json`; the page renders itself from that file. It works as-is on GitHub Pages.

```text
portfolio-site/
├── index.html            Page shell: tabs, slots, SEO meta
├── css/styles.css        Theme (dark default + light), layout, responsive rules
├── js/app.js             routeEntries() auto-router + renderers, tabs, lightbox, theme
├── data/portfolio.json   ← the only file you edit for content
├── assets/
│   ├── profile/          headshot.jpg
│   ├── projects/         project photos, UI shots, demo videos + poster frames
│   ├── certificates/     certificate images/scans
│   ├── graphics/         banners and loose graphics
│   └── resume/           resume PDF
├── media_review.md       What media is missing or unmatched, plus placeholders to fill
└── .gitignore            Keeps raw LinkedIn exports and heavy media out of Git
```

**Site URL (once Pages is on):** <https://pa-101.github.io/Portfolio/> (repo `PA-101/Portfolio`, Pages from `main` / root).

**Preview locally:** browsers won't load the JSON if you double-click `index.html`. From this folder, run `python -m http.server 8000` and open <http://localhost:8000>. (The VS Code "Live Server" extension works too.) Open DevTools → Console to see data warnings.

---

## Part 1: Deploy with GitHub Desktop + GitHub Pages

### 1. Put the files in a repository
1. In GitHub Desktop: **File → New repository…**
   - **Name:** `USERNAME.github.io` (your GitHub username) for a site at `https://USERNAME.github.io/`, or any name (e.g. `portfolio`) for `https://USERNAME.github.io/portfolio/`.
   - **Local path:** somewhere *outside* your Downloads folder, e.g. `C:\Users\prana\Documents\GitHub`.
   - Leave "Initialize with README" unchecked (this project already has one).
2. Click **Show in Explorer** and copy everything *inside* `portfolio-site/` into that folder, including the hidden `.gitignore`. `index.html` must sit at the repo root.
3. **Never copy** the `Complete_LinkedInDataExport…` / `Basic_LinkedInDataExport…` folders into the repo.

### 2. Check `.gitignore` before the first commit
`.gitignore` already blocks:
- any folder or zip with `LinkedInDataExport` in its name, `Connections.csv`, `messages.csv`, and **all `*.csv`** (the site never uses CSV);
- raw and heavy media: `*.mov`, `*.mkv`, `*.avi`, `*.psd`, CAD source files, and any `raw/` or `originals/` subfolder under `assets/`.

In GitHub Desktop's **Changes** list you should only see `index.html`, `css/`, `js/`, `data/`, `assets/`, `README.md`, `media_review.md`, and `.gitignore`. If you see a `.csv`, stop and remove it before committing.

> **Uploading through github.com instead of GitHub Desktop?** The web uploader skips hidden files like `.gitignore` and caps each file at 25 MB. All videos here are already under 10 MB, but GitHub Desktop is still the safer route.

### 3. Push and turn on Pages
1. Write a summary (e.g. `Initial portfolio`) → **Commit to main** → **Publish repository**.
2. In the publish dialog, **uncheck "Keep this code private"** unless you have a paid plan (see below).
3. On github.com, open the repo → **Settings → Pages** → **Source: Deploy from a branch** → Branch **main**, folder **/ (root)** → **Save**.
4. After about 1–2 minutes the URL appears at the top of the Pages settings. Later pushes redeploy automatically.

**Visibility rules:**
- **GitHub Free:** Pages only works from a **public** repository.
- **Private repo + Pages:** needs GitHub **Pro, Team, or Enterprise Cloud**. GitHub Education's Student Developer Pack includes Pro, so check whether you qualify.
- Even from a private repo, the **published site is public** unless you're on Enterprise Cloud with access control. Treat everything in `data/` and `assets/` as public.

**After it's live:** put the real URL into the commented `<link rel="canonical">` and `og:image` tags in `index.html`.

---

## Part 2: How to update your portfolio

You only edit `data/portfolio.json` and drop files into `assets/`. HTML, CSS, and JS never need to change.

### 1. Copy-paste templates

Add a new object to the `entries` array (comma between objects). Dates are `"YYYY-MM"`, `"YYYY"`, or `"present"`. `id` must be unique, lowercase, with hyphens.

**Project**
```json
{
  "id": "my-new-project",
  "type": "project",
  "title": "Project Name",
  "org": "Team / hackathon / course (optional)",
  "award": "1st Place (optional, shows a badge)",
  "start": "2027-01",
  "end": "2027-03",
  "description": "One or two sentences: what it is, what you built, the result.",
  "details": "Optional longer write-up shown under 'Read more'.",
  "tags": ["Robotics", "ROS 2", "Python"],
  "featured": false,
  "links": [
    { "label": "Repo", "url": "https://github.com/USERNAME/repo" },
    { "label": "Demo", "url": "https://..." }
  ],
  "media": [
    { "type": "image", "src": "assets/projects/my-new-project-1.webp", "alt": "Robot arm picking up a block", "role": "hero" },
    { "type": "video", "src": "assets/projects/my-new-project-demo.mp4", "poster": "assets/projects/my-new-project-poster.webp", "alt": "30-second demo run", "role": "gallery" }
  ]
}
```

**Certification / award**
```json
{
  "id": "my-new-cert",
  "type": "certification",
  "kind": "certification",
  "title": "Credential Name",
  "issuer": "Issuing Organization",
  "date": "2027-02",
  "description": "What it covers or what it recognizes.",
  "tags": ["Machine Learning"],
  "links": [{ "label": "Verify", "url": "https://..." }],
  "media": [
    { "type": "image", "src": "assets/certificates/my-new-cert.webp", "alt": "Certificate for Credential Name", "role": "certificate" }
  ]
}
```
`kind` is `"award"`, `"certification"`, or `"course"`. It picks the icon and label.

**Experience** (`category`: `"work"`, `"leadership"`, `"volunteer"`, or `"extracurricular"`)
```json
{
  "id": "company-role-2027",
  "type": "experience",
  "category": "work",
  "title": "Job Title",
  "org": "Company",
  "location": "City, Province (optional)",
  "start": "2027-01",
  "end": "2027-04",
  "description": "What you did and what changed because of it.",
  "tags": ["C#", ".NET", "Azure"],
  "links": [],
  "media": []
}
```

**Education**
```json
{
  "id": "school-program",
  "type": "education",
  "title": "Degree / Program",
  "org": "Institution",
  "start": "2026-09",
  "end": "2031-04",
  "description": "Short note.",
  "highlights": ["Course or achievement", "Another one"],
  "tags": [],
  "links": [],
  "media": []
}
```

**Skills:** add to an existing group's `items`, or append a new group:
```json
{ "domain": "Robotics", "items": ["ROS 2", "Gazebo", "SLAM"] }
```

### 2. How the auto-router works (`routeEntries()` in `js/app.js`)

| Step | Behaviour |
|---|---|
| **Classify** | Uses `type` (`project`, `certification`, `experience`, `education`). If `type` is missing or misspelled, a keyword classifier reads title, org, issuer, and description (e.g. "award/medal/course" → certification, "university/diploma" → education, "intern/co-op/developer/volunteer" → experience, otherwise project) and **logs a warning** saying what it chose. |
| **Media → slots** | `role: "avatar"` → About Me headshot (first one wins). `"hero"` → card cover (or the About banner when it's in `profile.media`). `"gallery"` → swipeable card gallery / timeline thumbnails. `"certificate"` → cert thumbnail with click-to-enlarge lightbox. A missing or invalid role defaults to `certificate` on certifications and `gallery` everywhere else. |
| **Dates** | `YYYY`, `YYYY-MM`, `YYYY-MM-DD`, or `present`. Entries sort newest-first by end date. No date → sorted last, with a warning. A future start date → "Upcoming" badge; an end date in the future or `present` → "Current". |
| **Priority score** | `featured` = +100, recency = up to +50 (fades over ~3 years), completeness = media +10, real link +10, tags +5, description +5. Projects and certs are ordered by score; the top `meta.highlightCount` in each grid get an accent border, and the top ones overall appear in About → Highlights. The timeline stays strictly chronological. |
| **Tags** | Project filter buttons are built from every unique tag, most-used first. Only `meta.maxVisibleFilters` show before the "+ N more" toggle. Missing tags → warning. |
| **Problems** | Duplicate ids are renamed, missing ids/titles are generated, bad dates, unknown roles, missing alt text, `.mov` videos, videos without posters, leftover `[PLACEHOLDER]` values, and **every local file that 404s** (checked with HEAD requests) all appear as `[portfolio]` console warnings. Nothing is silently dropped. |

`[PLACEHOLDER]` values are hidden on the live page. Set `"showPlaceholders": true` in `meta` to see them while editing.

### 3. Assets

| What | Folder | Path in JSON | Format / size |
|---|---|---|---|
| Headshot | `assets/profile/` | `assets/profile/headshot.jpg` | Square JPG/WebP, 400–800 px, < 300 KB |
| Project images | `assets/projects/` | `assets/projects/<id>-1.webp` | WebP/JPG, ≤ 1600 px wide, < 400 KB each |
| Demo videos | `assets/projects/` | `assets/projects/<id>-demo.mp4` | MP4 (H.264) or WebM, ≤ 1080p, **< 25 MB**, plus a poster `.webp` |
| Certificates | `assets/certificates/` | `assets/certificates/<id>.webp` | WebP/JPG, ≤ 1600 px, < 500 KB |
| Banners / graphics | `assets/graphics/` | `assets/graphics/<name>.webp` | ≤ 2000 px wide, < 500 KB |
| Resume | `assets/resume/` | `assets/resume/Pranav-Anand-Resume.pdf` | PDF, < 2 MB |

Rules:
- Paths are **relative with no leading slash**, and **case-sensitive** on GitHub Pages (`Headshot.JPG` ≠ `headshot.jpg`). Use lowercase-with-hyphens names.
- Published Pages sites have a hard 1 GB limit and a soft bandwidth limit of 100 GB/month. Aim to keep the repo **under ~200 MB** so you never get close.
- Anything over 25 MB, and long videos in general, should go on YouTube (unlisted is fine) or Vimeo. Paste the URL as the `src` of a `"type": "video"` item. The site embeds it automatically using youtube-nocookie.
- Never commit `.mov` files: convert them to MP4. Keep raw originals in an `assets/**/raw/` folder, which `.gitignore` skips.

### 4. Update and push (3 steps in GitHub Desktop)
1. **Validate the JSON.** Paste `data/portfolio.json` into <https://jsonlint.com> (or open it in VS Code, which underlines errors). The most common mistake is a missing or extra comma between entries.
2. **Preview and check paths.** Run `python -m http.server 8000`, open <http://localhost:8000>, open DevTools → Console, and confirm the last line reads `No data issues found ✓` (or only the placeholder warnings you expect). Click through each tab.
3. **Commit and push.** In GitHub Desktop, check that only your intended files are in **Changes**, write a summary like `Add CGI co-op experience`, then **Commit to main → Push origin**. The live site updates in about a minute; hard-refresh with Ctrl+F5 if you still see the old version.

### 5. Quick-update prompt
Paste this to an AI assistant along with the raw LinkedIn text and your filenames:

> Convert the LinkedIn entry below into one JSON object for the `entries` array of my portfolio, using exactly these fields: `id` (lowercase-hyphenated), `type` (project | certification | experience | education), `title`, `org` or `issuer`, `start`/`end` or `date` as "YYYY-MM", `description` (1–2 concise sentences), `tags`, `featured: false`, `links`, and `media` items shaped `{ "type": "image"|"video", "src": "assets/<folder>/<filename>", "poster", "alt", "role": "hero"|"gallery"|"certificate" }`. Use only facts and filenames I give you, put `"[PLACEHOLDER]"` where something is missing, and return only the JSON object.
