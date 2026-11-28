# Terminal artboard versus the built screen

The format is that of `docs/review/P1-3-canvas-differences.md`. `node src/e2e/terminal.mjs` checks this list against the inventories of both renders. The built screen shows a live terminal in a real cage.

D01 | not-built | SHIPPING | - | The factory floor drawn behind the panel. The built screen is a page of its own on a plain background, as the PRs and Preflight pages are.
  covers: role:icon ;; paint:floor:shape:fill:pattern:yard ;; paint:floor:shape:fill:pattern:grass
  covers: paint:floor:shape:fill:#000000 ;; paint:floor:shape:fill:#ffca28 ;; paint:floor:shape:fill:#6b7078
  covers: role:laser:floor ;; paint:floor:shape:fill:#15181c ;; paint:floor:shape:fill:pattern:roof
  covers: paint:floor:text:fill:#15181c ;; text:agent works · # ;; font:svg:silkscreen:6px
  covers: paint:floor:shape:fill:pattern:floor ;; paint:dispatch:shape:fill:#cfe6f2 ;; paint:dispatch:shape:fill:pattern:mesh
  covers: paint:dispatch:shape:fill:#546e7a ;; paint:dispatch:shape:fill:#15181c ;; paint:dispatch:shape:fill:#f5f3ec
  covers: paint:dispatch:text:fill:#c62828 ;; text:orders ;; font:svg:silkscreen:3px
  covers: paint:dispatch:shape:fill:#9aa1ab ;; paint:dispatch:shape:fill:#42a5f5 ;; paint:dispatch:shape:fill:#ef5350
  covers: paint:dispatch:shape:fill:#ffca28 ;; paint:dispatch:shape:fill:#66bb6a ;; role:led:dispatch
  covers: paint:dispatch:shape:fill:#78909c ;; paint:dispatch:shape:fill:#455a64 ;; paint:dispatch:shape:fill:#0d1a24
  covers: paint:dispatch:text:fill:#455a64 ;; text:dispatch ;; font:svg:silkscreen:2.8px
  covers: paint:break:shape:fill:#e8d9c4 ;; paint:break:shape:fill:#6b7280 ;; paint:break:shape:fill:#c62828
  covers: paint:break:shape:fill:#90caf9 ;; paint:break:shape:fill:#ffca28 ;; role:led:break
  covers: paint:break:shape:fill:#66bb6a ;; paint:break:shape:fill:#9aa1ab ;; paint:break:shape:fill:#15181c
  covers: paint:break:shape:fill:#26a69a ;; paint:break:shape:fill:#00796b ;; paint:break:text:fill:#5d4037
  covers: text:break +energy ;; paint:firewall:shape:fill:#3a2a2e ;; paint:firewall:shape:fill:#ef5350
  covers: paint:firewall:shape:fill:#15181c ;; paint:firewall:text:fill:#ef5350 ;; text:firewall
  covers: font:svg:silkscreen:4px ;; paint:firewall:shape:fill:#66bb6a ;; paint:firewall:text:fill:#15181c
  covers: text:git ;; font:svg:vt323:4px ;; text:npm
  covers: paint:firewall:shape:fill:#454b55 ;; paint:firewall:shape:fill:#ff5252 ;; role:laser:firewall
  covers: paint:firewall:shape:fill:#f5f3ec ;; role:led:firewall ;; paint:firewall:text:fill:#ffb3b3
  covers: text:# blocked · # allowed ;; paint:prrack:shape:fill:#cbc4b1 ;; paint:prrack:text:fill:#454b55
  covers: text:pr rack ;; font:svg:silkscreen:3.2px ;; paint:prrack:shape:fill:#e65100
  covers: paint:prrack:shape:fill:#66bb6a ;; paint:prrack:text:fill:#15181c ;; text:##
  covers: paint:prrack:shape:fill:#ffca28 ;; paint:prrack:shape:fill:#9aa1ab ;; class:rise
  covers: paint:prrack:text:fill:#66bb6a ;; paint:prrack:text:stroke:#15181c ;; text:+# xp
  covers: font:svg:pixelify sans:4px ;; paint:dock:shape:fill:#b9b4a6 ;; paint:dock:shape:fill:#6b7280
  covers: paint:dock:shape:fill:#9aa1ab ;; paint:dock:shape:fill:pattern:roof ;; paint:dock:shape:fill:pattern:haz
  covers: role:stripe:dock ;; paint:dock:text:fill:#15181c ;; text:shipping
  covers: paint:dock:shape:fill:#15181c ;; paint:dock:shape:fill:#eceff1 ;; paint:dock:shape:fill:#1565c0
  covers: paint:dock:shape:fill:#90caf9 ;; text:v#.# ;; paint:dock:shape:fill:#000000
  covers: paint:dock:shape:stroke:#9aa1ab ;; paint:dock:text:fill:#454b55 ;; text:# / # loaded
  covers: font:svg:silkscreen:3.4px ;; paint:dock:shape:fill:#cbc4b1 ;; text:shipments
  covers: paint:dock:shape:fill:#ff77a8 ;; paint:dock:shape:stroke:#15181c ;; text:s-# sign-in · l#+l#
  covers: paint:dock:shape:fill:#26c6da ;; text:s-# webhook · l# ;; text:truck waits for all prs
  covers: font:svg:vt323:3.6px ;; paint:cage1:shape:fill:#b9b4a6 ;; paint:cage1:shape:fill:pattern:mesh
  covers: paint:cage1:shape:fill:#6b7280 ;; paint:cage1:shape:fill:#15181c ;; role:led:cage1
  covers: paint:cage1:shape:fill:#66bb6a ;; paint:cage1:text:fill:#454b55 ;; text:cage # · byte
  covers: paint:cage1:shape:fill:#8d6e63 ;; paint:cage1:shape:fill:#5d4037 ;; paint:cage1:shape:fill:#0d1a24
  covers: paint:cage2:shape:fill:#b9b4a6 ;; paint:cage2:shape:fill:pattern:mesh ;; paint:cage2:shape:fill:#6b7280
  covers: paint:cage2:shape:fill:#15181c ;; role:led:cage2 ;; paint:cage2:shape:fill:#ffca28
  covers: paint:cage2:text:fill:#454b55 ;; text:cage # · pixel ;; paint:cage2:shape:fill:#8d6e63
  covers: paint:cage2:shape:fill:#5d4037 ;; paint:cage2:shape:fill:#0d1a24 ;; paint:cage2:shape:fill:#454b55
  covers: paint:line1:shape:fill:#15181c ;; paint:line1:shape:fill:pattern:belt ;; paint:line1:shape:fill:#ffca28
  covers: paint:line1:text:fill:#f5f3ec ;; text:l# my-app-web ;; paint:cage3:shape:fill:#b9b4a6
  covers: paint:cage3:shape:fill:pattern:mesh ;; paint:cage3:shape:fill:#6b7280 ;; paint:cage3:shape:fill:#15181c
  covers: role:led:cage3 ;; paint:cage3:shape:fill:#ef5350 ;; paint:cage3:text:fill:#454b55
  covers: text:cage # · nova ;; paint:cage3:shape:fill:#8d6e63 ;; paint:cage3:shape:fill:#5d4037
  covers: paint:cage3:shape:fill:#7f1d1d ;; paint:cage3:shape:fill:#f5f3ec ;; paint:cage4:shape:fill:#b9b4a6
  covers: paint:cage4:shape:fill:pattern:mesh ;; paint:cage4:shape:fill:#6b7280 ;; paint:cage4:shape:fill:#15181c
  covers: role:led:cage4 ;; paint:cage4:shape:fill:#9aa1ab ;; paint:cage4:text:fill:#454b55
  covers: text:cage # · echo ;; paint:cage4:shape:fill:#8d6e63 ;; paint:cage4:shape:fill:#5d4037
  covers: paint:cage4:shape:fill:#0d1a24 ;; paint:cage4:shape:fill:#454b55 ;; paint:line2:shape:fill:#15181c
  covers: paint:line2:shape:fill:pattern:belt ;; paint:line2:shape:fill:#42a5f5 ;; paint:line2:text:fill:#f5f3ec
  covers: text:l# my-app-api ;; paint:cage5:shape:fill:#b9b4a6 ;; paint:cage5:shape:fill:pattern:mesh
  covers: paint:cage5:shape:fill:#6b7280 ;; paint:cage5:shape:fill:#15181c ;; role:led:cage5
  covers: paint:cage5:shape:fill:#66bb6a ;; paint:cage5:text:fill:#454b55 ;; text:cage # · temp-#
  covers: paint:cage5:shape:fill:#8d6e63 ;; paint:cage5:shape:fill:#5d4037 ;; paint:cage5:shape:fill:#0d1a24
  covers: paint:cage6:shape:fill:#cbc4b1 ;; paint:cage6:shape:fill:pattern:mesh ;; paint:cage6:shape:fill:#ff7043
  covers: paint:cage6:text:fill:#15181c ;; text:temp bay ;; paint:cage6:text:fill:#454b55
  covers: text:hired for l# · #m ;; font:svg:vt323:3.8px ;; text:leaves after #m idle
  covers: paint:line3:shape:fill:#15181c ;; paint:line3:shape:fill:pattern:belt ;; paint:line3:shape:fill:#b06cff
  covers: paint:line3:text:fill:#f5f3ec ;; text:l# shared-contracts ⇄ ;; paint:line2:shape:fill:#ef5350
  covers: text:blocked ;; paint:line1:shape:fill:#ef5350 ;; text:hotfix
  covers: class:jump ;; paint:line1:shape:fill:#b71c1c ;; paint:line1:text:fill:#15181c
  covers: text:d# ;; role:glyph:line1:d1 ;; class:belt
  covers: paint:line1:shape:fill:#42a5f5 ;; paint:line1:shape:fill:#1565c0 ;; text:t#
  covers: role:glyph:line1:t3 ;; paint:line1:shape:fill:#ff77a8 ;; paint:line1:shape:stroke:#15181c
  covers: paint:line3:shape:fill:#42a5f5 ;; paint:line3:shape:fill:#1565c0 ;; paint:line3:text:fill:#15181c
  covers: text:c# ;; role:glyph:line3:c2 ;; paint:line3:shape:fill:#ff77a8
  covers: paint:line3:shape:stroke:#15181c ;; paint:line2:shape:fill:#b71c1c ;; paint:line2:text:fill:#15181c
  covers: role:glyph:line2:t6 ;; paint:line2:shape:fill:#26c6da ;; paint:line2:shape:stroke:#15181c
  covers: paint:stations:shape:fill:#ffca28 ;; paint:stations:shape:fill:#c79a00 ;; paint:stations:text:fill:#15181c
  covers: role:glyph:stations:t5 ;; paint:line3:shape:fill:#9aa1ab ;; paint:line3:shape:fill:#6b7280
  covers: role:glyph:line3:c1 ;; paint:stations:shape:fill:#455a64 ;; paint:stations:shape:fill:#ffa726
  covers: paint:stations:text:fill:#e65100 ;; text:test ;; paint:stations:shape:fill:#ff7043
  covers: paint:stations:shape:fill:#15181c ;; class:press ;; paint:stations:shape:fill:#ef5350
  covers: role:led:stations ;; paint:stations:shape:fill:#5d4037 ;; paint:stations:shape:fill:#66bb6a
  covers: paint:stations:text:fill:#c79a00 ;; text:qc ;; role:glyph:stations:qc
  covers: paint:stations:shape:fill:#2e7d32 ;; paint:stations:text:fill:#2e7d32 ;; text:merge
  covers: paint:floor:text:fill:#bdb6a2 ;; text:# lines · # factory ;; paint:dispatch:shape:fill:#000000
  covers: class:bob ;; paint:dispatch:shape:fill:#ffffff ;; paint:dispatch:shape:fill:#8d6e63
  covers: paint:dispatch:shape:fill:#4a2f27 ;; paint:dispatch:shape:fill:#f2c79b ;; paint:dispatch:shape:fill:#1f2328
  covers: paint:dispatch:shape:fill:#b5654a ;; paint:dispatch:shape:fill:#d97757 ;; paint:dispatch:shape:fill:#fff59d
  covers: class:typeA ;; paint:dispatch:shape:fill:#3a3f4a ;; paint:dispatch:shape:fill:#5d4037
  covers: paint:dispatch:text:fill:#f5f3ec ;; text:captain ;; font:svg:silkscreen:3.6px
  covers: paint:dispatch:shape:fill:#454b55 ;; paint:cage1:shape:fill:#000000 ;; paint:cage1:shape:fill:#ffca28
  covers: paint:cage1:shape:fill:#ffffff ;; paint:cage1:shape:fill:#c79a00 ;; paint:cage1:shape:fill:#4a2f27
  covers: paint:cage1:shape:fill:#e0a878 ;; paint:cage1:shape:fill:#1f2328 ;; paint:cage1:shape:fill:#b5654a
  covers: paint:cage1:shape:fill:#2fbf71 ;; paint:cage1:shape:fill:#fff59d ;; paint:cage1:shape:fill:#3a3f4a
  covers: paint:cage1:text:fill:#f5f3ec ;; text:byte ;; paint:cage1:shape:fill:#454b55
  covers: paint:cage1:shape:fill:#f5f3ec ;; paint:cage3:shape:fill:#000000 ;; paint:cage3:shape:fill:#ffca28
  covers: paint:cage3:shape:fill:#ffffff ;; paint:cage3:shape:fill:#c79a00 ;; paint:cage3:shape:fill:#1b1730
  covers: paint:cage3:shape:fill:#c68642 ;; paint:cage3:shape:fill:#1f2328 ;; paint:cage3:shape:fill:#b5654a
  covers: paint:cage3:shape:fill:#5ab0ff ;; paint:cage3:shape:fill:#fff59d ;; paint:cage3:shape:fill:#3a3f4a
  covers: paint:cage3:text:fill:#f5f3ec ;; paint:cage3:shape:fill:#454b55 ;; role:bubble
  covers: paint:break:shape:fill:#000000 ;; paint:break:shape:fill:#ffffff ;; paint:break:shape:fill:#c79a00
  covers: paint:break:shape:fill:#9b9b9b ;; paint:break:shape:fill:#f2c79b ;; paint:break:shape:fill:#1f2328
  covers: paint:break:shape:fill:#b5654a ;; paint:break:shape:fill:#b06cff ;; paint:break:shape:fill:#fff59d
  covers: paint:break:shape:fill:#3a3f4a ;; paint:break:shape:fill:#5d4037 ;; paint:break:text:fill:#f5f3ec
  covers: text:echo ;; paint:break:shape:fill:#454b55 ;; class:zz
  covers: paint:break:text:stroke:#15181c ;; text:z ;; role:glyph:break:z
  covers: font:svg:pixelify sans:5px ;; paint:cage5:shape:fill:#000000 ;; paint:cage5:shape:fill:#ff7043
  covers: paint:cage5:shape:fill:#ffffff ;; paint:cage5:shape:fill:#bf360c ;; paint:cage5:shape:fill:#6d4c41
  covers: paint:cage5:shape:fill:#e0a878 ;; paint:cage5:shape:fill:#1f2328 ;; paint:cage5:shape:fill:#b5654a
  covers: paint:cage5:shape:fill:#78909c ;; paint:cage5:shape:fill:#fff59d ;; paint:cage5:shape:fill:#3a3f4a
  covers: paint:cage5:text:fill:#f5f3ec ;; text:temp-# ;; paint:cage5:shape:fill:#454b55
  covers: paint:cage5:shape:fill:#f5f3ec ;; paint:stations:shape:fill:#000000 ;; paint:stations:shape:fill:#8d6e63
  covers: paint:stations:shape:fill:#e2557a ;; paint:stations:shape:fill:#f2c79b ;; paint:stations:shape:fill:#1f2328
  covers: paint:stations:shape:fill:#ff9f43 ;; paint:stations:shape:fill:#fff59d ;; paint:stations:shape:fill:#3a3f4a
  covers: paint:stations:text:fill:#f5f3ec ;; text:pixel ;; paint:stations:shape:fill:#454b55
  covers: text:# ;; shape:floor:rect ;; shape:floor:use#tree
  covers: shape:floor:text ;; shape:dispatch:rect ;; shape:dispatch:text
  covers: shape:break:rect ;; shape:break:text ;; shape:firewall:rect
  covers: shape:firewall:text ;; shape:prrack:rect ;; shape:prrack:text
  covers: shape:dock:rect ;; shape:dock:text ;; shape:dock:use#crate
  covers: shape:cage1:rect ;; shape:cage1:text ;; shape:cage2:rect
  covers: shape:cage2:text ;; shape:line1:rect ;; shape:line1:text
  covers: shape:cage3:rect ;; shape:cage3:text ;; shape:cage4:rect
  covers: shape:cage4:text ;; shape:line2:rect ;; shape:line2:text
  covers: shape:cage5:rect ;; shape:cage5:text ;; shape:cage6:rect
  covers: shape:cage6:text ;; shape:line3:rect ;; shape:line3:text
  covers: shape:stations:rect ;; shape:stations:text ;; shape:dispatch:ellipse
  covers: shape:cage1:ellipse ;; shape:cage3:ellipse ;; shape:break:ellipse
  covers: shape:cage5:ellipse ;; shape:stations:ellipse ;; shape:dom:rect
  covers: shape:dom:section ;; anim:rise ;; anim:jump
  covers: anim:belt ;; anim:press ;; anim:bob
  covers: anim:tA ;; anim:tB ;; anim:zz
  regions: R1-9C1-12

