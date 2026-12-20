/* ==========================================================================
   Portfolio app: vanilla ES6+, no build step.
   ---------------------------------------------------------------------------
   Flow:  fetch data/portfolio.json
          -> routeEntries()  (classify, validate, attach media, date-sort, score, tags)
          -> render*()        (one function per UI slot)
          -> initTabs(), initTheme(), initLightbox()
          -> validateMediaPaths() (HEAD-checks every local file the data references)
   Every problem found in the data is logged as a console warning, never dropped silently.
   ========================================================================== */
(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     Config + constants
     ------------------------------------------------------------------------ */
  const CONFIG = {
    dataUrl: 'data/portfolio.json',
    placeholderToken: '[PLACEHOLDER]',
    tabs: ['about', 'projects', 'certifications', 'experience'],
    defaultTab: 'about',
  };

  const ENTRY_TYPES = ['project', 'certification', 'experience', 'education'];
  const MEDIA_TYPES = ['image', 'video'];
  const MEDIA_ROLES = ['avatar', 'hero', 'gallery', 'certificate'];

  const CATEGORY_LABELS = { work: 'Work', leadership: 'Leadership', volunteer: 'Volunteer', extracurricular: 'Extracurricular' };
  const CERT_KIND_LABELS = { award: 'Award', certification: 'Certification', course: 'Course' };

  // Keyword classifier used ONLY when an entry has no valid `type`.
  // Order matters: the first rule that matches wins.
  // `field` = a telltale property; `keywords` = regex tested against title/org/issuer/kind/description.
  const CLASSIFIER_RULES = [
    { type: 'certification', field: 'issuer', keywords: /\b(certif\w*|award|medal\w*|honou?r|prize|1st|2nd|3rd|place|winner|scholarship|credential|specializ\w*|course)\b/i },
    { type: 'education', field: 'degree', keywords: /\b(university|college|school|bachelor|master|diploma|degree|b\.?a\.?sc|b\.?sc|ossd)\b/i },
    { type: 'experience', field: 'category', keywords: /\b(intern\w*|co-?op|engineer|developer|assistant|specialist|volunteer|lead|head|manager|analyst|ambassador|coordinator)\b/i },
  ];

  /* ------------------------------------------------------------------------
     Logger: groups warnings so the console stays readable
     ------------------------------------------------------------------------ */
  const issues = [];
  const warn = (scope, message, detail) => {
    issues.push({ scope, message });
    if (detail !== undefined) console.warn(`[portfolio] ${scope}: ${message}`, detail);
    else console.warn(`[portfolio] ${scope}: ${message}`);
  };

  /* ------------------------------------------------------------------------
     Small DOM + string helpers
     ------------------------------------------------------------------------ */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /** Create an element. attrs: plain attributes, plus `text`, `class`, `on{Event}`, `dataset`. */
  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value === undefined || value === null || value === false) continue;
      if (key === 'text') node.textContent = value;
      else if (key === 'class') node.className = value;
      else if (key === 'dataset') Object.assign(node.dataset, value);
      else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
      else node.setAttribute(key, value === true ? '' : value);
    }
    for (const child of [].concat(children)) {
      if (child === null || child === undefined || child === false) continue;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return node;
  }

  /** SVG icon set (stroke icons, inherit currentColor). */
  const ICON_PATHS = {
    linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/>',
    github: '<path d="M9 19c-4 1.3-4-2-6-2.5M15 21v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1-.3-3.4 1.3a11.6 11.6 0 0 0-6 0C6.8 2.8 5.8 3.1 5.8 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4.4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    award: '<circle cx="12" cy="9" r="6"/><path d="m8.5 14-1.5 7 5-3 5 3-1.5-7"/>',
    certification: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M7 8h10M7 11h6"/><circle cx="16" cy="17" r="2.5"/><path d="m15 19-1 3 2-1 2 1-1-3"/>',
    course: '<path d="M2 8l10-5 10 5-10 5z"/><path d="M6 10v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/>',
  };
  const icon = (name) => {
    const span = document.createElement('span');
    span.className = 'icon';
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML = `<svg viewBox="0 0 24 24">${ICON_PATHS[name] || ICON_PATHS.link}</svg>`; // static markup only
    return span.firstElementChild;
  };

  const isPlaceholder = (v) => typeof v === 'string' && v.includes(CONFIG.placeholderToken);
  const hasValue = (v) => typeof v === 'string' && v.trim() !== '' && !isPlaceholder(v);
  const isExternal = (url) => /^(https?:)?\/\//i.test(url);
  const isLocalPath = (url) => typeof url === 'string' && url !== '' && !isExternal(url) && !/^(mailto|tel|data|blob):/i.test(url) && !url.startsWith('#');
  const slugify = (s) => String(s || 'entry').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'entry';
  const initials = (name) => String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

  /* ------------------------------------------------------------------------
     Dates: accepts "YYYY", "YYYY-MM", "YYYY-MM-DD", or "present"
     A parsed date is { year, month (1-12 or null), key (months since 0 AD), present }
     ------------------------------------------------------------------------ */
  const NOW = new Date();
  const NOW_KEY = NOW.getFullYear() * 12 + NOW.getMonth(); // month index, 0-based month
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function parseDate(raw, scope, edge = 'end') {
    if (raw === undefined || raw === null || raw === '') return null;
    const value = String(raw).trim();
    if (/^(present|current|now|ongoing)$/i.test(value)) return { year: null, month: null, key: NOW_KEY, present: true };
    const m = value.match(/^(\d{4})(?:-(\d{1,2}))?(?:-(\d{1,2}))?$/);
    if (!m) {
      warn(scope, `unparseable date "${value}" (use YYYY, YYYY-MM, or "present")`);
      return null;
    }
    const year = Number(m[1]);
    const month = m[2] ? Number(m[2]) : null;
    if (month !== null && (month < 1 || month > 12)) {
      warn(scope, `invalid month in date "${value}"`);
      return null;
    }
    // Year-only dates: a start counts as January, an end as December, so "2027" -> "present" isn't "upcoming".
    const assumedMonth = month || (edge === 'start' ? 1 : 12);
    return { year, month, key: year * 12 + (assumedMonth - 1), present: false };
  }

  function formatDate(d) {
    if (!d) return '';
    if (d.present) return 'Present';
    return d.month ? `${MONTHS[d.month - 1]} ${d.year}` : String(d.year);
  }

  function formatRange(start, end) {
    if (!start && !end) return '';
    if (start && end && !start.present && !end.present && start.key === end.key) return formatDate(start);
    if (start && !end) return formatDate(start);
    if (!start && end) return formatDate(end);
    return `${formatDate(start)} – ${formatDate(end)}`;
  }

  /* ------------------------------------------------------------------------
     routeEntries(): the auto-router
     ------------------------------------------------------------------------ */

  /** Fallback classifier: only used when `type` is missing or unknown. */
  function classifyEntry(entry) {
    const haystack = [entry.title, entry.org, entry.issuer, entry.kind, entry.description].filter(Boolean).join(' ');
    for (const rule of CLASSIFIER_RULES) {
      if (hasValue(entry[rule.field]) || rule.keywords.test(haystack)) return rule.type;
    }
    return 'project'; // default bucket
  }

  /** Normalize + validate one media item; returns null when unusable. */
  function normalizeMedia(item, ownerType, scope) {
    if (!item || typeof item !== 'object') {
      warn(scope, 'media item is not an object', item);
      return null;
    }
    const media = { ...item };
    if (!MEDIA_TYPES.includes(media.type)) {
      // Infer from the extension rather than dropping it.
      const inferred = /\.(mp4|webm|mov|ogg)(\?|$)/i.test(media.src || '') || /youtube\.com|youtu\.be|vimeo\.com/i.test(media.src || '') ? 'video' : 'image';
      warn(scope, `media type "${media.type}" is invalid; inferred "${inferred}" from src`, media.src);
      media.type = inferred;
    }
    if (!hasValue(media.src)) {
      warn(scope, `media item has no usable src${isPlaceholder(media.src) ? ' (still a placeholder)' : ''}`, item);
      return null;
    }
    if (!MEDIA_ROLES.includes(media.role)) {
      const fallbackRole = ownerType === 'certification' ? 'certificate' : 'gallery';
      if (media.role) warn(scope, `unknown media role "${media.role}"; using "${fallbackRole}"`);
      media.role = fallbackRole;
    }
    if (!hasValue(media.alt)) {
      warn(scope, `media "${media.src}" has no alt text (needed for accessibility)`);
      media.alt = '';
    }
    if (media.type === 'video' && /\.mov(\?|$)/i.test(media.src)) {
      warn(scope, `"${media.src}" is .mov, which many browsers can't play; convert to .mp4 (H.264) or .webm`);
    }
    if (media.type === 'video' && isLocalPath(media.src) && !media.poster) {
      warn(scope, `video "${media.src}" has no poster frame; add one so the card isn't blank before playback`);
    }
    return media;
  }

  /** Deterministic priority score: featured + recency + completeness. Higher = shown first. */
  function computeScore(entry) {
    const featured = entry.featured ? 100 : 0;
    const monthsAgo = Math.max(0, NOW_KEY - entry._sortKey);
    const recency = entry._sortKey === -Infinity ? 0 : Math.max(0, 50 - monthsAgo * 1.5); // fades out over ~3 years
    const completeness =
      (entry.media.length ? 10 : 0) +
      (entry.links.some((l) => hasValue(l.url)) ? 10 : 0) +
      (entry.tags.length ? 5 : 0) +
      (hasValue(entry.description) ? 5 : 0);
    return Math.round((featured + recency + completeness) * 10) / 10;
  }

  /** Stable sort helpers */
  const byNewest = (a, b) => b._sortKey - a._sortKey || (b._startKey - a._startKey) || a.title.localeCompare(b.title);
  const byScore = (a, b) => b._score - a._score || byNewest(a, b);

  /**
   * routeEntries(entries, profile)
   * 1. Routes each entry into a bucket by explicit `type` (keyword fallback only if missing/invalid).
   * 2. Attaches media to UI slots by `role` (avatar -> About hero, certificate -> cert grid/modal, etc.).
   * 3. Parses dates and sorts newest-first.
   * 4. Scores every entry for ordering + highlights.
   * 5. Extracts unique project filter tags and timeline categories.
   */
  function routeEntries(entries, profile = {}) {
    const buckets = { project: [], certification: [], experience: [], education: [] };
    const slots = { avatar: null, hero: null };
    const seenIds = new Set();

    if (!Array.isArray(entries)) {
      warn('data', '`entries` must be an array; nothing to render');
      entries = [];
    }

    // Profile-level media (headshot / banner)
    (profile.media || []).forEach((raw, i) => {
      const media = normalizeMedia(raw, 'profile', `profile.media[${i}]`);
      if (!media) return;
      if (media.role === 'avatar' || media.role === 'hero') {
        if (slots[media.role]) warn(`profile.media[${i}]`, `more than one "${media.role}" image; keeping the first`);
        else slots[media.role] = media;
      } else {
        warn(`profile.media[${i}]`, `role "${media.role}" has no slot in the profile; use "avatar" or "hero"`);
      }
    });

    entries.forEach((raw, index) => {
      if (!raw || typeof raw !== 'object') {
        warn(`entries[${index}]`, 'entry is not an object; skipped', raw);
        return;
      }
      const entry = { ...raw };
      let scope = `entries[${index}]${entry.id ? ` (${entry.id})` : ''}`;

      // --- Required: title
      if (!hasValue(entry.title)) {
        warn(scope, 'missing title; shown as "Untitled"');
        entry.title = 'Untitled';
      }

      // --- Unique id
      if (!entry.id) {
        entry.id = slugify(entry.title);
        warn(scope, `missing id; generated "${entry.id}"`);
      }
      if (seenIds.has(entry.id)) {
        const newId = `${entry.id}-${index}`;
        warn(scope, `duplicate id "${entry.id}"; renamed to "${newId}"`);
        entry.id = newId;
      }
      seenIds.add(entry.id);
      scope = `entries[${index}] (${entry.id})`;

      // --- 1. Type routing (explicit first, classifier fallback)
      if (!ENTRY_TYPES.includes(entry.type)) {
        const guessed = classifyEntry(entry);
        warn(scope, entry.type ? `unknown type "${entry.type}"; classified as "${guessed}"` : `no type given; classified as "${guessed}" by keywords`);
        entry.type = guessed;
      }

      // --- Normalize arrays
      entry.tags = Array.isArray(entry.tags) ? entry.tags.filter(hasValue).map((t) => t.trim()) : [];
      entry.links = Array.isArray(entry.links) ? entry.links.filter((l) => l && typeof l === 'object') : [];
      entry.highlights = Array.isArray(entry.highlights) ? entry.highlights : [];
      if (!entry.tags.length && entry.type === 'project') warn(scope, 'project has no tags; it will only appear under "All"');

      // --- 2. Media -> slots
      const rawMedia = Array.isArray(entry.media) ? entry.media : [];
      if (entry.media !== undefined && !Array.isArray(entry.media)) warn(scope, '`media` must be an array');
      entry.media = [];
      rawMedia.forEach((m, mi) => {
        const media = normalizeMedia(m, entry.type, `${scope}.media[${mi}]`);
        if (!media) return;
        if (media.role === 'avatar') {
          if (!slots.avatar) slots.avatar = media;
          else warn(scope, 'extra "avatar" media ignored; the headshot belongs in profile.media');
          return;
        }
        if (media.role === 'certificate' && entry.type !== 'certification') {
          warn(scope, `"certificate" media on a ${entry.type}; shown in its gallery instead`);
          media.role = 'gallery';
        }
        entry.media.push(media);
      });

      // --- 3. Dates
      const startRaw = entry.start ?? entry.date;
      const endRaw = entry.end ?? (entry.date ? entry.date : undefined);
      entry._start = parseDate(startRaw, scope, 'start');
      // A single `date` is parsed once (as an end/issue date) so a bad value is only warned about once.
      entry._end = endRaw === startRaw && entry.start === undefined ? (entry._start && parseDate(endRaw, scope, 'end')) : parseDate(endRaw, scope, 'end');
      if (!entry._start && !entry._end) warn(scope, 'no date; sorted to the bottom');
      const sortDate = entry._end || entry._start;
      entry._sortKey = sortDate ? sortDate.key + (sortDate.present ? 0.5 : 0) : -Infinity;
      entry._startKey = entry._start ? entry._start.key : -Infinity;

      // Status: explicit, or derived from dates
      if (!entry.status) {
        if (entry._start && !entry._start.present && entry._start.key > NOW_KEY) entry.status = 'upcoming';
        else if (entry._end && (entry._end.present || entry._end.key >= NOW_KEY) && (!entry._start || entry._start.key <= NOW_KEY)) entry.status = 'current';
      }

      // Placeholder audit: listed once per entry so nothing is forgotten
      const placeholders = Object.entries(raw)
        .filter(([, v]) => isPlaceholder(v) || (Array.isArray(v) && JSON.stringify(v).includes(CONFIG.placeholderToken)))
        .map(([k]) => k);
      if (placeholders.length) warn(scope, `unresolved [PLACEHOLDER] in: ${placeholders.join(', ')}`);

      // --- 4. Score
      entry._score = computeScore(entry);

      buckets[entry.type].push(entry);
    });

    // Sorting: projects/certs by priority score; timeline + education strictly chronological
    buckets.project.sort(byScore);
    buckets.certification.sort(byScore);
    buckets.experience.sort(byNewest);
    buckets.education.sort(byNewest);

    // --- 5. Filter tags (with counts), most common first
    const tagCounts = new Map();
    buckets.project.forEach((p) => p.tags.forEach((t) => tagCounts.set(t, (tagCounts.get(t) || 0) + 1)));
    const projectTags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([tag, count]) => ({ tag, count }));

    const categories = [...new Set(buckets.experience.map((e) => e.category || 'work'))];

    // Overall highlights for the About tab (education excluded: it has its own block)
    const highlights = [...buckets.project, ...buckets.certification, ...buckets.experience]
      .sort(byScore);

    if (!slots.avatar) warn('profile', 'no avatar image; showing initials instead');

    return { ...buckets, slots, projectTags, categories, highlights };
  }

  /* ------------------------------------------------------------------------
     Media rendering
     ------------------------------------------------------------------------ */

  /** Turn YouTube/Vimeo links into privacy-friendly embed URLs (for offloaded heavy videos). */
  function embedUrl(src) {
    const yt = src.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/i);
    if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
    const vm = src.match(/vimeo\.com\/(\d+)/i);
    if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
    return null;
  }

  /** Build an <img>/<video>/<iframe> with lazy loading and missing-file warnings. */
  function mediaNode(media, ownerScope, onMissing) {
    if (media.type === 'video') {
      const embed = embedUrl(media.src);
      if (embed) {
        return el('iframe', { src: embed, title: media.alt || 'Video', loading: 'lazy', allow: 'fullscreen; picture-in-picture', allowfullscreen: true, style: 'width:100%;height:100%;border:0' });
      }
      const video = el('video', { controls: true, preload: 'metadata', playsinline: true, poster: hasValue(media.poster) ? media.poster : null, 'aria-label': media.alt || 'Project video' });
      video.append(el('source', { src: media.src, type: /\.webm(\?|$)/i.test(media.src) ? 'video/webm' : 'video/mp4' }));
      video.addEventListener('error', () => warn(ownerScope, `video failed to load: ${media.src}`), true);
      return video;
    }
    const img = el('img', { src: media.src, alt: media.alt, loading: 'lazy', decoding: 'async' });
    img.addEventListener('error', () => {
      warn(ownerScope, `image not found: ${media.src}`);
      if (onMissing) onMissing(img);
    });
    return img;
  }

  /** Generated cover for entries without media, so the grid never looks broken. */
  function generatedCover(entry, label) {
    return el('div', { class: 'card-cover', 'aria-hidden': 'true' }, [
      el('span', { class: 'glyph', text: initials(entry.title) }),
      el('span', { class: 'cover-label', text: label }),
    ]);
  }

  /* ------------------------------------------------------------------------
     Shared fragments
     ------------------------------------------------------------------------ */
  let SHOW_PLACEHOLDERS = false;

  /** Text that may be a placeholder: hidden in production, visible (dashed) when previewing. */
  function maybeText(tag, cls, value) {
    if (hasValue(value)) return el(tag, { class: cls, text: value });
    if (SHOW_PLACEHOLDERS && isPlaceholder(value)) return el(tag, { class: `${cls} is-placeholder`, text: value, style: 'opacity:.5;font-style:italic' });
    return null;
  }

  function tagList(tags) {
    if (!tags.length) return null;
    return el('ul', { class: 'tags', role: 'list' }, tags.map((t) => el('li', { class: 'tag', text: t })));
  }

  function linkList(links, scope) {
    const items = links
      .map((l) => {
        if (!hasValue(l.url)) {
          if (SHOW_PLACEHOLDERS) return el('span', { class: 'is-placeholder', style: 'opacity:.5', text: `${l.label || 'Link'} [PLACEHOLDER]` });
          return null;
        }
        const external = isExternal(l.url);
        return el('a', { href: l.url, target: external ? '_blank' : null, rel: external ? 'noopener noreferrer' : null, text: `${l.label || 'Link'} ↗` });
      })
      .filter(Boolean);
    return items.length ? el('div', { class: 'card-links' }, items) : null;
  }

  /* ------------------------------------------------------------------------
     Renderers: one per slot
     ------------------------------------------------------------------------ */
  function renderProfile(profile, slots) {
    $$('[data-bind="name"]').forEach((n) => (n.textContent = profile.name || ''));
    $$('[data-bind="year"]').forEach((n) => (n.textContent = NOW.getFullYear()));
    const bindText = (key, value) => {
      const node = $(`[data-bind="${key}"]`);
      if (!node) return;
      if (hasValue(value)) node.textContent = value;
      else node.remove();
    };
    bindText('location', profile.location);
    bindText('headline', profile.headline);
    bindText('summary', profile.summary);

    // Avatar slot (headshot) with initials fallback
    const avatarSlot = $('[data-slot="avatar"]');
    const fallback = () => el('div', { class: 'avatar-fallback', role: 'img', 'aria-label': profile.name || 'Avatar', text: initials(profile.name) });
    if (slots.avatar) {
      avatarSlot.append(mediaNode({ ...slots.avatar, alt: slots.avatar.alt || profile.name }, 'profile avatar', (img) => img.replaceWith(fallback())));
      const img = $('img', avatarSlot);
      if (img) img.loading = 'eager'; // above the fold
    } else {
      avatarSlot.append(fallback());
    }

    // Optional hero banner
    if (slots.hero && slots.hero.type === 'image') {
      const probe = new Image();
      probe.onload = () => {
        $('.hero').style.backgroundImage = `linear-gradient(90deg, var(--surface) 35%, color-mix(in srgb, var(--surface) 70%, transparent)), url("${encodeURI(slots.hero.src)}")`;
        $('.hero').style.backgroundSize = 'cover';
        $('.hero').style.backgroundPosition = 'center';
      };
      probe.onerror = () => warn('profile hero', `image not found: ${slots.hero.src}`);
      probe.src = slots.hero.src;
    }

    // Quick links
    const linkSlot = $('[data-slot="links"]');
    (profile.links || []).forEach((link, i) => {
      const scope = `profile.links[${i}] (${link.label})`;
      if (!hasValue(link.url)) {
        warn(scope, 'url is still a placeholder; link hidden');
        if (!SHOW_PLACEHOLDERS) return;
      }
      let url = link.url;
      if (link.icon === 'mail' && hasValue(url) && !url.startsWith('mailto:') && url.includes('@')) url = `mailto:${url}`;
      const ready = hasValue(url);
      const external = ready && isExternal(url);
      linkSlot.append(
        el('a', {
          class: `link-chip${i === 0 ? ' primary' : ''}${ready ? '' : ' is-placeholder'}`,
          href: ready ? url : null,
          target: external || link.icon === 'file' ? '_blank' : null,
          rel: external ? 'noopener noreferrer' : null,
          'aria-disabled': ready ? null : 'true',
        }, [icon(link.icon), link.label])
      );
    });
    if (!linkSlot.children.length) linkSlot.remove();

    // Status cards
    const statusSlot = $('[data-slot="status"]');
    (profile.status || []).forEach((s) => {
      if (!hasValue(s.text)) return;
      statusSlot.append(el('div', { class: 'status-card' }, [el('span', { class: 'label', text: s.label || 'Now' }), el('p', { text: s.text })]));
    });
    if (!statusSlot.children.length) statusSlot.remove();
  }

  function renderEducation(list) {
    const slot = $('[data-slot="education"]');
    if (!list.length) {
      slot.append(el('p', { class: 'muted', text: 'No education entries yet.' }));
      return;
    }
    list.forEach((e, i) => {
      const highlights = e.highlights.filter((h) => hasValue(h) || (SHOW_PLACEHOLDERS && isPlaceholder(h)));
      slot.append(
        el('article', { class: `edu-item${i === 0 ? ' is-primary' : ''}`, id: `entry-${e.id}` }, [
          el('h3', { text: e.title }),
          maybeText('p', 'org', e.org),
          el('p', { class: 'dates', text: formatRange(e._start, e._end) + (e.status === 'current' ? ' · In progress' : '') }),
          maybeText('p', 'desc', e.description),
          highlights.length ? el('div', { style: 'margin-top:.6rem' }, tagList(highlights)) : null,
        ])
      );
    });
  }

  function renderSkills(skills) {
    const slot = $('[data-slot="skills"]');
    if (!Array.isArray(skills) || !skills.length) {
      warn('skills', 'no skills defined');
      slot.closest('.card-block').remove();
      return;
    }
    skills.forEach((group, i) => {
      if (!group || !Array.isArray(group.items)) {
        warn(`skills[${i}]`, 'each skill group needs { "domain": "...", "items": [...] }', group);
        return;
      }
      slot.append(el('div', { class: 'skill-group' }, [el('h3', { text: group.domain || 'Other' }), tagList(group.items.filter(hasValue))]));
    });
  }

  function renderHighlights(list, count) {
    const slot = $('[data-slot="highlights"]');
    const top = list.slice(0, count);
    if (!top.length) {
      slot.closest('.card-block').remove();
      return;
    }
    const tabFor = { project: 'projects', certification: 'certifications', experience: 'experience' };
    const kindFor = (e) => (e.type === 'certification' ? CERT_KIND_LABELS[e.kind] || 'Award' : e.type === 'experience' ? (e.status === 'upcoming' ? 'Upcoming role' : 'Experience') : 'Project');
    top.forEach((e) => {
      slot.append(
        el('button', { class: 'highlight', type: 'button', onClick: () => goToEntry(tabFor[e.type], e.id) }, [
          el('span', { class: 'kind', text: kindFor(e) }),
          el('h3', { text: e.title }),
          el('p', { text: [e.org || e.issuer, formatRange(e._start, e._end)].filter(hasValue).join(' · ') }),
        ])
      );
    });
  }

  function renderProjects(projects, tags, highlightCount, maxFilters = 8) {
    const grid = $('[data-slot="projects"]');
    if (!projects.length) {
      grid.append(el('p', { class: 'empty', text: 'Projects coming soon.' }));
      return;
    }

    projects.forEach((p, i) => {
      const scope = `project ${p.id}`;
      const visual = p.media.filter((m) => m.role === 'hero' || m.role === 'gallery');
      // hero media first, then gallery
      visual.sort((a, b) => (a.role === 'hero' ? -1 : 0) - (b.role === 'hero' ? -1 : 0));

      let mediaBlock;
      if (visual.length) {
        const items = visual.map((m) => {
          const node = mediaNode(m, scope, (img) => img.closest('.card-media')?.replaceWith(generatedCover(p, p.tags[0] || 'Project')));
          if (m.type === 'image') return el('button', { class: 'media-open', type: 'button', 'aria-label': `Enlarge image: ${m.alt || p.title}`, onClick: () => openLightbox(m, m.alt || p.title) }, node);
          return node;
        });
        mediaBlock = el('div', { class: 'card-media' }, items.length > 1
          ? [el('div', { class: 'gallery', tabindex: '0', 'aria-label': `${p.title} gallery, ${items.length} items, scroll sideways for more` }, items), el('span', { class: 'gallery-count', 'aria-hidden': 'true', text: `◂ ${items.length} ▸` })]
          : items);
      } else {
        mediaBlock = generatedCover(p, p.tags[0] || 'Project');
      }

      const detailsId = `details-${p.id}`;
      const details = hasValue(p.details) ? el('p', { class: 'details', id: detailsId, hidden: true, text: p.details }) : null;
      const toggle = details
        ? el('button', {
            class: 'details-toggle', type: 'button', 'aria-expanded': 'false', 'aria-controls': detailsId, text: '+ Read more',
            onClick: (ev) => {
              const open = ev.currentTarget.getAttribute('aria-expanded') === 'true';
              ev.currentTarget.setAttribute('aria-expanded', String(!open));
              ev.currentTarget.textContent = open ? '+ Read more' : '− Show less';
              details.hidden = open;
            },
          })
        : null;

      grid.append(
        el('article', {
          class: `card${i < highlightCount ? ' is-highlight' : ''}`,
          id: `entry-${p.id}`,
          dataset: { tags: JSON.stringify(p.tags), score: String(p._score) },
        }, [
          mediaBlock,
          el('div', { class: 'card-body' }, [
            el('div', { class: 'card-meta' }, [
              el('span', { text: formatRange(p._start, p._end) }),
              hasValue(p.award) ? el('span', { class: 'badge', text: `★ ${p.award}` }) : p.featured ? el('span', { class: 'badge outline', text: 'Featured' }) : null,
            ]),
            el('h3', { text: p.title }),
            maybeText('p', 'org', p.org),
            maybeText('p', 'desc', p.description),
            toggle,
            details,
            tagList(p.tags),
            linkList(p.links, scope),
          ]),
        ])
      );
    });

    // Filters
    const filterSlot = $('[data-slot="filters"]');
    const status = $('[data-slot="filter-status"]');
    const makeBtn = (label, value, count) =>
      el('button', { class: 'filter-btn', type: 'button', 'aria-pressed': value === '*' ? 'true' : 'false', dataset: { filter: value } }, [label, el('span', { class: 'count', text: String(count) })]);

    filterSlot.append(makeBtn('All', '*', projects.length));
    // Most-used tags first; the long tail sits behind a "+ N more" toggle to keep the bar scannable.
    tags.forEach(({ tag, count }, i) => {
      const b = makeBtn(tag, tag, count);
      if (i >= maxFilters) {
        b.classList.add('is-extra');
        b.hidden = true;
      }
      filterSlot.append(b);
    });
    const extraCount = Math.max(0, tags.length - maxFilters);
    if (extraCount) {
      filterSlot.append(
        el('button', {
          class: 'filter-more', type: 'button', 'aria-expanded': 'false', text: `+ ${extraCount} more`,
          onClick: (ev) => {
            const open = ev.currentTarget.getAttribute('aria-expanded') === 'true';
            ev.currentTarget.setAttribute('aria-expanded', String(!open));
            ev.currentTarget.textContent = open ? `+ ${extraCount} more` : '− fewer';
            $$('.filter-btn.is-extra', filterSlot).forEach((b) => (b.hidden = open && b.getAttribute('aria-pressed') !== 'true'));
          },
        })
      );
    }

    filterSlot.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.filter-btn');
      if (!btn) return;
      const value = btn.dataset.filter;
      $$('.filter-btn', filterSlot).forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      let shown = 0;
      $$('.card', grid).forEach((card) => {
        const match = value === '*' || JSON.parse(card.dataset.tags).includes(value);
        card.classList.toggle('is-hidden', !match);
        if (match) shown += 1;
      });
      status.textContent = `Showing ${shown} project${shown === 1 ? '' : 's'}${value === '*' ? '' : ` tagged ${value}`}.`;
    });
  }

  function renderCertifications(certs, highlightCount) {
    const grid = $('[data-slot="certifications"]');
    if (!certs.length) {
      grid.append(el('p', { class: 'empty', text: 'Certifications coming soon.' }));
      return;
    }
    certs.forEach((c, i) => {
      const scope = `certification ${c.id}`;
      const certImage = c.media.find((m) => m.role === 'certificate' && m.type === 'image');
      const kind = CERT_KIND_LABELS[c.kind] ? c.kind : 'award';
      if (c.kind && !CERT_KIND_LABELS[c.kind]) warn(scope, `unknown kind "${c.kind}"; use award | certification | course`);

      let lead;
      if (certImage) {
        const fallbackIcon = () => el('div', { class: 'cert-icon', 'aria-hidden': 'true' }, icon(kind));
        lead = el('button', { class: 'cert-thumb', type: 'button', 'aria-label': `View certificate: ${c.title}`, onClick: () => openLightbox(certImage, `${c.title}${hasValue(c.issuer) ? ` · ${c.issuer}` : ''}`) },
          mediaNode(certImage, scope, (img) => img.closest('.cert-thumb').replaceWith(fallbackIcon())));
      } else {
        lead = el('div', { class: 'cert-icon', 'aria-hidden': 'true' }, icon(kind));
      }

      grid.append(
        el('article', { class: `cert${i < highlightCount ? ' is-highlight' : ''}`, id: `entry-${c.id}` }, [
          lead,
          el('div', {}, [
            el('h3', { text: c.title }),
            maybeText('p', 'issuer', c.issuer),
            el('p', { class: 'meta-line' }, [el('span', { class: 'cat-pill', text: CERT_KIND_LABELS[kind] }), el('span', { text: formatDate(c._end || c._start) })]),
            maybeText('p', 'desc', c.description),
            linkList(c.links, scope),
          ]),
        ])
      );
    });
  }

  function renderExperience(list, categories) {
    const slot = $('[data-slot="experience"]');
    if (!list.length) {
      slot.append(el('li', { class: 'empty', text: 'Experience coming soon.' }));
      return;
    }
    list.forEach((e) => {
      const scope = `experience ${e.id}`;
      const images = e.media.filter((m) => m.type === 'image');
      const videos = e.media.filter((m) => m.type === 'video');
      const category = e.category || 'work';
      slot.append(
        el('li', { class: `tl-item${e.status ? ` is-${e.status}` : ''}`, id: `entry-${e.id}`, dataset: { category } }, [
          el('span', { class: 'tl-dot', 'aria-hidden': 'true' }),
          el('article', { class: 'tl-card' }, [
            el('div', { class: 'tl-head' }, [
              el('h3', { text: e.title }),
              el('span', { class: 'tl-dates', text: formatRange(e._start, e._end) }),
            ]),
            el('p', { class: 'tl-org' }, [
              hasValue(e.org) ? el('span', { text: e.org }) : null,
              hasValue(e.location) ? el('span', { class: 'muted', text: `· ${e.location}` }) : null,
              el('span', { class: 'cat-pill', text: CATEGORY_LABELS[category] || category }),
              e.status === 'upcoming' ? el('span', { class: 'badge', text: 'Upcoming' }) : e.status === 'current' ? el('span', { class: 'badge outline', text: 'Current' }) : null,
            ]),
            maybeText('p', 'desc', e.description),
            tagList(e.tags),
            images.length
              ? el('div', { class: 'tl-media' }, images.map((m) => el('button', { type: 'button', 'aria-label': `Enlarge image: ${m.alt || e.title}`, onClick: () => openLightbox(m, m.alt || e.title) }, mediaNode(m, scope, (img) => img.parentElement.remove()))))
              : null,
            ...videos.map((m) => el('div', { class: 'card-media', style: 'margin-top:.8rem;border-radius:10px;overflow:hidden;border:1px solid var(--border)' }, mediaNode(m, scope))),
            linkList(e.links, scope),
          ]),
        ])
      );
    });

    // Category filters (only if there's more than one category)
    const filterSlot = $('[data-slot="timeline-filters"]');
    if (categories.length < 2) {
      filterSlot.remove();
      return;
    }
    const counts = Object.fromEntries(categories.map((c) => [c, list.filter((e) => (e.category || 'work') === c).length]));
    const btn = (label, value, count) => el('button', { class: 'filter-btn', type: 'button', 'aria-pressed': value === '*' ? 'true' : 'false', dataset: { filter: value } }, [label, el('span', { class: 'count', text: String(count) })]);
    filterSlot.append(btn('All', '*', list.length));
    categories.forEach((c) => filterSlot.append(btn(CATEGORY_LABELS[c] || c, c, counts[c])));
    filterSlot.addEventListener('click', (ev) => {
      const b = ev.target.closest('.filter-btn');
      if (!b) return;
      $$('.filter-btn', filterSlot).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      $$('.tl-item', slot).forEach((item) => item.classList.toggle('is-hidden', b.dataset.filter !== '*' && item.dataset.category !== b.dataset.filter));
    });
  }

  /* ------------------------------------------------------------------------
     Tabs: ARIA tablist with roving tabindex, arrow keys, Home/End, hash routing
     ------------------------------------------------------------------------ */
  function moveIndicator() {
    const active = $('.tab[aria-selected="true"]');
    const indicator = $('.tab-indicator');
    if (!active || !indicator) return;
    indicator.style.width = `${active.offsetWidth}px`;
    indicator.style.transform = `translateX(${active.offsetLeft}px)`;
  }

  function activateTab(name, { focus = false, updateHash = true } = {}) {
    if (!CONFIG.tabs.includes(name)) name = CONFIG.defaultTab;
    $$('.tab').forEach((tab) => {
      const selected = tab.dataset.tab === name;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focus) tab.focus();
    });
    $$('.panel').forEach((panel) => (panel.hidden = panel.id !== `panel-${name}`));
    moveIndicator();
    if (updateHash && location.hash !== `#${name}`) history.replaceState(null, '', `#${name}`);
    if (window.scrollY > 0) window.scrollTo(0, 0);
  }

  function initTabs() {
    const tabs = $$('.tab');
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => {
        activateTab(tab.dataset.tab);
        history.pushState(null, '', `#${tab.dataset.tab}`);
      });
      tab.addEventListener('keydown', (ev) => {
        let next = null;
        if (ev.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
        else if (ev.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (ev.key === 'Home') next = tabs[0];
        else if (ev.key === 'End') next = tabs[tabs.length - 1];
        if (next) {
          ev.preventDefault();
          activateTab(next.dataset.tab, { focus: true });
        }
      });
    });

    // The brand link goes to About
    $('.brand')?.addEventListener('click', (ev) => {
      ev.preventDefault();
      activateTab('about');
    });

    window.addEventListener('popstate', () => activateTab(location.hash.slice(1), { updateHash: false }));
    window.addEventListener('resize', moveIndicator);
    document.fonts?.ready.then(moveIndicator);

    activateTab(location.hash.slice(1) || CONFIG.defaultTab, { updateHash: false });
  }

  /** Switch tab, scroll to a card, and flash it (used by About highlights). */
  function goToEntry(tab, id) {
    activateTab(tab);
    history.pushState(null, '', `#${tab}`);
    requestAnimationFrame(() => {
      const target = document.getElementById(`entry-${id}`);
      if (!target) return;
      target.classList.remove('is-hidden');
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target.classList.remove('flash');
      void target.offsetWidth; // restart animation
      target.classList.add('flash');
    });
  }

  /* ------------------------------------------------------------------------
     Lightbox (native <dialog>: focus trap + Esc handled by the browser)
     ------------------------------------------------------------------------ */
  let lastFocus = null;
  function openLightbox(media, caption) {
    const dialog = $('.lightbox');
    if (!dialog || typeof dialog.showModal !== 'function') {
      window.open(media.src, '_blank', 'noopener');
      return;
    }
    lastFocus = document.activeElement;
    const holder = $('.lightbox-media', dialog);
    holder.replaceChildren(mediaNode({ ...media }, 'lightbox'));
    const img = $('img', holder);
    if (img) img.loading = 'eager';
    $('figcaption', dialog).textContent = caption || media.alt || '';
    dialog.showModal();
  }

  function initLightbox() {
    const dialog = $('.lightbox');
    if (!dialog) return;
    $('.lightbox-close', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (ev) => {
      if (ev.target === dialog) dialog.close(); // click on backdrop
    });
    dialog.addEventListener('close', () => {
      $('.lightbox-media', dialog).replaceChildren(); // stops any playing video
      lastFocus?.focus();
    });
  }

  /* ------------------------------------------------------------------------
     Theme toggle (dark default, choice remembered per browser)
     ------------------------------------------------------------------------ */
  function initTheme() {
    const btn = $('.theme-toggle');
    const root = document.documentElement;
    const sync = () => {
      const isDark = root.dataset.theme !== 'light';
      btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
      $('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#0a0c0f' : '#f6f7f4');
    };
    btn.addEventListener('click', () => {
      root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
      try { localStorage.setItem('theme', root.dataset.theme); } catch (e) { /* storage unavailable: fine */ }
      sync();
    });
    sync();
  }

  /* ------------------------------------------------------------------------
     Path validation: HEAD-request every local file referenced in the data
     ------------------------------------------------------------------------ */
  async function validateMediaPaths(data) {
    if (location.protocol === 'file:') return; // fetch can't check files opened directly
    const paths = new Map(); // path -> where it's used
    const add = (p, where) => { if (isLocalPath(p) && !isPlaceholder(p)) paths.set(p, where); };
    (data.profile?.media || []).forEach((m) => { add(m.src, 'profile.media'); add(m.poster, 'profile.media poster'); });
    (data.profile?.links || []).forEach((l) => add(l.url, `profile.links (${l.label})`));
    (data.entries || []).forEach((e) => {
      (e.media || []).forEach((m) => { add(m.src, `${e.id} media`); add(m.poster, `${e.id} poster`); });
      (e.links || []).forEach((l) => add(l.url, `${e.id} link`));
    });
    const missing = [];
    await Promise.all(
      [...paths.entries()].map(async ([p, where]) => {
        try {
          const res = await fetch(p, { method: 'HEAD', cache: 'no-store' });
          if (!res.ok) missing.push({ path: p, usedBy: where, status: res.status });
        } catch (err) {
          missing.push({ path: p, usedBy: where, status: 'network error' });
        }
      })
    );
    if (missing.length) {
      console.warn(`[portfolio] ${missing.length} referenced file(s) not found. Check spelling/case (GitHub Pages is case-sensitive):`);
      console.table(missing);
      missing.forEach((m) => issues.push({ scope: m.usedBy, message: `missing file ${m.path}` }));
    }
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  function showLoadError(err) {
    const main = $('#main');
    const local = location.protocol === 'file:';
    main.replaceChildren(
      el('div', { class: 'load-error', role: 'alert' }, [
        el('h2', { text: 'Couldn’t load portfolio data' }),
        el('p', { class: 'muted', style: 'margin-top:.5rem', text: local
          ? 'Browsers block loading data/portfolio.json when index.html is opened directly from disk. Preview with a local server instead:'
          : `There was a problem reading ${CONFIG.dataUrl}. It may contain a JSON syntax error (check the console).` }),
        local ? el('p', { style: 'margin-top:.75rem' }, [el('code', { text: 'python -m http.server 8000' }), ' then open ', el('code', { text: 'http://localhost:8000' })]) : null,
        el('p', { class: 'muted', style: 'margin-top:.75rem;font-size:.85rem', text: String(err && err.message ? err.message : err) }),
      ])
    );
  }

  async function init() {
    initTheme();
    initLightbox();

    let data;
    try {
      const res = await fetch(CONFIG.dataUrl, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${CONFIG.dataUrl}`);
      const text = await res.text();
      try {
        data = JSON.parse(text);
      } catch (parseErr) {
        throw new Error(`JSON syntax error in ${CONFIG.dataUrl}: ${parseErr.message}`);
      }
    } catch (err) {
      console.error('[portfolio]', err);
      showLoadError(err);
      initTabs();
      return;
    }

    const meta = data.meta || {};
    SHOW_PLACEHOLDERS = meta.showPlaceholders === true;
    if (hasValue(meta.siteTitle)) document.title = meta.siteTitle;
    if (hasValue(meta.description)) $('meta[name="description"]')?.setAttribute('content', meta.description);

    const routed = routeEntries(data.entries, data.profile || {});
    const highlightCount = Number.isInteger(meta.highlightCount) ? meta.highlightCount : 3;

    renderProfile(data.profile || {}, routed.slots);
    renderEducation(routed.education);
    renderSkills(data.skills);
    renderHighlights(routed.highlights, highlightCount);
    renderProjects(routed.project, routed.projectTags, highlightCount, Number.isInteger(meta.maxVisibleFilters) ? meta.maxVisibleFilters : 8);
    renderCertifications(routed.certification, highlightCount);
    renderExperience(routed.experience, routed.categories);
    initTabs();

    if (meta.validateMedia !== false) await validateMediaPaths(data);

    // Summary line so you know at a glance whether the data is clean
    const counts = `${routed.project.length} projects, ${routed.certification.length} certs/awards, ${routed.experience.length} experience, ${routed.education.length} education`;
    if (issues.length) console.info(`[portfolio] Rendered ${counts}. ${issues.length} warning(s) above. Fix them in data/portfolio.json.`);
    else console.info(`[portfolio] Rendered ${counts}. No data issues found ✓`);

    // Expose for debugging in DevTools: window.portfolio.routed, window.portfolio.issues
    window.portfolio = { data, routed, issues, routeEntries };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
