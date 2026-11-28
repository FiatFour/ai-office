# Settings artboard versus the built screen

The format is that of `docs/review/P1-3-canvas-differences.md`. `node src/e2e/settings.mjs` checks this list against the inventories of both renders. The artboard shows the Team section, which is not in v1. It is compared for the shell: title bar and section nav.

D01 | not-built | SHIPPING | - | The factory floor drawn behind the dialog. `#/settings` is a page on a plain background, like the other screens. On the floor the same body is a drawer over the dimmed floor.
  covers: anim:belt ;; anim:blink ;; anim:bob
  covers: anim:jump ;; anim:press ;; anim:rise
  covers: anim:tA ;; anim:tB ;; anim:zz
  covers: class:belt ;; class:blink ;; class:bob
  covers: class:jump ;; class:press ;; class:rise
  covers: class:typeA ;; class:zz ;; font:svg:pixelify sans:4px
  covers: font:svg:pixelify sans:5px ;; font:svg:silkscreen:2.8px ;; font:svg:silkscreen:3.2px
  covers: font:svg:silkscreen:3.4px ;; font:svg:silkscreen:3.6px ;; font:svg:silkscreen:3px
  covers: font:svg:silkscreen:4px ;; font:svg:silkscreen:6px ;; font:svg:vt323:3.6px
  covers: font:svg:vt323:3.8px ;; font:svg:vt323:4px ;; paint:break:shape:fill:#000000
  covers: paint:break:shape:fill:#00796b ;; paint:break:shape:fill:#15181c ;; paint:break:shape:fill:#1f2328
  covers: paint:break:shape:fill:#26a69a ;; paint:break:shape:fill:#3a3f4a ;; paint:break:shape:fill:#454b55
  covers: paint:break:shape:fill:#5d4037 ;; paint:break:shape:fill:#66bb6a ;; paint:break:shape:fill:#6b7280
  covers: paint:break:shape:fill:#90caf9 ;; paint:break:shape:fill:#9aa1ab ;; paint:break:shape:fill:#9b9b9b
  covers: paint:break:shape:fill:#b06cff ;; paint:break:shape:fill:#b5654a ;; paint:break:shape:fill:#c62828
  covers: paint:break:shape:fill:#c79a00 ;; paint:break:shape:fill:#e8d9c4 ;; paint:break:shape:fill:#f2c79b
  covers: paint:break:shape:fill:#ffca28 ;; paint:break:shape:fill:#fff59d ;; paint:break:shape:fill:#ffffff
  covers: paint:break:text:fill:#5d4037 ;; paint:break:text:fill:#f5f3ec ;; paint:break:text:stroke:#15181c
  covers: paint:cage1:shape:fill:#000000 ;; paint:cage1:shape:fill:#0d1a24 ;; paint:cage1:shape:fill:#15181c
  covers: paint:cage1:shape:fill:#1f2328 ;; paint:cage1:shape:fill:#2fbf71 ;; paint:cage1:shape:fill:#3a3f4a
  covers: paint:cage1:shape:fill:#454b55 ;; paint:cage1:shape:fill:#4a2f27 ;; paint:cage1:shape:fill:#5d4037
  covers: paint:cage1:shape:fill:#66bb6a ;; paint:cage1:shape:fill:#6b7280 ;; paint:cage1:shape:fill:#8d6e63
  covers: paint:cage1:shape:fill:#b5654a ;; paint:cage1:shape:fill:#b9b4a6 ;; paint:cage1:shape:fill:#c79a00
  covers: paint:cage1:shape:fill:#e0a878 ;; paint:cage1:shape:fill:#f5f3ec ;; paint:cage1:shape:fill:#ffca28
  covers: paint:cage1:shape:fill:#fff59d ;; paint:cage1:shape:fill:#ffffff ;; paint:cage1:shape:fill:pattern:mesh
  covers: paint:cage1:text:fill:#454b55 ;; paint:cage1:text:fill:#f5f3ec ;; paint:cage2:shape:fill:#0d1a24
  covers: paint:cage2:shape:fill:#15181c ;; paint:cage2:shape:fill:#454b55 ;; paint:cage2:shape:fill:#5d4037
  covers: paint:cage2:shape:fill:#6b7280 ;; paint:cage2:shape:fill:#8d6e63 ;; paint:cage2:shape:fill:#b9b4a6
  covers: paint:cage2:shape:fill:#ffca28 ;; paint:cage2:shape:fill:pattern:mesh ;; paint:cage2:text:fill:#454b55
  covers: paint:cage3:shape:fill:#000000 ;; paint:cage3:shape:fill:#15181c ;; paint:cage3:shape:fill:#1b1730
  covers: paint:cage3:shape:fill:#1f2328 ;; paint:cage3:shape:fill:#3a3f4a ;; paint:cage3:shape:fill:#454b55
  covers: paint:cage3:shape:fill:#5ab0ff ;; paint:cage3:shape:fill:#5d4037 ;; paint:cage3:shape:fill:#6b7280
  covers: paint:cage3:shape:fill:#7f1d1d ;; paint:cage3:shape:fill:#8d6e63 ;; paint:cage3:shape:fill:#b5654a
  covers: paint:cage3:shape:fill:#b9b4a6 ;; paint:cage3:shape:fill:#c68642 ;; paint:cage3:shape:fill:#c79a00
  covers: paint:cage3:shape:fill:#ef5350 ;; paint:cage3:shape:fill:#f5f3ec ;; paint:cage3:shape:fill:#ffca28
  covers: paint:cage3:shape:fill:#fff59d ;; paint:cage3:shape:fill:#ffffff ;; paint:cage3:shape:fill:pattern:mesh
  covers: paint:cage3:text:fill:#454b55 ;; paint:cage3:text:fill:#f5f3ec ;; paint:cage4:shape:fill:#0d1a24
  covers: paint:cage4:shape:fill:#15181c ;; paint:cage4:shape:fill:#454b55 ;; paint:cage4:shape:fill:#5d4037
  covers: paint:cage4:shape:fill:#6b7280 ;; paint:cage4:shape:fill:#8d6e63 ;; paint:cage4:shape:fill:#9aa1ab
  covers: paint:cage4:shape:fill:#b9b4a6 ;; paint:cage4:shape:fill:pattern:mesh ;; paint:cage4:text:fill:#454b55
  covers: paint:cage5:shape:fill:#000000 ;; paint:cage5:shape:fill:#0d1a24 ;; paint:cage5:shape:fill:#15181c
  covers: paint:cage5:shape:fill:#1f2328 ;; paint:cage5:shape:fill:#3a3f4a ;; paint:cage5:shape:fill:#454b55
  covers: paint:cage5:shape:fill:#5d4037 ;; paint:cage5:shape:fill:#66bb6a ;; paint:cage5:shape:fill:#6b7280
  covers: paint:cage5:shape:fill:#6d4c41 ;; paint:cage5:shape:fill:#78909c ;; paint:cage5:shape:fill:#8d6e63
  covers: paint:cage5:shape:fill:#b5654a ;; paint:cage5:shape:fill:#b9b4a6 ;; paint:cage5:shape:fill:#bf360c
  covers: paint:cage5:shape:fill:#e0a878 ;; paint:cage5:shape:fill:#f5f3ec ;; paint:cage5:shape:fill:#ff7043
  covers: paint:cage5:shape:fill:#fff59d ;; paint:cage5:shape:fill:#ffffff ;; paint:cage5:shape:fill:pattern:mesh
  covers: paint:cage5:text:fill:#454b55 ;; paint:cage5:text:fill:#f5f3ec ;; paint:cage6:shape:fill:#cbc4b1
  covers: paint:cage6:shape:fill:#ff7043 ;; paint:cage6:shape:fill:pattern:mesh ;; paint:cage6:text:fill:#15181c
  covers: paint:cage6:text:fill:#454b55 ;; paint:dispatch:shape:fill:#000000 ;; paint:dispatch:shape:fill:#0d1a24
  covers: paint:dispatch:shape:fill:#15181c ;; paint:dispatch:shape:fill:#1f2328 ;; paint:dispatch:shape:fill:#3a3f4a
  covers: paint:dispatch:shape:fill:#42a5f5 ;; paint:dispatch:shape:fill:#454b55 ;; paint:dispatch:shape:fill:#455a64
  covers: paint:dispatch:shape:fill:#4a2f27 ;; paint:dispatch:shape:fill:#546e7a ;; paint:dispatch:shape:fill:#5d4037
  covers: paint:dispatch:shape:fill:#66bb6a ;; paint:dispatch:shape:fill:#78909c ;; paint:dispatch:shape:fill:#8d6e63
  covers: paint:dispatch:shape:fill:#9aa1ab ;; paint:dispatch:shape:fill:#b5654a ;; paint:dispatch:shape:fill:#cfe6f2
  covers: paint:dispatch:shape:fill:#d97757 ;; paint:dispatch:shape:fill:#ef5350 ;; paint:dispatch:shape:fill:#f2c79b
  covers: paint:dispatch:shape:fill:#f5f3ec ;; paint:dispatch:shape:fill:#ffca28 ;; paint:dispatch:shape:fill:#fff59d
  covers: paint:dispatch:shape:fill:#ffffff ;; paint:dispatch:shape:fill:pattern:mesh ;; paint:dispatch:text:fill:#455a64
  covers: paint:dispatch:text:fill:#c62828 ;; paint:dispatch:text:fill:#f5f3ec ;; paint:dock:shape:fill:#000000
  covers: paint:dock:shape:fill:#15181c ;; paint:dock:shape:fill:#1565c0 ;; paint:dock:shape:fill:#26c6da
  covers: paint:dock:shape:fill:#6b7280 ;; paint:dock:shape:fill:#90caf9 ;; paint:dock:shape:fill:#9aa1ab
  covers: paint:dock:shape:fill:#b9b4a6 ;; paint:dock:shape:fill:#cbc4b1 ;; paint:dock:shape:fill:#eceff1
  covers: paint:dock:shape:fill:#ff77a8 ;; paint:dock:shape:fill:pattern:haz ;; paint:dock:shape:fill:pattern:roof
  covers: paint:dock:shape:stroke:#15181c ;; paint:dock:shape:stroke:#9aa1ab ;; paint:dock:text:fill:#15181c
  covers: paint:dock:text:fill:#454b55 ;; paint:firewall:shape:fill:#15181c ;; paint:firewall:shape:fill:#3a2a2e
  covers: paint:firewall:shape:fill:#454b55 ;; paint:firewall:shape:fill:#66bb6a ;; paint:firewall:shape:fill:#ef5350
  covers: paint:firewall:shape:fill:#f5f3ec ;; paint:firewall:shape:fill:#ff5252 ;; paint:firewall:text:fill:#15181c
  covers: paint:firewall:text:fill:#ef5350 ;; paint:firewall:text:fill:#ffb3b3 ;; paint:floor:shape:fill:#000000
  covers: paint:floor:shape:fill:#15181c ;; paint:floor:shape:fill:#6b7078 ;; paint:floor:shape:fill:#ffca28
  covers: paint:floor:shape:fill:pattern:floor ;; paint:floor:shape:fill:pattern:grass ;; paint:floor:shape:fill:pattern:roof
  covers: paint:floor:shape:fill:pattern:yard ;; paint:floor:text:fill:#15181c ;; paint:floor:text:fill:#bdb6a2
  covers: paint:line1:shape:fill:#15181c ;; paint:line1:shape:fill:#1565c0 ;; paint:line1:shape:fill:#42a5f5
  covers: paint:line1:shape:fill:#b71c1c ;; paint:line1:shape:fill:#ef5350 ;; paint:line1:shape:fill:#ff77a8
  covers: paint:line1:shape:fill:#ffca28 ;; paint:line1:shape:fill:pattern:belt ;; paint:line1:shape:stroke:#15181c
  covers: paint:line1:text:fill:#15181c ;; paint:line1:text:fill:#f5f3ec ;; paint:line2:shape:fill:#15181c
  covers: paint:line2:shape:fill:#26c6da ;; paint:line2:shape:fill:#42a5f5 ;; paint:line2:shape:fill:#b71c1c
  covers: paint:line2:shape:fill:#ef5350 ;; paint:line2:shape:fill:pattern:belt ;; paint:line2:shape:stroke:#15181c
  covers: paint:line2:text:fill:#15181c ;; paint:line2:text:fill:#f5f3ec ;; paint:line3:shape:fill:#15181c
  covers: paint:line3:shape:fill:#1565c0 ;; paint:line3:shape:fill:#42a5f5 ;; paint:line3:shape:fill:#6b7280
  covers: paint:line3:shape:fill:#9aa1ab ;; paint:line3:shape:fill:#b06cff ;; paint:line3:shape:fill:#ff77a8
  covers: paint:line3:shape:fill:pattern:belt ;; paint:line3:shape:stroke:#15181c ;; paint:line3:text:fill:#15181c
  covers: paint:line3:text:fill:#f5f3ec ;; paint:prrack:shape:fill:#66bb6a ;; paint:prrack:shape:fill:#9aa1ab
  covers: paint:prrack:shape:fill:#cbc4b1 ;; paint:prrack:shape:fill:#e65100 ;; paint:prrack:shape:fill:#ffca28
  covers: paint:prrack:text:fill:#15181c ;; paint:prrack:text:fill:#454b55 ;; paint:prrack:text:fill:#66bb6a
  covers: paint:prrack:text:stroke:#15181c ;; paint:stations:shape:fill:#000000 ;; paint:stations:shape:fill:#15181c
  covers: paint:stations:shape:fill:#1f2328 ;; paint:stations:shape:fill:#2e7d32 ;; paint:stations:shape:fill:#3a3f4a
  covers: paint:stations:shape:fill:#454b55 ;; paint:stations:shape:fill:#455a64 ;; paint:stations:shape:fill:#5d4037
  covers: paint:stations:shape:fill:#66bb6a ;; paint:stations:shape:fill:#8d6e63 ;; paint:stations:shape:fill:#c79a00
  covers: paint:stations:shape:fill:#e2557a ;; paint:stations:shape:fill:#ef5350 ;; paint:stations:shape:fill:#f2c79b
  covers: paint:stations:shape:fill:#ff7043 ;; paint:stations:shape:fill:#ff9f43 ;; paint:stations:shape:fill:#ffa726
  covers: paint:stations:shape:fill:#ffca28 ;; paint:stations:shape:fill:#fff59d ;; paint:stations:text:fill:#15181c
  covers: paint:stations:text:fill:#2e7d32 ;; paint:stations:text:fill:#c79a00 ;; paint:stations:text:fill:#e65100
  covers: paint:stations:text:fill:#f5f3ec ;; role:bubble ;; role:glyph:break:z
  covers: role:glyph:line1:d1 ;; role:glyph:line1:t3 ;; role:glyph:line2:t6
  covers: role:glyph:line3:c1 ;; role:glyph:line3:c2 ;; role:glyph:stations:qc
  covers: role:glyph:stations:t5 ;; role:laser:firewall ;; role:laser:floor
  covers: role:led:break ;; role:led:cage1 ;; role:led:cage2
  covers: role:led:cage3 ;; role:led:cage4 ;; role:led:cage5
  covers: role:led:dispatch ;; role:led:firewall ;; role:led:stations
  covers: role:stripe:dock ;; shape:break:ellipse ;; shape:break:rect
  covers: shape:break:text ;; shape:cage1:ellipse ;; shape:cage1:rect
  covers: shape:cage1:text ;; shape:cage2:rect ;; shape:cage2:text
  covers: shape:cage3:ellipse ;; shape:cage3:rect ;; shape:cage3:text
  covers: shape:cage4:rect ;; shape:cage4:text ;; shape:cage5:ellipse
  covers: shape:cage5:rect ;; shape:cage5:text ;; shape:cage6:rect
  covers: shape:cage6:text ;; shape:dispatch:ellipse ;; shape:dispatch:rect
  covers: shape:dispatch:text ;; shape:dock:rect ;; shape:dock:text
  covers: shape:dock:use#crate ;; shape:firewall:rect ;; shape:firewall:text
  covers: shape:floor:rect ;; shape:floor:text ;; shape:floor:use#tree
  covers: shape:line1:rect ;; shape:line1:text ;; shape:line2:rect
  covers: shape:line2:text ;; shape:line3:rect ;; shape:line3:text
  covers: shape:prrack:rect ;; shape:prrack:text ;; shape:stations:ellipse
  covers: shape:stations:rect ;; shape:stations:text ;; text:# / # loaded
  covers: text:# blocked · # allowed ;; text:# lines · # factory ;; text:##
  covers: text:+# xp ;; text:agent works · # ;; text:blocked
  covers: text:break +energy ;; text:byte ;; text:c#
  covers: text:cage # · byte ;; text:cage # · echo ;; text:cage # · nova
  covers: text:cage # · pixel ;; text:cage # · temp-# ;; text:captain
  covers: text:d# ;; text:dispatch ;; text:echo
  covers: text:firewall ;; text:git ;; text:hired for l# · #m
  covers: text:hotfix ;; text:l# my-app-api ;; text:l# my-app-web
  covers: text:l# shared-contracts ⇄ ;; text:leaves after #m idle ;; text:merge
  covers: text:nova ;; text:npm ;; text:orders
  covers: text:pixel ;; text:pr rack ;; text:qc
  covers: text:s-# sign-in · l#+l# ;; text:s-# webhook · l# ;; text:shipments
  covers: text:shipping ;; text:t# ;; text:temp bay
  covers: text:temp-# ;; text:test ;; text:truck waits for all prs
  covers: text:v#.# ;; text:z
  regions: R1-9C1-12
