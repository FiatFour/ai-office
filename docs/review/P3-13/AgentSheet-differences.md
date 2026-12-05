# AgentSheet artboard versus the built screen

The format is that of `docs/review/P1-3-canvas-differences.md`. `node src/e2e/terminal.mjs` checks this list against the inventories of both renders. The built screen is the worker file of a worker with a running cage, on its Terminal tab, in reduced motion. The Work order, Sandbox and Messages tabs have no artboard of their own beyond what the canvas draws on its default tab; their facts are checked in `node src/e2e/worker.mjs`. On the Sandbox tab a refused site reads BLOCKED, with Allow and Dismiss, while HQ has an open item for that site, whichever worker the item names. Otherwise it reads NO OPEN ITEM: the snapshot does not say whether the site was allowed, dismissed or dropped.

D01 | not-built | TOOL BELT | - | The tool belt of skills. HQ keeps no list of skills for a worker, so there is nothing true to show.
  covers: text:tool belt ;; text:next.js ;; text:clerk
  covers: text:supabase ;; text:stripe ;; text:testing
  covers: text:git + gh/glab ;; text:go ;; text:kafka
  covers: text:ibm mq ;; text:oracle ;; text:empty
  covers: paint:dom:span:bg:#00add8 ;; paint:dom:span:bg:#4589ff ;; paint:dom:span:bg:#7c5cff
  covers: paint:dom:span:bg:#c74634 ;; paint:dom:span:bg:#2fbf71 ;; paint:dom:span:bg:#ff9f43
  covers: paint:dom:span:bg:#f5f3ec ;; paint:dom:span:bg:#2f343b ;; paint:dom:span:color:#9aa1ab
  regions: R9-9C1-3

D02 | not-built | Developer · Claude Code · Docker sandbox | - | The role line. HQ knows a worker by its name, not by a role or a runtime.
  covers: text:developer · claude code · docker sandbox

D03 | changed | BYTE | nova | The name is the worker's own, from the crew list.
  covers: text:byte ;; text:nova

D04 | changed | CODING | On break | The mood chip says what the floor says: working, needs you, at QC or on break, from the same view the floor draws.
  covers: text:coding ;; text:on break

D05 | changed | IN CAGE 1 | none | The cage chip is the station chip: the one station of the worker's box, read from the floor's own view. A worker with no box shows none.
  covers: text:in cage # ;; text:none

D06 | not-built | LV 4 | - | The level. Nothing in HQ levels a worker up.
  covers: text:lv #

D07 | changed | 62% | Not collected: HQ does not read the agent | The energy value and bar. HQ never reads the agent's context window, so the page says it is not collected and draws no percentage.
  covers: text:not collected: hq does not read the agent's context window. ;; text:#% ;; paint:dom:div:bg:#42a5f5
  covers: paint:dom:div:bg:#66bb6a ;; paint:dom:div:bg:#b06cff ;; paint:dom:div:bg:#ffca28
  covers: paint:dom:div:bg:#15181c
  regions: R6-7C1-2

D08 | changed | Tests passing | Tokens used on this order | The other stats. HQ reads no test counts or quest steps. It states the tokens used on the order, when it has read any, and the fix rounds.
  covers: text:tests passing ;; text:# / # ;; text:quest progress
  covers: text:# of # steps ;; text:prs merged (xp) ;; text:tokens used on this order
  covers: text:not collected: no usage has been read for this order yet. ;; text:fix rounds

D09 | changed | Live session · tmux pane byte:0 | Cage for task | The where line: the task of the cage and the path inside it, never a host path.
  covers: text:live session · tmux pane byte:# ;; text:sandbox: sbx-byte · ~/work/my-app ;; text:cage for task alpha/t#
  covers: text:/work ;; shape:dom:code