D02 | not-built | Sandbox cages | - | The HQ header: factory switcher, demo chip, cage chip and the nav buttons. The floor owns the header, so the page shows only the logo back to the floor.
  covers: paint:dom:b:color:#ffca28 ;; paint:dom:span:border-top:#15181c ;; paint:dom:span:border-right:#15181c
  covers: paint:dom:span:border-bottom:#15181c ;; paint:dom:span:border-left:#15181c ;; text:demo data
  covers: paint:dom:span:color:#15181c ;; font:dom:pixelify sans:11px ;; text:factory
  covers: paint:dom:span:color:#9aa1ab ;; font:dom:silkscreen:10px ;; text:my-app
  covers: paint:dom:b:color:#f5f3ec ;; text:# lines ;; font:dom:vt323:15px
  covers: paint:dom:span:bg:#ef5350 ;; text:+# elsewhere ;; font:dom:pixelify sans:10px
  covers: text:▾ ;; text:sandbox cages · running ;; paint:dom:span:bg:#66bb6a
  covers: text:+ new order ;; text:setup · # ;; text:preflight · # ✕
  covers: text:action items · # ;; text:boards ;; text:docs · #
  covers: text:prs / mrs · # ;; text:settings ;; text:debug
  covers: font:dom:pixelify sans:15px ;; paint:dom:span:bg:#f5f3ec ;; paint:dom:span:bg:#d97757
  covers: paint:dom:span:bg:#2fbf71 ;; paint:dom:span:bg:#ff9f43 ;; paint:dom:span:bg:#5ab0ff
  covers: paint:dom:span:bg:#b06cff ;; paint:dom:span:bg:#454b55 ;; paint:dom:span:color:#ffca28
  covers: shape:dom:icon ;; shape:dom:b ;; shape:dom:nav

