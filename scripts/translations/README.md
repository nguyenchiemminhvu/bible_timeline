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

It must contain exactly 66 books named in the same order as the canonical Bible, with
`chapters[].chapter` numbered contiguously from 1 and `chapters[].verses[]` entries
shaped as `{ "verse": number, "text": string }`. Every source must match the canonical
per-chapter verse counts (1,189 chapters / 31,102 verses in total). Embedded verse
markers like `(30:2)` are stripped during the build; empty verses are rejected.

## 2. Add the translation config

Create `scripts/translations/<id>/translation.json`:

- `id`: exact folder name (lowercase letters, digits, underscores).
- `language`: BCP-47 UI language tag (e.g. `vi`, `en`, `ko`).
- `languageName`, `translationName`, `shortName`: labels shown in the top-bar selector.
- `numberLocale`: locale used for number formatting (e.g. `vi-VN`, `en-US`).
- `sourceFile`: file name of the source JSON inside `public/data/<id>/` (default `<id>.json`).
- `title`, `pageTitle`, `pageDescription`, `sourceTimeline`: page metadata.
- `default`: set `true` on exactly one translation; it is statically pre-rendered.
- `books`: 66 `[name, shortName]` pairs. `name` must match the source JSON exactly.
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
- Fonts in `src/app/layout.tsx` currently cover Latin and Vietnamese; if a future
  translation needs another script (e.g. Korean), add a font/subset there and extend the
  CSS font stacks. No component or data changes should be required.
- `public/data/vietnamese_traditional_version/vietnamese_traditional_version.json` and
  other source Bible JSON files are build-time inputs; the client only downloads
  `timeline.json` and lazily loaded `books/<n>.json`.
