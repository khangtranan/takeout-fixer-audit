# Audit run — Takeout Photo Fixer

Run 2026-12-11T14:34:41.667Z · https://takeout-fixer.pages.dev/app · Chrome 158.0.8127.108 · Node v26.14.0 · darwin · exiftool 13.61
Fixture: takeout-fixture-001.zip + takeout-fixture-002.zip (synthetic), time zone America/New_York, fill mode.

**Cases: 58/58 pass · Assertions: 280/280 pass**

App said after Analyze: “63 photos &amp; videos 54 matched to JSON 6 without JSON 3 ambiguous 1 JSON without photo”. After Fix: “45 date/location written 7 already correct, kept as-is 5 file date set only 3 no JSON, left unchanged 3 ambiguous, left unchanged 1 JSON without photo”.

## Whole run

| Check | Result | Detail |
|---|---|---|
| unzip -t: output ZIP is valid | PASS |  |
| every input photo/video is in the output | PASS | 63/63 |
| report CSV has one row per input photo/video | PASS | 63/63 |
| privacy: no request after loading files carries more than 2 KB | PASS |  |
| privacy: no request to another host while analysing/fixing | PASS |  |
| no console errors in the page | PASS |  |

Network: 4 requests in total; usage-count beacons blocked by the script: 3.

## Per case (before → after, read with exiftool)

