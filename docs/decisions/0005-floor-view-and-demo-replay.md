# ADR 0005. The floor is a pure view of the snapshot, and `--demo` replays the event log through HQ

Status: proposed in P1-3, 2026-11-18. The operator may override any default below.

## Context

P1-3 draws the run on the 480 by 270 factory floor and adds `agent-works --demo`. The spec asks for mock data, and the sharpened prompt and the plan ask for the event log of the real run instead of invented data. HQ already pushes one snapshot over the WebSocket and records every event in the SQLite `events` table (ADR 0002), served in order by `GET /api/events?after=`. `server/modes/events-export.ts` writes that response as `events.jsonl`.

## Decision

- **The data shape is `FloorView`, derived by one pure function `floorView(snapshot)` in `src/floor/model.ts`.** It holds the boxes (each with its station and stamp), the workers (each with one of four moods), the Action items, the six station counters and the shipped count. React components only draw it. The same function serves the live HQ and the demo, so there is no second data path.
- **Station table.** `belt` is ORDER, `building` CODE, `test` TEST, `qc` QC (stamp CHANGES when changes are requested), `merge` MERGE, `shipping` SHIPPING, `shipped` SHIPPING with the SHIPPED stamp, `cancelled` off the belt with the SCRAPPED stamp. The station cells in the right panel are five as on the canvas (ORDER CODE TEST QC SHIP); `panelOf` folds MERGE and SHIPPING into SHIP for display only, and the reducer, its six states and the scene gantries are unchanged.
- **Mood table, first match wins.** Needs you (the builder of a box that waits on a person: at `merge`, closed unmerged, or named by an HQ Action item), At QC (the reviewer of a box in `qc`), Working (the worker of a box in `building`, `test` or `qc`), On break.
- **Action items are the union of the state-derived ones and `snapshot.actions`,** deduplicated by kind and task. A box at `merge` is an item even before HQ posts the brief, so the floor never hides a box that waits on a person.
- **`--demo` is a mode, not a mock.** `server/modes/demo.ts` is a `ModeFactory`. It feeds `fixtures/demo/events.jsonl` to `HqPort.ingest`, which runs the same parser, the same reducer and the same ledger as `POST /api/events`, on a timer (2 s by default, `AGENT_WORKS_DEMO_INTERVAL_MS` overrides). HQ runs in a throw-away home that is removed on exit, so a demo never touches `~/.agent-works`. `GET /api/demo` names the file, its sha256 and the replay count.
- **`--demo` is read-only.** HQ is started with `readOnly`, and every request that is not a GET (`POST /api/events`, `/api/factories`, `/api/repos`, `/api/stop`, `/api/cages`, `DELETE /api/cages/…`, anything else) is answered 403 with the reason. The one exception is `POST /api/settings` (P3-20): the demo reads the person's language from their `config.json` and keeps a change in memory, so it writes no file. The replay itself goes through `HqPort.ingest`, not HTTP, so it is not affected. Stop a demo with Ctrl-C or a signal. The throw-away home is removed on SIGTERM, SIGINT, SIGHUP, SIGQUIT and on process exit. A malformed line in the events file ends with `file line N: reason` and exit code 2, not a stack trace (`AGENT_WORKS_DEMO_EVENTS` points the demo at another file, which is how the tests reach that path).
- **HQ serves the built floor** from `src/dist` when `index.html` is there (`startHq({ assets })`), and falls back to the plain dashboard page otherwise. `readAsset` refuses any path that is, or passes through, a symlink (the real path must equal the path asked for) and any path outside the folder. Every response, asset, API or error, carries `X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' ws://127.0.0.1:* ws://localhost:*; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`. The plain dashboard page of P1-1 has one inline script and one inline style, so its response allows exactly those two by sha256 hash and nothing else inline.
- **Floor stamps stay English** in both languages and live in code, not in the locale files. HUD text, drawer text and station counters come from `src/locales/{en,th}.json` through i18next. A test compares the keys and the `{{placeholders}}` of the two files, and for a plural key it requires every form the language needs (`Intl.PluralRules`: `_one` and `_other` for English, `_other` for Thai), each with `{{count}}`, in each file. Thai text in the pixel fonts falls back to Sarabun (self-hosted, `@fontsource/sarabun`, Thai subset), not to the system monospace. The delivered toast keeps the task, not the sentence, so it is written again when the language changes.
- **The TH and EN switch sits in a Settings drawer opened from the HQ menu.** The spec puts it in Settings, Project, Language and the canvas HQ menu has a Settings entry, so the drawer holds the section nav with Project built (P3-20). The choice is kept per person in `config.json` under the HQ home (`~/.agent-works`), read and written through `/api/settings`, never per factory. Until the person chooses, HQ answers from the OS locale (`LC_ALL`, `LC_MESSAGES`, `LANG`, then the runtime locale). `--lang th|en` saves it, and `?lang=` overrides one page without saving.