D02 | not-built | Demo data | - | The HQ header: demo chip, factory switcher, cage chip and the nav buttons. The floor owns the header.
  covers: role:icon ;; shape:dom:header ;; shape:dom:icon
  covers: text:# ;; text:# lines ;; text:+ new order
  covers: text:+# elsewhere ;; text:action items · # ;; text:agent works
  covers: text:boards ;; text:debug ;; text:demo data
  covers: text:docs · # ;; text:factory ;; text:my-app
  covers: text:preflight · # ✕ ;; text:prs / mrs · # ;; text:sandbox cages · running
  covers: text:setup · # ;; text:terminal ;; text:▾
D03 | not-built | Skill store | - | The nav entries Team, Stack, MCP and Boards, which are not in v1, and the one-line hints of the other sections.
  covers: text:engine, firewall, secrets ;; text:factory and hq ;; text:mcp
  covers: text:production boards ;; text:qc, merge, deploy ;; text:repos in this factory
  covers: text:servers per worker ;; text:skill store ;; text:stack
  covers: text:team ;; text:workers, roles, cages
D04 | changed | - | Not built yet | Sandbox, Workflow and Lines are listed as not built yet, dashed and not links, until their tickets land.
  covers: text:not built yet
D05 | not-built | HIRING POLICY | - | The Team section: hiring policy, rules for temps, crew cards and their controls. Hiring is not in v1.
  covers: role:aria:radio ;; role:aria:radiogroup ;; shape:dom:article
  covers: shape:dom:input ;; shape:dom:label ;; text:+
  covers: text:+ hire a worker ;; text:ask me ;; text:ask me when
  covers: text:auto ;; text:cage # · l# · firewall on ;; text:cage = its own sandbox with a copy of the repo, behind the firewall. floor = runs straight on your computer; use it only when sandboxes can't run here.
  covers: text:cage size ;; text:captain hires temps on its own, within the cage quota and machine budget. ;; text:crew · # / # cages
  covers: text:dispatch office · firewall on ;; text:hiring policy ;; text:keep on team
  covers: text:let go after idle ;; text:manual ;; text:max temp workers
  covers: text:model ;; text:name ;; text:recommended
  covers: text:remove ;; text:role ;; text:runs on
  covers: text:temp workers run on ;; text:temp · hired #m ago for l# · leaves after # min idle ;; text:temps are built from the line's template: its skills, its docs, a medium cage. they never go past the factory's cage quota or the machine budget.
  covers: text:when boxes pile up, captain asks you in action items before hiring a temp. ;; text:where it works ;; text:who works in the factory, how new workers get hired, what they run on, and whether they work inside a cage or out on the floor.
  covers: text:you hire every worker yourself. extra boxes wait on the belt. ;; text:· team ;; text:−
  covers: text:▢ floor · local ;; text:▣ cage · sandbox ;; text:⚠ no firewall · full access to your machine and home folder