| Case | File | Status | Date before | Date after | GPS after | File date after | Checks |
|---|---|---|---|---|---|---|---|
| K1-old-style | IMG_0001.jpg | fixed | — | 2019:07:03 12:00:00 -04:00 | 21.0285, 105.8048 | 2019-07-03 16:00 UTC | 7/7 |
| K2-supplemental | IMG_0002.jpg | fixed | — | 2019:01:09 07:00:00 -05:00 | — | 2019-01-09 12:00 UTC | 6/6 |
| K3-supp-cut-46 | PXL_20190518_123456789.jpg | fixed | — | 2019:03:10 03:30:00 -04:00 | — | 2019-03-10 07:30 UTC | 5/5 |
| K3-supp-cut-short | Screenshot_20190601-101112_Messages.jpg | fixed | — | 2019:11:03 01:30:00 -04:00 | — | 2019-11-03 05:30 UTC | 4/4 |
| K3-supp-cut-title-differs | PXL_20190520_111111111.jpg | fixed | — | 2019:05:20 07:00:00 -04:00 | — | 2019-05-20 11:00 UTC | 4/4 |
| TZ-dst-repeated-hour | IMG_0005.jpg | fixed | — | 2019:11:03 01:30:00 -05:00 | — | 2019-11-03 06:30 UTC | 4/4 |
| K3-long-name-old | Screenshot_20190601-101112_Some Very Long App Name Here.jpg | fixed | — | 2019:06:08 09:20:00 -04:00 | 48.8566, 2.3522 | 2019-06-08 13:20 UTC | 7/7 |
| K5-same-46-prefix-A | Screenshot_20190702-090807_Another Long Application Alpha.jpg | fixed | — | 2019:06:19 23:06:40 -04:00 | — | 2019-06-20 03:06 UTC | 4/4 |
| K5-same-46-prefix-B | Screenshot_20190702-090807_Another Long Application Beta.jpg | fixed | — | 2019:06:25 18:00:00 -04:00 | — | 2019-06-25 22:00 UTC | 4/4 |
| K4-dup-old-0 | IMG_0008.jpg | fixed | — | 2019:02:12 14:33:20 -05:00 | — | 2019-02-12 19:33 UTC | 4/4 |
| K4-dup-old-1 | IMG_0008(1).jpg | fixed | — | 2019:02:24 04:20:00 -05:00 | — | 2019-02-24 09:20 UTC | 4/4 |
| K4-dup-new-1 | IMG_0009(1).jpg | fixed | — | 2019:03:19 08:53:20 -04:00 | — | 2019-03-19 12:53 UTC | 4/4 |
| K4-dup-no-borrow | IMG_0044(1).jpg | no_json | — | —  | — | 2024-05-01 00:00 UTC | 3/3 |
| K6-edited | IMG_0010-edited.jpg | fixed | — | 2019:04:11 12:26:40 -04:00 | 21.0285, 105.8048 | 2019-04-11 16:26 UTC | 9/9 |
| K6-edited-german | IMG_0011-bearbeitet.jpg | fixed | — | 2019:04:23 02:13:20 -04:00 | — | 2019-04-23 06:13 UTC | 4/4 |
| K7-live-photo-heic | IMG_0012.HEIC | file_date_only | — | —  | — | 2019-05-04 20:00 UTC | 4/4 |
| HEIC-has-date | IMG_8001.HEIC | already_ok | 2024:03:15 09:30:00 | 2024:03:15 09:30:00 +07:00 | 10.7769, 106.7009 | 2024-03-15 02:30 UTC | 5/5 |
| HEIC-date-no-gps | IMG_8002.HEIC | already_ok | 2024:03:16 10:00:00 | 2024:03:16 10:00:00  | — | 2024-03-16 03:00 UTC | 4/4 |
| NOJSON-camera-has-date | DSC_9001.jpg | already_ok | 2017:09:10 11:12:13 | 2017:09:10 11:12:13  | — | 2017-09-10 15:12 UTC | 5/5 |
| NOJSON-heic-offset | IMG_9002.HEIC | already_ok | 2024:03:15 09:30:00 | 2024:03:15 09:30:00 +07:00 | 10.7769, 106.7009 | 2024-03-15 02:30 UTC | 5/5 |
| K7-live-photo-mov | IMG_0012.MOV | fixed | 0000:00:00 00:00:00 | 2019:05:04 20:00:00  | — | 2019-05-04 20:00 UTC | 4/4 |
| K8-pixel-motion-still | PXL_20190712_101010101.MP.jpg | fixed | — | 2019:07:12 05:50:00 -04:00 | — | 2019-07-12 09:50 UTC | 4/4 |
| K8-pixel-motion-video | PXL_20190712_101010101.MP | fixed | 0000:00:00 00:00:00 | 2019:07:12 09:50:00  | — | 2019-07-12 09:50 UTC | 3/3 |
| VID-own-json | VID_0014.mp4 | fixed | 0000:00:00 00:00:00 | 2019:05:16 09:46:40  | — | 2019-05-16 09:46 UTC | 4/4 |
| K14-video-already-dated | VID_0015.mp4 | already_ok | 2016:02:03 04:05:06 | 2016:02:03 04:05:06  | — | 2019-05-27 23:33 UTC | 4/4 |
| K14-camera-jpeg | DSC_0016.jpg | already_ok | 2018:05:06 07:08:09 | 2018:05:06 07:08:09  | 48.8584, 2.2945 | 2019-06-02 18:26 UTC | 4/4 |
| K14-dslr-no-gps | DSC_0017.jpg | fixed | 2017:09:10 11:12:13 | 2017:09:10 11:12:13  | 48.8566, 2.3522 | 2017-09-10 11:12 UTC | 9/9 |
| EXIF-merge-II | IMG_0018.jpg | fixed | — | 2019:01:01 22:33:20 -05:00 | — | 2019-01-02 03:33 UTC | 6/6 |
| EXIF-merge-MM | IMG_0019.jpg | fixed | — | 2019:01:03 02:20:00 -05:00 | -33.4489, -70.6693 | 2019-01-03 07:20 UTC | 9/9 |
| PNG-exif | Screenshot_0020.png | fixed | — | 2019:01:04 06:06:40 -05:00 | 16.4637, 107.5909 | 2019-01-04 11:06 UTC | 7/7 |
| PNG-already-dated | IMG_0021.png | already_ok | 2015:04:03 02:01:00 | 2015:04:03 02:01:00  | — | 2015-04-03 02:01 UTC | 3/3 |
| GIF-date-only | ANIM_0022.gif | file_date_only | — | —  | — | 2019-01-05 14:53 UTC | 4/4 |
| WEBP-date-only | IMG_0023.webp | file_date_only | — | —  | — | 2019-01-06 18:40 UTC | 4/4 |
| K11-filename-date | IMG_20190305_141516.jpg | fixed | — | 2019:03:05 14:15:16 -05:00 | — | 2019-03-05 19:15 UTC | 4/4 |
| K11-no-json-no-date | random_photo.jpg | no_json | — | —  | — | 2024-05-01 00:00 UTC | 3/3 |
| GPS-from-geoDataExif | IMG_0026.jpg | fixed | — | 2019:01:07 17:26:40 -05:00 | 16.4637, 107.5909 | 2019-01-07 22:26 UTC | 6/6 |
| GPS-none | IMG_0027.jpg | fixed | — | 2019:01:08 21:13:20 -05:00 | — | 2019-01-09 02:13 UTC | 5/5 |
| GPS-south-west-below-sea | IMG_0028.jpg | fixed | — | 2019:01:10 01:00:00 -05:00 | -33.4489, -70.6693 | 2019-01-10 06:00 UTC | 6/6 |
| OLD-1975 | Scan_1975.jpg | fixed | — | 1975:06:13 20:00:00 -04:00 | — | 1975-06-14 00:00 UTC | 6/6 |
| OLD-1962-negative-ts | Scan_1962.jpg | fixed | — | 1962:05:25 01:20:00 -04:00 | — | 1979-12-31 17:00 UTC | 5/5 |
| JSON-creationTime-only | IMG_0031.jpg | fixed | — | 2019:01:11 04:46:40 -05:00 | — | 2019-01-11 09:46 UTC | 4/4 |
| K10-unicode-nfd | Ảnh_Đà_Lạt_2019.jpg | fixed | — | 2019:01:12 08:33:20 -05:00 | — | 2019-01-12 13:33 UTC | 4/4 |
| ALBUM-own-json | IMG_0001.jpg | fixed | — | 2019:07:03 20:26:40 -04:00 | 16.4637, 107.5909 | 2019-07-04 00:26 UTC | 6/6 |
| K12-cross-part | IMG_0034.jpg | fixed | — | 2019:01:13 12:20:00 -05:00 | — | 2019-01-13 17:20 UTC | 4/4 |
| CORRUPT-jpeg | IMG_0036.jpg | file_date_only | — | —  | — | 2019-01-14 21:06 UTC | 5/5 |
| K9-no-extension-json | IMG_0037.jpg | fixed | — | 2019:01:15 19:53:20 -05:00 | — | 2019-01-16 00:53 UTC | 4/4 |
| UPPERCASE-ext | IMG_0038.JPG | fixed | — | 2019:01:16 23:40:00 -05:00 | — | 2019-01-17 04:40 UTC | 4/4 |
| AMBIGUOUS-no-guess | Weird_export_with_two_candidate_sidecars_for_one_photo.jpg | ambiguous | — | —  | — | 2024-05-01 00:00 UTC | 3/3 |
| REAL-long-name-no-cut | AI image 2024-02-09 16.20.05 - A watercolor map of an imaginary island with the words _Here be friendly dragons_ in hand lettering, pastel sea, tiny lighthouse, 海の竜 (_dragon of the sea_) on the corner.WEBP | file_date_only | — | —  | — | 2024-02-09 09:20 UTC | 4/4 |
| REAL-apostrophe-title-A | Screenshot_20190703-101010_Don_t Stop Me Now Queen Live Alpha.jpg | fixed | — | 2019:07:03 06:10:10 -04:00 | — | 2019-07-03 10:10 UTC | 4/4 |
| REAL-apostrophe-title-B | Screenshot_20190703-101010_Don_t Stop Me Now Queen Live Beta.jpg | fixed | — | 2019:07:04 06:10:10 -04:00 | — | 2019-07-04 10:10 UTC | 4/4 |
| UNKNOWN-char-substitution | Screenshot_20190705-121212_Rock_Roll Night Show Part Two.jpg | ambiguous | — | —  | — | 2024-05-01 00:00 UTC | 3/3 |
| REAL-jpeg-named-png | Screenshot_9101.png | fixed | — | 2024:06:10 02:13:20 -04:00 | 16.4637, 107.5909 | 2024-06-10 06:13 UTC | 7/7 |
| REAL-jpeg-named-heic | IMG_9102.HEIC | fixed | — | 2024:06:11 06:00:00 -04:00 | — | 2024-06-11 10:00 UTC | 5/5 |
| REAL-editor-zero-entry | IMG_9103.jpg | fixed | — | 2024:06:12 09:46:40 -04:00 | — | 2024-06-12 13:46 UTC | 6/6 |
| REAL-same-name-2024 | IMG_7777.JPG | fixed | — | 2024:05:29 12:26:40 -04:00 | — | 2024-05-29 16:26 UTC | 4/4 |
| REAL-same-name-other-year | IMG_7777.JPG | no_json | — | —  | — | 2024-05-01 00:00 UTC | 3/3 |
| CSV-comma-name | IMG_0042, "copy".jpg | fixed | — | 2019:01:20 11:00:00 -05:00 | — | 2019-01-20 16:00 UTC | 4/4 |

## Failures

None.