D03 | not-built | Main repo · branch main | - | The Repo target. It is a shell on the host, and a terminal here only ever enters a cage. Not built on purpose (gates.md).
  covers: text:repo

D04 | not-built | Any folder | - | The Any folder target. It is a shell on the host in any directory. Not built on purpose (gates.md). The page says there is no shell on this machine.
  covers: text:any folder…

D05 | changed | in any worker’s folder | Open a shell inside a worker's cage. | The intro and the chips: one chip per running cage, named by worker (and task when a worker has two). The Captain and idle workers have no cage, so no chip, and the chips have no per-worker colour.
  covers: text:open a shell in the repo, in any worker’s folder, or anywhere else. ;; role:aria:group ;; text:open a shell inside a worker's cage.
  covers: text:open a shell in ;; role:aria:presentation ;; shape:dom:fieldset
  covers: shape:dom:legend

D06 | changed | Agents can't see what you type here | The agent in this cage can read what you type | The canvas note would be false: the shell runs in the cage, as the same user as the agent. The page says so, and warns about the login the cage holds.
  covers: text:this is your own shell on this machine. agents can't see what you type here. ;; text:the agent in this cage can read what you type and see here. the cage holds its own login, so do not print secrets. hq keeps no copy of this window; the screen stays in the cage until it stops. ;; text:there is no shell on this machine here, in the repo or in any other folder.