D06 | changed | · Team | · Project | The shell opens on Project, the one section built, so the title and the content are those of Project.
  covers: text:agent language ;; text:en ;; text:language
  covers: text:menus, buttons and messages. saved for you on this computer, for every factory. ;; text:nova wants to reach api.stripe.com from its sandbox ;; text:preflight: # items to fix before you start
  covers: text:preview · technical words stay in english ;; text:saved for you. agents do not read this setting yet. ;; text:screen language
  covers: text:th ;; text:the language for work orders, pr / mr titles and bodies, and review comments. keep english if your team reads the prs. ;; text:waiting for you to merge pr ##
  covers: text:your language settings on this computer. ;; text:· project
D11 | changed | - | - | The language control is two pressed buttons in a fieldset, not a radio group, so it needs no arrow-key handling. The dialog role is on the floor drawer, not on the page.
  covers: role:aria:dialog ;; shape:dom:fieldset ;; shape:dom:legend
D12 | changed | - | - | Markup and colours: the app stylesheet and shared panel are used, with its own spacing and hint colour.
  covers: boxes:CODE ;; boxes:ORDER ;; boxes:QC
  covers: font:dom:pixelify sans:10px ;; font:dom:pixelify sans:13px ;; font:dom:pixelify sans:16px
  covers: font:dom:press start 2p:11px ;; font:dom:silkscreen:10px ;; font:dom:silkscreen:13px
  covers: font:dom:silkscreen:17px ;; font:dom:vt323:14px ;; font:dom:vt323:15px
  covers: paint:dom:a:bg:#15181c ;; paint:dom:a:bg:#2f343b ;; paint:dom:a:border-bottom:#454b55
  covers: paint:dom:a:border-left:#454b55 ;; paint:dom:a:border-right:#454b55 ;; paint:dom:a:border-top:#454b55
  covers: paint:dom:a:color:#15181c ;; paint:dom:article:bg:#23272d ;; paint:dom:article:border-bottom:#15181c
  covers: paint:dom:article:border-left:#15181c ;; paint:dom:article:border-right:#15181c ;; paint:dom:article:border-top:#15181c
  covers: paint:dom:b:color:#66bb6a ;; paint:dom:b:color:#9aa1ab ;; paint:dom:b:color:#c9cdd4
  covers: paint:dom:b:color:#ffca28 ;; paint:dom:button:bg:#23272d ;; paint:dom:button:bg:#2f343b
  covers: paint:dom:button:bg:#66bb6a ;; paint:dom:button:bg:#ffa726 ;; paint:dom:button:border-bottom:#15181c
  covers: paint:dom:button:border-bottom:#454b55 ;; paint:dom:button:border-bottom:#ffca28 ;; paint:dom:button:border-left:#15181c
  covers: paint:dom:button:border-left:#454b55 ;; paint:dom:button:border-left:#ffca28 ;; paint:dom:button:border-right:#15181c
  covers: paint:dom:button:border-right:#454b55 ;; paint:dom:button:border-right:#ffca28 ;; paint:dom:button:border-top:#15181c
  covers: paint:dom:button:border-top:#454b55 ;; paint:dom:button:border-top:#ffca28 ;; paint:dom:button:color:#ff8a80
  covers: paint:dom:div:bg:#15181c@70 ;; paint:dom:div:bg:#1f2328 ;; paint:dom:div:color:#f5f3ec
  covers: paint:dom:fieldset:border-bottom:#15181c ;; paint:dom:fieldset:border-left:#15181c ;; paint:dom:fieldset:border-right:#15181c
  covers: paint:dom:fieldset:border-top:#15181c ;; paint:dom:h2:color:#ffa726 ;; paint:dom:header:bg:#1f2328@96
  covers: paint:dom:header:border-bottom:#15181c ;; paint:dom:header:border-left:#15181c ;; paint:dom:header:border-right:#15181c
  covers: paint:dom:header:border-top:#15181c ;; paint:dom:input:bg:#15181c ;; paint:dom:input:border-bottom:#454b55
  covers: paint:dom:input:border-left:#454b55 ;; paint:dom:input:border-right:#454b55 ;; paint:dom:input:border-top:#454b55
  covers: paint:dom:label:color:#9aa1ab ;; paint:dom:label:color:#c9cdd4 ;; paint:dom:legend:color:#f5f3ec
  covers: paint:dom:nav:border-right:#15181c ;; paint:dom:p:color:#9aa1ab ;; paint:dom:span:bg:#15181c
  covers: paint:dom:span:bg:#2f343b ;; paint:dom:span:bg:#66bb6a ;; paint:dom:span:bg:#ef5350
  covers: paint:dom:span:bg:#ff7043 ;; paint:dom:span:bg:#ffca28 ;; paint:dom:span:bg:#ffe0b2
  covers: paint:dom:span:border-bottom:#454b55 ;; paint:dom:span:border-left:#454b55 ;; paint:dom:span:border-right:#454b55
  covers: paint:dom:span:border-top:#454b55 ;; paint:dom:span:color:#1f2328 ;; paint:dom:span:color:#454b55
  covers: paint:dom:span:color:#9aa1ab ;; paint:dom:span:color:#ffa726 ;; shape:dom:a
  covers: shape:dom:b ;; shape:dom:button ;; shape:dom:div
  covers: shape:dom:h2 ;; shape:dom:main ;; shape:dom:nav
  covers: shape:dom:p ;; shape:dom:rect ;; shape:dom:span
D13 | fixed | Changes apply right away | - | The header line of the dialog, with the hazard stripe, the yellow title and the close control.
  covers: text:changes apply right away.