## Consequences

- A new snapshot state needs one row in `stationOf` or `moodOf` and one case in `src/test/floor-state.test.ts`. `node src/scripts/mutants.mjs` shows which rows the tests pin.
- The recorded run ends at `qc` on the real host, because one account cannot approve its own PR and the operator's merge is parked. The last two events of the fixture (a peer approval and a merged poll) were written by hand in the same shape. `fixtures/demo/README.md` says so. The merged poll lists only a review by the PR author (`FiatFour`), which a one-account host can produce. The peer approval before it stays by `vega`: with `FiatFour` as reviewer the author would be approving their own PR, the reducer keeps the box in `qc`, and the MERGE station and the Needs you worker would never appear. A test pins both facts.
- The floor shows at most six workers and one belt. More lines, the firewall counters, the truck load and the shipment board need snapshot fields that do not exist yet.

## Differences from the canvas artboard

The artboard `project/Main.dc.html` of the Design canvas was rendered from its own source (the template runtime lives on claude.ai, so `src/e2e/canvas.mjs` expands the markup with the component's own `renderVals()`; no login, no network) and compared with the built floor. The list is `docs/review/P1-3-canvas-differences.md`. Lane 9 of `src/e2e/lanes.mjs` fails when a listed canvas text is not on the artboard, when a `not-built` text is on the built floor, when a `fixed` text is not, when this table is stale (`node src/scripts/differences.mjs` rewrites it) or when an id is missing from this ADR or from the PR body source. The side-by-side image is `docs/review/P1-3-review-canvas-compare.png`, one badge per difference.

<!-- differences:start -->
| id | status | what differs |
| --- | --- | --- |
| D01 | fixed | The demo chip, the Debug drawer's mode line and the `--demo` start line say "Demo data" as on the canvas (they said "Demo replay"). Operator call 2026-11-21, follow the canvas. The demo shows the recorded run's own worker names (nova, vega); the canvas crew (Captain, Byte, Pixel, Echo) is not copied in, because the recorded export is the demo's provenance and the snapshot has no field the canvas names would honestly fill. |
| D02 | fixed | Host chip (detected computer) in the run-mode chip, from the snapshot's host field. The lane starts HQ with AGENT_WORKS_HOST=windows, the computer the canvas is drawn for, so the compare does not depend on the lane machine. |
| D03 | not-built | Factory switcher ("FACTORY my-app", "3 lines", "+2 elsewhere"). Needs the factory park screen. |
| D04 | not-built | Order-board select (First active, Backlog). Needs boards. |
| D05 | not-built | Line speed buttons 1x, 2x, 4x. |
| D06 | not-built | Zoom out and zoom in buttons. |
| D07 | fixed | Run-mode chip ("MODE Cages / Sandbox cages · 6 running", WIN · PWSH, dot). The count is the cages HQ holds. Cages is the only run mode. |
| D08 | not-built | HQ menu: + New order, Setup, Preflight, Boards, Docs, PRs / MRs, Terminal, Settings. Built has Action items, Debug and a Settings button (see D44). Each target is a later screen. |
| D09 | not-built | Factory level 3 with a 340 / 500 XP bar. The snapshot has no level or XP. |
| D10 | not-built | "+ Hire" button in the crew header. A button with no screen behind it would be dead. |
| D11 | fixed | "N NEED YOU" in the crew header is #ffca28 as on the canvas (it was #ff8a80). Lane 9 reads the computed colour. |
| D12 | not-built | Crew rows: portrait, level, an energy bar labelled EN, a station line ("L1 web · Cage 1 · T-03"), a red border on a worker that needs you. Built rows have the key, the name and the mood chip. (EN on the canvas is the energy bar, not a language chip.) |
| D13 | not-built | Shift log feed (nine lines with icons and ages). The snapshot has no feed. |
| D14 | not-built | Shift clock (SHIFT 2, 19:58, 4 shipped). |
| D15 | not-built | Production order title "Sprint 1 — Auth + Billing" and the per-line list (L1 2 boxes, L2 1 blocked, L3 TEMP-1 on it). |
| D16 | fixed | Station cells. Five cells as on the canvas (ORDER, CODE, TEST, QC, SHIP) in capitals. Operator call 2026-11-21, follow the canvas over the plan and sharpened prompt (six, with MERGE). This is a display change only: `stationOf` and the lifecycle reducer keep six states, the scene still draws the MERGE gantry and the shipping dock where the canvas draws them, and a box in merge, shipping or shipped counts under SHIP (`panelOf` in `src/floor/model.ts`). |
| D17 | not-built | Shipment status line "S-1 waits for L1 + L3 · 4 / 9 on the truck". |
| D18 | not-built | Selected worker card: role and runtime line, EN and XP bars, TOOLS, a terminal, blocked sites with Allow and Dismiss, Worker file and Message buttons. Built has state, box, station and one line of text. |
| D19 | not-built | Hotbar Q W E R T Y (Order, QC, Unlock, Stop, Term, Hire) with badges. |
| D20 | not-built | Factory map (minimap) above the shift clock. |
| D21 | not-built | "+50 XP" rising over the PR rack and in the toast. The snapshot has no XP. |
| D22 | changed | Toast text. Canvas "SHIPMENT DELIVERED / PR #12 merged · +50 XP". Built "Shipment delivered / alpha/p12c merged and shipped", from the task, in the active language. |
| D23 | not-built | The blocked packets in the FIREWALL gate. The counter under the gate is built (D79). |
| D24 | not-built | Truck load, the v0.1 label, the crates and the empty slots. Built truck is a blank door (38 by 40 px, the canvas truck is 38 by 78). |
| D25 | not-built | Shipments board (S-1 sign-in · L1+L3, S-2 webhook · L2, "truck waits for all PRs"). |
| D26 | not-built | PR rack cards #11, #12, #14, #15. Built rack is art only. |
| D27 | not-built | Three lines L1 to L3 with names, three belts and the shared-line mark. Built has one belt labelled "L1". |
| D28 | not-built | Temp bay (hired for L3 · 4m, leaves after 15m idle) and the TEMP-1 worker with an orange hat. |
| D29 | fixed | "CAGE n · NAME" plate under every cage, as on the canvas. |
| D30 | not-built | Run-mode label on each cage in subagent modes. The snapshot has no run mode. |
| D31 | not-built | Shared-cage banner over the cages in the one-cage subagent mode. |
| D32 | not-built | "FIREWALL OFF · NO SANDBOX" panel ("agents use this computer") when subagents run on the host. |
| D33 | not-built | HOTFIX, BLOCKED and ASKS YOU stamps. Built has SHIPPED, SCRAPPED and CHANGES only. |
| D34 | changed | Box codes. The canvas prefixes a box type (D1, T3, C2, T6, T5, C1). Built shows the task name in capitals (P12C), because a box in the snapshot has no type. The full task name is in the box title. |
| D35 | not-built | Worker plate: level, name and an energy bar over every worker, a white-hat lead with a clipboard (CAPTAIN), thought bubble text. Built plates are the name only and every hat is yellow. |
| D36 | not-built | Floor caption. |
| D37 | not-built | Yard art: trees, crates, the truck lane and the fence posts. |
| D38 | not-built | Dispatch office desks and monitors, break room vending machine, coffee and sofa detail. Built draws the window, the orders board and the sofa only. |
| D39 | changed | Belt: the canvas belt is 138 px wide and ends before the dock, built is 150 px and runs into the SHIPPING bay, so the box rests on the dock. Belt animation is a pattern shift (0.6 s) against the canvas 30 px slide (2.4 s). |
| D40 | changed | Station labels. Built draws ORDER and CODE under the belt (the canvas has no such labels) and TEST, QC, MERGE in darker ink for contrast than the canvas (#8a3500, #6b4f00, #1b5e20 against #e65100, #c79a00, #2e7d32). |
| D41 | changed | Worker movement. Canvas workers loop along the floor and a QC worker carries a labelled PR box on its head. Built places the worker at the cage, the break room or the QC gantry by mood and moves it between them with a stepped transition; the carried box is an unlabelled blue block. |
| D42 | conflict | Mood chip colours. Operator call 2026-11-21, follow the canvas: the "Needs you" chip is cream #f5f3ec on #ef5350 as on the canvas, which is 3.14 to 1 against the 4.5 to 1 target. The other three chips already match the canvas. Named exception, narrow and not a pass: only axe rule `color-contrast` (lane 7 of `src/e2e/lanes.mjs`, `isNeedsChip` in `src/e2e/harness.mjs`) reports it, on nodes that are a `.chip[data-mood="needs"]` with exactly #f5f3ec on #ef5350 and a ratio of 3.14; any other colour, ratio or element is still a violation, the gate is not weakened for anything else, and `axe.txt` lists every excepted node. A person who needs 4.5 to 1 sees low contrast on this one chip; its text and the "!" button carry the same state. |
| D43 | conflict | Fonts. Operator call 2026-11-21 was follow the canvas. The built floor already draws the canvas's four faces (Silkscreen, Press Start 2P, Pixelify Sans, VT323) at the canvas sizes; the only difference left is delivery. The canvas loads them from Google Fonts at runtime, which would break lane 7.5 (no request to a host other than HQ), the `font-src 'self'` policy pinned in `src/test/demo.test.ts`, and the spec rule of no network at runtime. Left as it is, for the operator to decide: built serves the same four from @fontsource, plus Sarabun for Thai glyphs the pixel faces lack. |
| D44 | changed | Language switch. Operator call 2026-11-21, follow the canvas: the floor header has no language switch, and the canvas HQ menu has a Settings entry. Built now has the same Settings button in the HQ menu, which opens a Settings drawer with Project and Language, the place the spec names (Settings, Project, Language). The switch left the Debug drawer. The canvas Settings is a separate page (`Settings.dc.html`) that is not built; the drawer holds only the language. |
| D45 | changed | HUD frame. The canvas HUD is a two-row header laid over the scene, 32 px controls and a 5 percent by 11 percent hit area per worker. Built is a one-row header above the scene, 28 to 32 px buttons, and a 44 px "!" target at 390 px. |
| D46 | changed | Roster. The canvas draws Captain, Byte, Pixel, Nova, Echo and Temp-1 (their names, plates and cage plates); the built floor draws the workers HQ reports, with the hair, skin and shirt colours of its six slots. |
| D47 | changed | Built-only header fields: "Snapshot rev N", the connection state "Live" or "Reconnecting", and "Replaying N of M events" in demo. The canvas header has none of them. |
| D48 | changed | Built-only page heading "Factory floor" (visually hidden, for screen readers and the landmark outline). |
| D49 | changed | Built-only "N boxes · N shipped" line in the right panel under the station counters (the canvas shows "N shipped" in the shift clock and "N boxes" per line). |
| D50 | fixed | Pixel icons: the factory logo in the header and the truck in the toast are drawn as on the canvas (26 px and 34 px SVG art, aria-hidden). |
| D51 | not-built | The logo is a link to the industrial park ("Industrial park: all factories"). The park screen is not built, so a link would be dead. |
| D52 | fixed | Scene label colours DISPATCH (#455a64), BREAK +ENERGY (#5d4037) and PR RACK (#454b55) are the canvas colours; they were near-black (#15181c). |
| D53 | conflict | Cage plate colour. The canvas plate is #454b55 (4.24 to 1 on the cage floor, under 4.5); built keeps #2f343b so the label passes. |
| D54 | fixed | Sleep glyph: a small "z" and a larger "Z" in Press Start 2P, cream with an ink outline, rising, as on the canvas (built had one "z Z" string in Silkscreen). |
| D55 | fixed | The "!" bubble is the canvas art (ink frame, yellow face, ink bar and dot) and jumps. It was a yellow box with a Press Start 2P glyph. The hit target stays a 44 px button. |
| D56 | changed | Box colours and motion. Built now colours a box at QC yellow, one with changes requested red with the jump motion, a scrapped one gray, others blue, each with the canvas band colour. The canvas also has blue boxes on lines 2 and 3, a gray idle box and the HOTFIX tag (D33), and colours by what the box waits for, which the snapshot does not carry. |
| D57 | fixed | Cage status LED and the door gap in the right wall of every cage, coloured by mood (green working, yellow at QC, red needs you, gray on break). |
| D58 | conflict | Sixth cage placement. The canvas puts the temp bay (TEMP BAY, hired for L3) in slot 6 and has five cages; the plan and the sharpened prompt name six cages, so built draws a sixth cage there with its own plate and LED. |
| D59 | not-built | Per-cell top-border colours on the station cells, the order-line chips and the hotbar badges (ORDER gray, CODE blue, TEST orange, QC yellow, SHIP green). Built station counters have one border colour. |
| D60 | changed | HUD colours. The canvas HUD paints about 70 distinct background, border and text colours (page #1f2328, plates #15181c, chips per status, runtime badges #00add8 and #c74634); built paints its own smaller set from floor.css variables. |
| D61 | changed | Built-only panel colours and sizes: the Action items list (#15181c rows with a #ffca28 top border), the 12 px Silkscreen headings, #c9cdd4 body text. |
| D62 | fixed | Animations: bob, jump, blink, zz, belt, press, tA, tB and pop use the canvas names and keyframes (the typing arms were typeA and typeB, the gantry press and the toast pop were missing). |
| D63 | changed | Cage detail. The canvas draws a desk shadow line, a per-worker monitor with coloured lines and a lamp, and a LED colour per worker; built draws one desk, one monitor and the LED by mood. Cage counts per zone differ (canvas 17 to 44 shapes, built 9). |
| D64 | not-built | ARIA group on the canvas control panel (the hotbar and menu). Built has no hotbar or menu group. |
| D65 | changed | Built-only DOM and ARIA: the scene is role="img" with a label, and main, h1, aside, h2 and p landmarks the canvas does not have. |
| D66 | changed | HUD font sizes. The canvas HUD mixes 7 to 16 px in Silkscreen, Press Start 2P, VT323 and Pixelify Sans; built uses 9 to 17 px in the same families. |
| D68 | changed | Boxes per station. The canvas draws 2 at ORDER, 3 at CODE and 4 at QC; built draws the boxes of its snapshot (the live run has two in QC and none elsewhere), so the counts differ by design. |
| D69 | changed | DOM element counts per tag differ: the canvas HUD has about 25 buttons, 200 spans and 30 divs; built has 7 buttons and 24 spans. |
| D70 | not-built | DOM elements only on the canvas: 19 links (menu), a label and line breaks. |
| D72 | fixed | Firewall frame (four red edges), the git and npm lights and the four scan lasers are the canvas shapes. The blocked packets are not built (D23). |
| D73 | fixed | Shipping dock: the hazard stripe, the left wall edge, the side ramp and the roll-up door with its blue bumper are the canvas shapes. The truck load is not built (D24). |
| D74 | fixed | TEST scan lines, the QC press and light stack, and the MERGE pads are drawn as on the canvas. |
| D75 | changed | Built-only SHIPPED stamp on a delivered box (green), next to SCRAPPED and CHANGES; the canvas has the HOTFIX and BLOCKED tags only (D33). |
| D76 | changed | The built run-mode chip is a link that opens the preflight screen, so its green frame is painted on a link. The canvas has a button that cycles run modes and a dot that blinks; the built dot is still. |
| D79 | changed | The FIREWALL counter. Built counts the blocked sites HQ holds and the project allowlist rules, ALL for the open policy; the canvas numbers are drawn data. The git and npm lights are fixed art whatever the policy. |
<!-- differences:end -->
