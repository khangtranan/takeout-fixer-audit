# Public audit: Takeout Photo Fixer

An open, reproducible test audit of [Takeout Photo Fixer](https://takeout-fixer.pages.dev/), a browser app that puts the real dates and locations back into a Google Photos Takeout export.

The audit checks three things: whether the app writes the right metadata, whether it damages anything else, and whether your photos ever leave the browser. Everything here can be re-run. The test data is synthetic: there are no personal photos, file names or locations in this repository.

> **Disclosure:** the people who built the app also ran this audit. Treat it as a transparent self-audit, not an independent certification. The method is fully open so anyone can repeat it and get the same answer.

## At a glance

| Layer | What was checked | Result |
|---|---|---|
| **A. Browser, black-box** (this repo) | The live site driven by Playwright in Google Chrome, on a 2-part synthetic Takeout with 63 photos/videos covering every known hard case | **58/58 cases, 280/280 assertions** ([evidence/AUDIT-RUN.md](evidence/AUDIT-RUN.md)) |
| **A′. Negative controls** | The same audit run on 3 deliberately broken copies of the app | **3/3 caught** (see below) |
| **B. Product test suite** (in the product repo, summary here) | Unit tests, an end-to-end run over 7 modes, and mutation testing | Unit 15/15 · e2e **66/66 cases, 468/468 assertions** · mutation **22/22 mutants killed** (+2 equivalent) |
| **C. One real, complete Takeout** (aggregate numbers only) | 15 ZIP parts, 30.6 GB, 9,317 photos/videos, processed by the same pipeline | 100% matched to their JSON; **800/800** sampled files verified; output ZIP valid |

## A. How the browser audit works

`scripts/run-audit.mjs` opens the app in Google Chrome and does exactly what a user would:
1. Picks the two ZIP parts and the time zone (America/New_York).
2. Clicks **Analyze**, then **Fix & save ZIP**.
3. Downloads the result.

It then checks the downloaded ZIP with tools that share **no code with the app**:

| Question | Oracle |
|---|---|
| Is the date taken correct, in local time with the right UTC offset (daylight saving included)? | The operating system's `date` command, given the Unix timestamp from the JSON and `TZ=America/New_York`. A few cases are also hard-coded as a check on the oracle itself. |
| Are DateTimeOriginal / OffsetTimeOriginal / GPS / QuickTime dates written? | [exiftool](https://exiftool.org/) |
| Was anything else in the file changed (camera make, orientation, thumbnail, exposure…)? | exiftool: every tag present before must have the same value after, except the ones the app is meant to set |
| Are files that already had a date left byte-for-byte identical? | Byte comparison |
| Is the file date (what Finder/Explorer sort by) right after unzipping? | Info-ZIP `unzip` |
| Is the output ZIP valid, and is every input photo/video in it? | `unzip -t`, file listing |
| Do the photos stay on the computer? | Playwright records every network request: none may go to another host during Analyze/Fix, and none may carry more than 2 KB |

The site sends anonymous usage counts to `/api/e`. The script answers those requests locally, so audit runs are not counted.

### Cases covered

Every case is listed with its expected result in [fixtures/expected.json](fixtures/expected.json). They include:
- **JSON naming:** both JSON naming schemes (`IMG.jpg.json` and `IMG.jpg.supplemental-metadata.json`), names truncated at 46/51 characters, the `(1)` duplicate counter in its swapped position (`IMG(1).jpg` ↔ `IMG.jpg(1).json`), `-edited` copies (English and German), JSON without an extension, upper-case extensions, Unicode names stored decomposed (macOS), and names where Google replaced `'` with `_`.
- **Pairing:** Live Photo pairs (HEIC + MOV), Pixel motion photos, and a photo in part 1 whose JSON sits in part 2.
- **Dates and places:** both daylight-saving edges including the repeated hour, a 1962 photo with a negative timestamp, and GPS south/west/below sea level, plus "no GPS" (0,0).
- **Files that already have data:** camera JPEGs that already have a date and/or GPS, and HEIC files with their own date.
- **Formats:** PNG, GIF, WebP, MP4/MOV, files whose content does not match their extension, a truncated JPEG, and an EXIF block with an all-zero entry.
- **Refusing to guess:** two cases where the app must refuse to guess (ambiguous JSON), and one where it must not borrow another photo's JSON.

### Negative controls: does the audit catch real bugs?

A test that always passes proves nothing. The same script was run against three broken builds of the app:

| Deliberate bug | Audit result |
|---|---|
| UTC offset sign flipped (`-04:00` written as `+04:00`) | FAIL: 36 cases, all on OffsetTimeOriginal |
| GPS longitude east/west flipped | FAIL: 10 cases, all on GPS longitude |
| App secretly POSTs the first ZIP to another server | FAIL on "no request to another host" and "no request carries more than 2 KB" (334 KB body seen) |

### Evidence from the latest run

- [evidence/AUDIT-RUN.md](evidence/AUDIT-RUN.md): every case with its before → after values, plus whole-run checks.
- [evidence/results.json](evidence/results.json): the same data, machine-readable.
- [evidence/01-analyze.png](evidence/01-analyze.png) and [evidence/02-result.png](evidence/02-result.png): the app after Analyze and after Fix.
- [evidence/03-before-after.png](evidence/03-before-after.png): before/after values for 9 typical files.
- [evidence/audit-run.mp4](evidence/audit-run.mp4): an 18-second walk-through of the run.

![before and after](evidence/03-before-after.png)

## B. Product test suite (summary)

The app's own repository has three test layers:
- **Unit tests (15):** JSON-name parsing, matching, time zones, ZIP round trip, CRC tamper detection, HEIC reading.
- **End-to-end tests:** 7 runs over the same fixture, checked with exiftool, OS `date`, Python `zipfile`, Info-ZIP and ffmpeg. The runs are:
  - fill mode
  - overwrite mode
  - an unzipped folder as input
  - the free-tier limit
  - re-running on its own output (must change nothing)
  - forced ZIP64 output
  - a second time zone

  Result: 66/66 cases and 468/468 assertions.
- **Mutation testing:** 22 deliberate bugs are injected one at a time, for example:
  - drop the `.supplemental-metadata` handling;
  - pick a JSON by `(n)` when titles disagree;
  - write the offset with the wrong sign.

  Each one must make at least one test fail; 22/22 did. Two further mutants change nothing observable (equivalent) and are listed as such.

## C. One real export (aggregate only)

The pipeline was run on one complete personal Takeout export from December 2026: 15 parts, 30.6 GB, 9,317 photos/videos, with Google's Vietnamese-language folder names. **No file names, images, dates or locations from it are published here**; only the counts below are.

| Result | Files |
|---|---|
| Matched to their JSON | 9,317 / 9,317 (exact name 9,041 · `(n)` counter 179 · Live Photo video using the still's JSON 97) |
| Already had the right date inside, kept byte-for-byte | 6,774 (73%) |
| Date/GPS written from the JSON | 2,500 (27%) |
| Only the file date could be set | 43 (33 WebP, 6 GIF, 3 HEIC without a date, 1 video over 512 MB) |

A stratified sample of 800 files passed every check: exiftool values, the OS `date` oracle, unchanged tags, and ffmpeg decoding compared with the original. The 30.6 GB output ZIP (ZIP64) passed `unzip -t` and Python `zipfile.testzip()`. The run took about 3.3 minutes in Node, with a peak of 1.6 GB of memory.

**Why the 73% matters.** Most phone photos already carry their date inside the file. The damage from a Takeout export is concentrated in screenshots, messaging-app images, downloads and scans, where the date exists only in Google's JSON. The app leaves the first group alone and repairs the second.

## Findings

### Found by testing on the real export, now fixed

Each fix also got a regression test and a mutant.

1. **Google scatters photos and their JSON across ZIP parts.** In part 1 alone only 56 of 639 photos had their JSON in the same part. The app now warns loudly when parts are missing instead of quietly reporting "no JSON".
2. **Google writes `'` as `_` in file names but keeps `'` in the JSON title.** Together with the `(n)` fallback this could have given a photo another photo's date. The app now compares titles in file-name form, and refuses to guess if none match.
3. **"Keep the .json files" dropped the JSON of ambiguous photos.** Fixed: every JSON is kept.
4. **107 files had content that did not match their extension:** 98 `.png` and 9 `.HEIC` files were really JPEG. The app now recognises the format from the file's bytes.
5. **A photo editor had written an EXIF block with an all-zero entry,** which stopped the parser. Such entries are now skipped, as exiftool does.
6. **HEIC files (48% of one sample) were reported as "file date only" even though they already had their date.** The app now reads the date inside HEIC and reports them as already correct.

### Open, known and documented

| # | Finding | Impact | Status |
|---|---|---|---|
| O1 | In the default "fill" mode, if a camera photo's own date disagrees with Google's by more than a day, the photo's metadata is kept but the **file date is set from Google's date** (see DSC_0016 in the before/after picture). | Photo apps sort by the date inside the file; Finder/Explorer sort by Google's. The report flags it as "DATE CONFLICT". | Not covered by a test before this audit; decision pending |
| O2 | One time zone per run. | Trips in other time zones get that zone's offset wrong (UTC instant still correct for GPS time). | Documented |
| O3 | HEIC, WebP and GIF cannot be written in the browser yet: they keep their own date, or get the file date only. | 43 of 9,317 files in the real export. | Documented in the report per file |
| O4 | Videos over 512 MB get the file date only. | 1 of 9,317 files in the real export. | Documented |
| O5 | Only Chrome was used for the browser audit. Firefox and Safari keep the output in memory (limit around 2 GB) and have not been audited. | | Not audited |
| O6 | The 30.6 GB real export was run through the same pipeline in Node, not inside a browser tab. | Browser speed and memory at that size are not measured. | Not audited |

## Reproduce it

Requirements: Node 20+, Google Chrome (or set `CHROME_PATH` to a Chromium binary), `perl` (exiftool is bundled via npm), `unzip`, and `ffmpeg` (only for `--video`). Tested on macOS; on Linux the same commands should work, but this has not been checked.

```bash
npm install
npm run audit                # audits https://takeout-fixer.pages.dev/app, writes evidence/
npm run audit:video          # also writes evidence/audit-run.mp4
node scripts/run-audit.mjs --url http://127.0.0.1:8787/app.html --out /tmp/ev   # any other build
```

The script exits non-zero if any check fails.

## What is in this repository

```
fixtures/   takeout-fixture-001.zip, takeout-fixture-002.zip (synthetic), expected.json
scripts/    run-audit.mjs: Playwright driver + independent checks
evidence/   output of the latest run (screenshots, video, AUDIT-RUN.md, results.json)
```

The fixture images were generated with ffmpeg and exiftool (test patterns, not photos). All names, dates and coordinates in the JSON sidecars are invented; GPS points are city centres (Hanoi, Hue, Paris, Santiago…).

## License

[MIT](LICENSE) for the scripts, fixtures and evidence in this repository. The Takeout Photo Fixer app itself is not part of this repository.