D10 | changed | ● Reading app/layout.tsx | bash- | The sample transcript. The built tab is the real terminal of the cage (xterm) showing bash inside tmux, with its cursor still under reduced motion.
  covers: text:● reading app/layout.tsx ;; text:● edit app/sign-in/page.tsx (+# −#) ;; text:● edit middleware.ts (+# −#)
  covers: text:● bash: pnpm test sign-in ;; text:✓ renders the sign-in form ;; text:✓ protects /dashboard
  covers: text:✗ signs in a test user — missing clerk_secret_key ;; text:● asked hq for clerk_secret_key (action item sent) ;; text:● writing a mock for the sign-in test meanwhile…
  covers: text:● edit tests/sign-in.spec.ts (+# −#) ;; text:● bash: git commit -m "feat: clerk sign-in page" ;; text:[task/#-clerk-sign-in #f#a#c] # files changed
  covers: text:❯ ;; text:█ ;; text:bash-#.#$
  covers: anim:blink ;; role:aria:presentation ;; font:dom:vt323:21px
  covers: font:dom:vt323:18px ;; paint:dom:div:color:#42a5f5 ;; paint:dom:div:color:#66bb6a
  covers: paint:dom:div:color:#c9cdd4 ;; paint:dom:div:color:#d6ffe4 ;; paint:dom:div:color:#ff8a8a
  covers: paint:dom:div:color:#ffca28 ;; paint:dom:span:color:#d6ffe4 ;; paint:dom:span:color:#ffca28
  covers: paint:dom:span:color:#d7ffe6
  regions: R4-4C5-5

D11 | not-built | Shell | - | The Shell tab. The Terminal tab already is a shell in the cage, so a second one has nothing to add.
  covers: text:shell

D12 | changed | Messages · 1 | Messages | The tab counts. A tab shows a number only when it has something to open: cages on Terminal, blocked sites on Sandbox, messages on Messages.
  covers: text:messages · # ;; text:messages ;; text:terminal · #
  covers: text:terminal

D13 | changed | - | Key | Added: the key that opens this file from the floor.
  covers: text:key # opens this file from the floor.

D14 | changed | - | Connected | Added: the connection state, the reason a terminal closed, and the warning that the agent can read what is typed. The panel is labelled for screen readers.
  covers: text:connected ;; text:the agent in this cage can read what you type and see here. the cage holds its own login, so do not print secrets. ctrl+shift+enter leaves the terminal. ;; role:aria:status
  covers: role:aria:tabpanel

D15 | changed | - | - | Portrait: the head is drawn from the floor sprite palette of the same crew slot, simpler than the artboard figure. It bobs, and holds still with reduced motion.
  covers: anim:bob ;; shape:dom:rect
  regions: R3-3C1-3

D16 | changed | - | - | Fonts: headings use Silkscreen, as on the floor, and the task line uses VT323.
  covers: font:dom:pixelify sans:15px ;; font:dom:press start 2p:11px ;; font:dom:press start 2p:20px
  covers: font:dom:silkscreen:11px ;; font:dom:silkscreen:20px ;; font:dom:vt323:20px

D17 | fixed | WORKER FILE | - | The page title.
  covers: text:worker file

D18 | fixed | Back to factory floor | - | The way back to the floor.
  covers: text:← back to factory floor

D19 | fixed | STATS | - | The stats panel, its heading and the energy label.
  covers: text:stats ;; text:energy (context left)

D20 | fixed | Work order | - | The tab list, with the Work order and Sandbox tabs.
  covers: text:work order ;; text:sandbox ;; role:aria:tablist
  covers: role:aria:tab

D21 | changed | - | - | Markup and colours: the app stylesheet and shared panel are used, with the tab bar and the profile in the same steel and yellow.
  covers: paint:dom:button:color:#1f2328 ;; paint:dom:div:bg:#1f2328 ;; paint:dom:div:border-bottom:#000000
  covers: paint:dom:div:border-bottom:#454b55 ;; paint:dom:div:border-bottom:#6b7280 ;; paint:dom:div:border-bottom:#ffca28
  covers: paint:dom:div:border-left:#000000 ;; paint:dom:div:border-left:#454b55 ;; paint:dom:div:border-left:#6b7280
  covers: paint:dom:div:border-left:#ffca28 ;; paint:dom:div:border-right:#000000 ;; paint:dom:div:border-right:#454b55
  covers: paint:dom:div:border-right:#6b7280 ;; paint:dom:div:border-right:#ffca28 ;; paint:dom:div:border-top:#000000
  covers: paint:dom:div:border-top:#454b55 ;; paint:dom:div:border-top:#6b7280 ;; paint:dom:div:border-top:#ffca28
  covers: paint:dom:span:bg:#42a5f5 ;; paint:dom:span:bg:#66bb6a ;; paint:dom:span:bg:#ef5350
  covers: text:# ;; paint:dom:button:color:#15181c ;; paint:dom:code:color:#c9cdd4
  covers: paint:dom:dd:color:#c9cdd4 ;; paint:dom:div:bg:#000000 ;; paint:dom:div:bg:#0d1a24
  covers: paint:dom:dt:color:#f5f3ec ;; paint:dom:p:color:#c9cdd4 ;; paint:dom:p:color:#f5f3ec
  covers: shape:dom:dd ;; shape:dom:dl ;; shape:dom:dt
  covers: shape:dom:header ;; shape:dom:p ;; shape:dom:button
  covers: shape:dom:div ;; shape:dom:h2 ;; shape:dom:span
