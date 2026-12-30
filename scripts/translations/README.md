# Adding a Bible translation

Each translation is self-contained: its source Bible JSON and generated files live
under `public/data/<id>/`, while its metadata, event titles and UI strings live under
`scripts/translations/<id>/`. Structural timeline data (years, refs, spans, event order,
eras) is shared by every translation, so switching translations never changes timeline
layout or event positions.

## 1. Add the source Bible JSON

Place the source file at:

```text
public/data/<id>/<id>.json
```

It must contain exactly 66 books in the canonical order, with `chapters[].chapter`
numbered contiguously from 1 and `chapters[].verses[]` entries shaped as
`{ "verse": number, "text": string }`. All translations must share 66 books and 1,189
chapters. Verse counts may differ where a Bible edition genuinely differs (e.g. 3 John
has 15 verses in Korean vs 14 in VI/EN); the build reports those chapters and rejects
any numbering difference in chapters the timeline splits into verse ranges. Verse
entries with empty `text` are treated as omitted verses and skipped (never rendered or
indexed for search), while their verse numbers are kept for range-alignment checks.
Embedded verse markers like `(30:2)` are stripped during the build.

## 2. Add the translation config

Create `scripts/translations/<id>/translation.json`:

- `id`: exact folder name (lowercase letters, digits, underscores).
- `language`: BCP-47 UI language tag (e.g. `vi`, `en`, `ko`).
- `languageName`, `translationName`, `shortName`: labels shown in the top-bar selector.
- `numberLocale`: locale used for number formatting (e.g. `vi-VN`, `en-US`).
- `sourceFile`: file name of the source JSON inside `public/data/<id>/` (default `<id>.json`).
- `title`, `pageTitle`, `sourceTimeline`: page metadata.
- `default`: set `true` on exactly one translation; it is statically pre-rendered.
- `books`: 66 `[name, shortName]` pairs. `name` must match the source JSON exactly.
  If the source JSON uses names in another language (e.g. English book names for the
  Korean source), use `[sourceName, name, shortName]` triples so displayed names can
  be localized while still matching the source file.
- `pageDescription`: use the translation's real counts (e.g. 31,084 verses for Korean
  after omitted empty entries), matching the generated `meta.stats`. Before adding a
  source, run `npm run data` to see its reported totals and omitted/differing chapters.
- `eras`: 9 objects (`id` fixed: `primordial`, `patriarchs`, `exodus`, `conquest`,
  `united`, `divided`, `exile`, `jesus`, `church`) with `name`, `subtitle`,
  `rangeLabel`, `num`.
- `searchSuggestions`: locale-specific search chips shown in the search dialog.
- `ui`: UI string dictionary. Copy the keys from an existing translation and translate
  the values. Keys and `{placeholder}` names must match across all translations;
  the build fails otherwise.

## 3. Add localized event titles

`scripts/timeline-source.txt` defines the 583 canonical events (year, English reference
title, Scripture reference) and `scripts/timeline-structure.json` defines spans and
extra events. In `scripts/translations/<id>/` copy the `part1.txt`…`part5.txt` and
`extra.txt` files from an existing translation and translate only the text after `|`:

```text
1|Event title
...
x001|Extra event title
```

Keys/order must match the canonical files exactly; the build validates that every event
has a title and that there are no unknown or duplicate keys.

## 4. Build and verify

```bash
npm run data      # generates public/data/<id>/timeline.json, books/ and translations.json
npm run typecheck
npm run build
```

`npm run data` validates source structure parity across all translations, chapter
coverage, UI key/placeholder parity, event titles and structural identity. It writes
`public/data/translations.json`, which the app uses to populate the translation selector
and to scope book loading and full-text search (`/api/search?q=…&t=<id>`).

## Notes

- Timeline geometry depends only on structural fields shared by all translations.
  Never move years/spans/refs into a translation-specific file.
- Fonts in `src/app/layout.tsx` cover Latin and Vietnamese via `next/font`. Other
  scripts fall back through the `--font-korean-serif` / `--font-korean-sans` stacks in
  `src/app/globals.css` (Noto / Nanum / AppleMyungjo / Batang / Malgun Gothic / Apple SD
  Gothic Neo system fonts); extend those stacks when adding another script. No component
  or data changes should be required.
- `public/data/vietnamese_traditional_version/vietnamese_traditional_version.json` and
  other source Bible JSON files are build-time inputs; the client only downloads
  `timeline.json` and lazily loaded `books/<n>.json`.
