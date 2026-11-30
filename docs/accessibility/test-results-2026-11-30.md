# Test results, 30 November 2026: NVDA, Firefox, WebKit

Run against the live site (https://artificial-paradise.netlify.app/, `main` at 345ecad) on Szilvia's laptop (Windows 11, Intel UHD 630). Not tested here: VoiceOver (needs a Mac or an iPhone), TalkBack (needs an Android phone or emulator), Safari itself (WebKit, the engine Safari is built on, stands in for it), real phones, real users.

## Summary

On 30 November 2026 the live digital exhibition was tested with a real screen reader and in two more browser engines, on Szilvia's Windows laptop:

- **NVDA 2026.3 in Chrome and Firefox.** A script pressed the keys of the main steps of the NVDA test script and recorded every phrase NVDA spoke. Most steps worked as written: the title screen's headings, buttons and links, the sound question, Page Down and Page Up, Esc out of the viewer, the toolbar, the works list and the whole accessible version. Five problems were found and four are fixed (section 4): a second Page Down was not announced, the room or the 3D view's name was dropped on entering, Firefox missed "(opens in a new tab)" on the skip link, and an arrow was read aloud; the fifth was the test script itself, now corrected.
- **Firefox and WebKit (Safari's engine) with the site's own checks.** No axe violations in either; reduced motion works in both; WebKit passed the smoke and accessible-version checks in full. The other failures are mostly the checks' own Chromium habits; three points are left to check by hand in Firefox and Safari (section 2).
- **Not tested:** VoiceOver (Mac, iPhone), TalkBack (Android), real phones, the About panel and the language switch with NVDA, and people with disabilities.

## 1. NVDA (screen reader)

**How.** NVDA 2026.3, the portable build of the open-source Guidepup project (`%LOCALAPPDATA%\guidepup\nvda`), driven by a script that follows the main steps of `screen-reader-test.md` and records every phrase NVDA speaks: `tests/sr/nvda-run.mjs`. Once in Chrome (Chromium 1248), once in Firefox (Playwright's build). NVDA spoke with its interface in Hungarian (Windows' language), so roles came as "gomb" (button), "párbeszédpanel" (dialog), "címsor" (heading), "jelzőpont" (landmark); below they are given in English. Speech logs: `nvda-chromium-2.json`, `nvda-firefox.json` (kept outside the repo, in the session's scratch folder).

**Limits.** Automated, not by hand: the script sends real key presses and records speech, but it does not judge tone, speed or how a sentence feels. Steps 7.1 to 7.3 (About panel) and 8.1 to 8.3 (language switch) did not run, because the script could not click those buttons; they are not tested. Step 6.1 (T for the tour) was reached with a mouse click on the 3D view, which leaves NVDA in browse mode, so NVDA took T itself ("no next table"); a keyboard user who comes from Esc is in focus mode (step 6.3 shows it), so this is the script, not the site.

| Step | What | Heard in Chrome | Heard in Firefox | Result |
|---|---|---|---|---|
| 1.2 | Ctrl+Home, Tab | "Accessible version, navigation landmark, link, Accessible version of the digital exhibition (text format) (opens in a new tab)" | the same without "(opens in a new tab)" | Chrome as expected. **Firefox does not read the new-tab hint on the skip link.** |
| 1.3 | Headings (H) | level 1 "Artificial Paradise: Digital Exhibition", level 2 "Artificial Paradise KristofLab Digital exhibition" (read "Kristof Lab"), then "no next heading" | same | As expected. |
| 1.5 | Buttons (B) | About, Works, Concept, Behind the scenes, Help, Contact, Language group, EN pressed, HU not pressed, … | same | Works. The script's expected list is out of date: Concept and Help are now in the navbar of a wide window. |
| 1.7 | Links (K) | skip link, "Accessible version (text format) (opens in a new tab)", footer "Artworks by Kristóf Szabó (KristofLab) (opens in a new tab)", "MAMŰ, graphic, (opens in a new tab)" | same | Works. The script still expects an Instagram link, which is no longer in the footer. |
| 3.0 | Enter on Enter | "Start with sound?, dialog, Better with headphones M switches the sound on or off any time" | same | As expected. |
| 3.2 | Tab twice in the question | "With sound, button", "Without sound, button" | same | As expected: focus stays in the question. |
| 3.3 | Enter on "Without sound" | the 3D view's full name, no room | "Room 1. Paintings, Paradise Factory.", no 3D view name | **Each browser drops one of the two.** Chrome reads the view's name and not the room; Firefox reads the room and not the name. The script asked to note exactly this. |
| 4.4 | Page Down | "No. 1, Wrong Data Landscape Dresden. Press Enter to open." | same | As expected. |
| 4.5 | Page Down again | nothing | nothing | **Fault to check by hand:** the second Page Down moved to No. 2 (step 4.1 opened it) but nothing was announced, in both browsers. |
| 4.1 | Enter | "Human as Error VI, dialog" | same | The dialog is announced; "Close, button" was not heard (the script expects it). Check by hand where focus lands. |
| 4.2 | Tab through the viewer | Chrome: "complementary landmark, On the artist's website (up-right arrow), link", then "Connections, list, 7 items" and its links (IUCN, Szentkirályszabadja, …) | Firefox: the work's heading and details, "Connections, heading level 3, list", its links | Works. The "up-right arrow" is read aloud in both: the ↗ after "On the artist's website" should be hidden from screen readers. |
| 4.3 | Esc | the 3D view's name | same | As expected. |
| 4.7 | Page Up | "No. 1, Wrong Data Landscape Dresden. Press Enter to open." | same | As expected. |
| 5.1–5.5 | Tab through the toolbar | "Exhibition controls, navigation landmark", Sound (toggle, not pressed, "Sound on per off (M)"), Previous work, Next work, "Movement keys, grouping", Run (Shift), Turn left (left arrow), Back (down arrow / S), Turn right, "Zoom, grouping", Zoom out | same | Works. Two small things: the title "Sound on/off (M)" is read as "Sound on per off" (the slash), and Tour and Rooms were not heard in this run (check whether they are still on the toolbar or were skipped). |
| 6.3 | Esc after the tour | the 3D view's name | same | Works. |
| 7.5 | Works list, a work, Esc | "list, 17 items, 1, Wrong Data Landscape Dresden, Acrylic on canvas, 140 times 160 cm, 2023, Room 1, button", "Wrong Data Landscape Dresden, dialog", after Esc "List of works, dialog" | same | As expected: the list comes back after the viewer. |
| 2.2 | Accessible version, headings (H) | level 1 "Artificial Paradise: accessible version (text format)" in the main landmark, level 2 "Room 1", level 3 the works, level 4 "About the series" | same | As expected. |
| 2.4 | A work, read down | "No. 7: …, heading level 3", "list, 6 items, Medium, Video, Full HD, Year, 2025, Where, On the left wall as you enter. …" | same | As expected. |
| 2.x | Links after a work | "Open in the digital exhibition (opens in a new tab), link" | same | As expected when the exhibition was not opened from this tab. |

**To fix or check, from NVDA:**
1. Step 4.5: a second Page Down in a row was not announced, in both browsers. Check by hand; if it repeats, the announcement of the next work is lost when two come close together.
2. Step 3.3: entering the exhibition announces either the 3D view's name (Chrome) or the room (Firefox), not both.
3. Firefox does not read "(opens in a new tab)" on the skip link.
4. "On the artist's website" reads its ↗ arrow aloud as "up-right arrow": hide the arrow from screen readers.
5. The script `screen-reader-test.md` is out of date in steps 1.5 and 1.7 (Concept and Help in the navbar, no Instagram link).

## 2. Firefox and WebKit: the site's own checks

**How.** The checks in `tests/a11y/` run against the live site, with `AP_BROWSER=firefox` or `AP_BROWSER=webkit` (new in `tests/a11y/lib.mjs`). Playwright's Firefox and WebKit builds for Windows, headless. Some checks read Chromium's DevTools protocol and cannot run in another engine (`names.mjs` stopped at once in both).

| Check | Firefox | WebKit |
|---|---|---|
| smoke (four rooms, no errors, nothing stored) | desktop passes; phone fails on one video request (see below) | passes, desktop and phone |
| accessible version (`text-edition.mjs`) | 27 of 29: fails "no sideways scroll at 375 px", by 0.2 px | 29 of 29 |
| keyboard | 12 pass, 22 fail (see below) | stopped at step 1.1 (see below) |
| reduced motion | 18 of 18 | 18 of 18 |
| axe | 48 states, 0 violations | 48 states, 0 violations |
| focus and mouse | 36 pass, 1 fail (step 16) | 36 pass, 1 fail (step 1) |
| on-screen controls (`hud.mjs`) | 19 pass, 1 fail (A4.1), then stopped | 20 pass, then stopped |
| screen-reader names (`names.mjs`) | cannot run (Chromium only) | cannot run (Chromium only) |

**What the failures are, as far as read:**
- **axe: no violations in either engine**, the accessible version and the 3D exhibition included. **Reduced motion works in both.**
- Firefox smoke, phone: a request for `/video/w16-projection.mp4` is reported as failed. Firefox cancels a video request with its own error name, which the check does not recognise as a harmless cancel (it knows only Chromium's). Most likely the check, not the site; check that the Siluett loop plays in Firefox on a phone.
- Firefox, 375 px: the widest element is 375.2 px in a 375 px window, while the page itself does not scroll sideways (scroll width = window width). A rounding difference; no visible effect.
- Firefox keyboard, 22 failures: after the check's first steps (which open the accessible version in a new tab and come back), focus sits on a video element and every later step starts from there. The NVDA run in Firefox reached the panels, the works list and the viewer by keyboard without this, so it is probably the check's tab handling in Firefox; **check by hand in Firefox**: Tab from the title screen, open About, Tab round, Esc.
- Firefox focus-mouse step 16: a footer link followed by keyboard moved focus to the 3D view, where Chromium keeps it on the link. **Check by hand.**
- Firefox hud A4.1: the floor plan key shows four groups (Paintings, Prints, Videos, Installations) where the check expects another set; the check may be out of date since the key changed. Rerun in Chromium to tell.
- WebKit keyboard 1.1: the first Tab does not reach the skip link. Safari by default skips links when Tab is pressed (Option+Tab, or the setting "Press Tab to highlight each item", reaches them), and WebKit does the same. Not a fault of the site; the statement could tell Safari users about Option+Tab.
- WebKit focus-mouse step 1 (About opened and closed with the mouse): to check by hand in Safari.
- `hud.mjs` and `names.mjs` stop in both engines at steps that use Chromium-only tools.

## 3. Not done

- VoiceOver (macOS, iOS) and TalkBack (Android): need the devices.
- NVDA by hand: the full script, including the About panel (7.1 to 7.10) and the language steps (8.x), which the automated run could not reach.
- Real phones, a real touch-screen laptop, real users with disabilities.

## 4. Fixed after the test (30 November 2026, branch `wip/nvda-fixes`)

| Finding | Fix | Checked |
|---|---|---|
| A second Page Down in a row was not announced | The live region sends a message out at once when nothing was said for a second (it used to wait for a timer, which the jump's picture loading held up for about 2 s); the work just announced stays the work in front for 1.5 s | Five Page Downs in a row: each announced within 10 ms |
| On entering, Chrome dropped the room, Firefox the 3D view's name | The room is said 1.2 s after focus reaches the 3D view | The room is announced 1.2 s after "Without sound"; NVDA itself not run again |
| Firefox left "(opens in a new tab)" out of the skip link | The skip link has its whole name as `aria-label`, EN and HU | The name is set in both languages; Firefox with NVDA not run again |
| "On the artist's website" read its arrow as "up-right arrow" | The arrow is hidden from screen readers | Checked in the markup |
| The NVDA script's steps 1.5 and 1.7 were out of date | Corrected | |

Not changed: when the viewer opens, focus is on Close (checked); NVDA's automated run did not say "Close, button": to check by hand.

Checks on the fixed build (Chromium on the GPU): smoke 2/2, keyboard 34/34, focus-mouse 59/59, screen-reader names 24/24, accessible version 29/29, reduced motion 18/18, axe 48 states with 0 violations, on-screen controls 83 of 84. The one failure, D8.1 (the size of the work in the phone viewer), fails the same way on the live site: it comes from the phone viewer change of 24 November, whose test step was not updated.

Update, 30 November 2026: step D8.1 now checks the phone viewer as it has been since 24 November (the work wholly above its text, at least 300 × 260 px). `hud.mjs` passes 84 of 84.