D07 | not-built | Command | - | The separate command box and Run button. The person types into the terminal itself.
  covers: text:command ;; text:run ;; shape:dom:form
  covers: shape:dom:label ;; shape:dom:input

D08 | changed | you@mac my-app % | bash- | The sample transcript. The built screen is a real terminal (xterm) showing the bash of the cage inside tmux, with its input labelled for screen readers.
  covers: role:aria:log ;; text:you@mac my-app % git log --oneline -# ;; font:dom:vt323:20px
  covers: text:a#c#e# merge pr ## landing hero ;; text:#fd#b# merge pr ## navbar + base layout ;; text:#b#e#aa merge pr ## supabase schema
  covers: text:#c#f#d merge pr ## project skeleton ;; text:you@mac my-app % git branch -r | wc -l ;; text:you@mac my-app %
  covers: text:█ ;; text:bash-#.#$ ;; font:dom:vt323:18px

D09 | changed | ~/code/my-app | /work | The where line: the worker and task, and the path inside the cage, never a host path.
  covers: text:main repo · branch main ;; text:~/code/my-app ;; text:nova's cage · task alpha/t#
  covers: text:/work ;; shape:dom:code

D10 | changed | ✕ | Press the logo to go back | The logo goes back to the floor, as on the PRs page, instead of a close button on an overlay.
  covers: text:✕ ;; text:press the logo to go back to the factory floor

D11 | changed | - | Connected | Added: the connection state with the reason a terminal closed and Open again, and the key that leaves the terminal (the shell takes Tab).
  covers: role:aria:status ;; text:connected ;; text:ctrl+shift+enter leaves the terminal.

D12 | changed | - | - | The cursor: the terminal draws and blinks its own, and holds it still with reduced motion.
  covers: class:blink ;; anim:blink ;; anim:blink_block_1

D13 | changed | - | - | Markup and colours: the app stylesheet, shared panel and bundled fonts are used.
  covers: paint:dom:div:bg:#1f2328 ;; paint:dom:div:bg:#15181c@62 ;; paint:dom:header:bg:#1f2328@96
  covers: paint:dom:a:bg:#15181c ;; paint:dom:a:border-top:#454b55 ;; paint:dom:a:border-right:#454b55
  covers: paint:dom:a:border-bottom:#454b55 ;; paint:dom:a:border-left:#454b55 ;; paint:dom:div:bg:#15181c
  covers: paint:dom:div:border-top:#454b55 ;; paint:dom:div:border-right:#454b55 ;; paint:dom:div:border-bottom:#454b55
  covers: paint:dom:div:border-left:#454b55 ;; paint:dom:div:color:#f5f3ec ;; paint:dom:a:bg:#454b55
  covers: paint:dom:a:border-top:#15181c ;; paint:dom:a:border-right:#15181c ;; paint:dom:a:border-bottom:#15181c
  covers: paint:dom:a:border-left:#15181c ;; paint:dom:a:color:#f5f3ec ;; paint:dom:a:bg:#ffca28
  covers: paint:dom:a:color:#15181c ;; paint:dom:section:bg:#2f343b ;; paint:dom:section:border-top:#15181c
  covers: paint:dom:section:border-right:#15181c ;; paint:dom:section:border-bottom:#15181c ;; paint:dom:section:border-left:#15181c
  covers: paint:dom:button:bg:#454b55 ;; paint:dom:button:color:#f5f3ec ;; paint:dom:label:color:#f5f3ec
  covers: paint:dom:input:bg:#15181c ;; paint:dom:input:border-top:#454b55 ;; paint:dom:input:border-right:#454b55
  covers: paint:dom:input:border-bottom:#454b55 ;; paint:dom:input:border-left:#454b55 ;; shape:dom:div
  covers: shape:dom:a ;; shape:dom:span ;; shape:dom:button
  covers: boxes:ORDER ;; boxes:CODE ;; boxes:QC
  covers: paint:dom:header:bg:#2f343b ;; paint:dom:a:color:#ffca28 ;; paint:dom:main:bg:#2f343b
  covers: paint:dom:main:border-top:#15181c ;; paint:dom:main:border-right:#15181c ;; paint:dom:main:border-bottom:#15181c
  covers: paint:dom:main:border-left:#15181c ;; paint:dom:legend:color:#f5f3ec ;; paint:dom:code:color:#c9cdd4
  covers: paint:dom:div:bg:#000000 ;; paint:dom:p:color:#c9cdd4 ;; shape:dom:main
  covers: shape:dom:p

D14 | fixed | TERMINAL | - | The heading, the row of targets with the picked one in yellow, and the dark screen with its pale text.

