# ActionItems artboard versus the built screen

The format is that of `docs/review/P1-3-canvas-differences.md`. `node src/e2e/action-items.mjs` checks this list against the inventories of both renders. The built screen shows the scripted factory with a READY PR, a paused worker, one website Allow can open and one it cannot.

D01 | not-built | AGENT WORKS | - | The factory floor and its HUD behind the panel. The built page at #/action-items stands alone, as the PRs and merge brief pages do. Opened from the floor, the same list is the drawer over the dimmed floor.
  covers: anim:belt ;; anim:blink ;; anim:bob
  covers: anim:jump ;; anim:press ;; anim:rise
  covers: anim:tA ;; anim:tB ;; anim:zz
  covers: class:belt ;; class:blink ;; class:bob
  covers: class:jump ;; class:press ;; class:rise
  covers: class:typeA ;; class:zz ;; font:dom:pixelify sans:10px
  covers: font:dom:pixelify sans:11px ;; font:dom:pixelify sans:15px ;; font:dom:silkscreen:10px
  covers: font:dom:silkscreen:17px ;; font:dom:vt323:15px ;; font:svg:pixelify sans:4px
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
  covers: paint:dock:text:fill:#454b55 ;; paint:dom:a:bg:#15181c ;; paint:dom:a:bg:#454b55
  covers: paint:dom:a:border-bottom:#454b55 ;; paint:dom:a:border-left:#454b55 ;; paint:dom:a:border-right:#454b55
  covers: paint:dom:a:border-top:#454b55 ;; paint:dom:a:color:#f5f3ec ;; paint:dom:b:color:#f5f3ec
  covers: paint:dom:b:color:#ffca28 ;; paint:dom:div:bg:#15181c ;; paint:dom:div:bg:#15181c@62
  covers: paint:dom:div:bg:#1f2328 ;; paint:dom:div:bg:#42a5f5 ;; paint:dom:div:bg:#66bb6a
  covers: paint:dom:div:bg:#ff7043 ;; paint:dom:div:bg:#ffa726 ;; paint:dom:div:bg:#ffca28
  covers: paint:dom:div:border-bottom:#454b55 ;; paint:dom:div:border-left:#454b55 ;; paint:dom:div:border-right:#15181c
  covers: paint:dom:div:border-right:#454b55 ;; paint:dom:div:border-top:#454b55 ;; paint:dom:div:color:#f5f3ec
  covers: paint:dom:dt:color:#6b7280 ;; paint:dom:span:bg:#2f343b ;; paint:dom:span:bg:#42a5f5
  covers: paint:dom:span:bg:#ef5350 ;; paint:dom:span:bg:#ffca28 ;; paint:dom:span:color:#454b55
  covers: paint:dom:span:color:#6b7280 ;; paint:dom:span:color:#9aa1ab ;; paint:dom:span:color:#c9cdd4
  covers: paint:dom:span:color:#f5f3ec ;; paint:firewall:shape:fill:#15181c ;; paint:firewall:shape:fill:#3a2a2e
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
  covers: role:glyph:stations:t5 ;; role:icon ;; role:laser:firewall
  covers: role:laser:floor ;; role:led:break ;; role:led:cage1
  covers: role:led:cage2 ;; role:led:cage3 ;; role:led:cage4
  covers: role:led:cage5 ;; role:led:dispatch ;; role:led:firewall
  covers: role:led:stations ;; role:stripe:dock ;; shape:break:ellipse
  covers: shape:break:rect ;; shape:break:text ;; shape:cage1:ellipse
  covers: shape:cage1:rect ;; shape:cage1:text ;; shape:cage2:rect
  covers: shape:cage2:text ;; shape:cage3:ellipse ;; shape:cage3:rect
  covers: shape:cage3:text ;; shape:cage4:rect ;; shape:cage4:text
  covers: shape:cage5:ellipse ;; shape:cage5:rect ;; shape:cage5:text
  covers: shape:cage6:rect ;; shape:cage6:text ;; shape:dispatch:ellipse
  covers: shape:dispatch:rect ;; shape:dispatch:text ;; shape:dock:rect
  covers: shape:dock:text ;; shape:dock:use#crate ;; shape:dom:icon
  covers: shape:dom:rect ;; shape:firewall:rect ;; shape:firewall:text
  covers: shape:floor:rect ;; shape:floor:text ;; shape:floor:use#tree
  covers: shape:line1:rect ;; shape:line1:text ;; shape:line2:rect
  covers: shape:line2:text ;; shape:line3:rect ;; shape:line3:text
  covers: shape:prrack:rect ;; shape:prrack:text ;; shape:stations:ellipse
  covers: shape:stations:rect ;; shape:stations:text ;; text:#
  covers: text:# / # loaded ;; text:# blocked · # allowed ;; text:# lines
  covers: text:# lines · # factory ;; text:+ new order ;; text:+# elsewhere
  covers: text:+# xp ;; text:action items · # ;; text:agent works
  covers: text:agent works · # ;; text:blocked ;; text:boards
  covers: text:break +energy ;; text:c# ;; text:cage # · byte
  covers: text:cage # · echo ;; text:cage # · nova ;; text:cage # · pixel
  covers: text:d# ;; text:debug ;; text:demo data
  covers: text:dispatch ;; text:docs · # ;; text:echo
  covers: text:factory ;; text:firewall ;; text:git
  covers: text:hotfix ;; text:l# my-app-api ;; text:l# my-app-web
  covers: text:l# shared-contracts ⇄ ;; text:leaves after #m idle ;; text:merge
  covers: text:my-app ;; text:npm ;; text:orders
  covers: text:pixel ;; text:pr rack ;; text:preflight · # ✕
  covers: text:prs / mrs · # ;; text:qc ;; text:s-# sign-in · l#+l#
  covers: text:s-# webhook · l# ;; text:sandbox cages · running ;; text:settings
  covers: text:setup · # ;; text:shipments ;; text:shipping
  covers: text:t# ;; text:terminal ;; text:test
  covers: text:truck waits for all prs ;; text:v#.# ;; text:z
  covers: text:▾ ;; boxes:CODE ;; boxes:ORDER
  covers: boxes:QC
  regions: R1-9C1-12
D02 | not-built | Hire temp worker | - | Hiring tickets and the Hiring filter. HQ hires no temps.
  covers: text:cage # · temp-# ;; text:hire ;; text:hire temp worker
  covers: text:hired for l# · #m ;; text:hiring · # ;; text:l# my-app-api has # boxes waiting for # min and nova is blocked. hire # temp worker (claude code, medium cage, l# skills and docs)? it leaves after # min idle.
  covers: text:temp bay ;; text:temp-#
D03 | not-built | Save key | - | The API key ticket with its password field. HQ cannot ask for a secret yet, so the API keys filter stays at 0.
  covers: paint:dom:input:bg:#ffffff ;; paint:dom:input:border-bottom:#15181c ;; paint:dom:input:border-left:#15181c
  covers: paint:dom:input:border-right:#15181c ;; paint:dom:input:border-top:#15181c ;; paint:dom:label:color:#454b55
  covers: shape:dom:input ;; shape:dom:label ;; text:api key
  covers: text:needs clerk_secret_key to run the sign-in tests. ;; text:save key ;; text:value for clerk_secret_key · saved as a sandbox secret, never shown to the agent
D04 | not-built | Cookies only | - | A decision with named answers. The Captain files no decision yet. The built DECISION tickets are the alerts, round limits, failed jobs and closed PRs HQ already raises.
  covers: text:cookies only ;; text:decision ;; text:store user sessions in supabase, or in signed cookies only?
  covers: text:supabase
D05 | not-built | to read the billing spec | - | Why a worker wants a site. The proxy knows the host and port only.
  covers: text:wants to reach api.stripe.com:# to test the checkout webhook. ;; text:wants to reach docs.clerk.com:# to read the clerk docs. ;; text:wants to reach mcp.notion.com:# to read the billing spec.
D06 | not-built | Cage 3 | - | The cage number, the worker portrait and the age of a ticket. An action item carries no time.
  covers: text:## ;; text:#m ;; text:#s
  covers: text:byte ;; text:captain ;; text:from · cage #
  covers: text:from · dispatch ;; text:from · qc gate
D07 | not-built | Later | - | Later and Not now. Only a website can be set aside, because HQ keeps no snooze for the other kinds.
  covers: text:later ;; text:not now
D08 | not-built | Allow, decide or add a key | - | The footer line that counts what was handled this shift. HQ keeps no such count.
  covers: text:allow, decide or add a key and the agent picks it up right away.
D09 | changed | Wants to reach | from its sandbox | A website ticket names the host, the port and how many tries were blocked.
  covers: text:from ;; text:wants to reach api.stripe.com:# from its sandbox. ;; text:wants to reach fronted.example:# from its sandbox.
D10 | changed | ACTION ITEMS | blocked try | No canvas equivalent. A PAUSED ticket with Resume and the last blocked attempt, listed first.
  covers: text:# blocked try ;; text:bash (cat .env) ;; text:last blocked:
  covers: text:nova is paused after repeated blocked attempts. it starts no new job until you resume it. ;; text:nova is paused. allow does not resume it. ;; text:paused
  covers: text:resume
D11 | changed | Allow site | No Allow | A site with a denial that no Allow can fix draws Dismiss only and says why (ADR 0004). The website ticket of a paused worker says Allow does not resume it.
  covers: paint:dom:p:color:#8a1c19 ;; text:no allow: at least one try was not a plain unlisted website, for example a tls name that differs from the host.
D12 | changed | ready to merge | Ready to merge | The short brief shows what HQ read from the host: risk, files and lines, check names, approvals and rounds, and the named steps. It shows no test count and no external review tool.
  covers: text:# files · pricing page, plan card, # tests ;; text:# pass · build ok ;; text:check
  covers: text:echo (peer) ✓ round # · coderabbit ✓ ;; text:low · ui only, no api or data changes ;; text:nothing needed
  covers: text:open /pricing, toggle monthly and yearly ;; text:pr ## pricing page is ready to merge. here is the brief: ;; text:tests
  covers: paint:dom:dt:color:#565d68 ;; text:# files · +# −# ;; text:checks
  covers: text:ci ;; text:how to check ;; text:no manual check was named
  covers: text:no step was named ;; text:ready to merge alpha/t#. merge it on the host. hq never merges. ;; text:the work order sets no risk level
  covers: text:vega ✓ · # rounds
D13 | changed | Open the merge brief | Open on the host | The ready ticket links to the merge brief page and to the posted comment on the host, with no Later button.
  covers: paint:dom:a:bg:#e3e6ea ;; paint:dom:a:color:#1f2328 ;; text:open on the host
D14 | changed | Filter | Filter | The list is a list, each ticket a list item, and the filter a fieldset. Punch holes and the hazard stripe follow the canvas; colours of the small grey text are darker to reach 4.5 to 1.
  covers: paint:dom:article:bg:#f5f3ec ;; paint:dom:article:border-bottom:#15181c ;; paint:dom:article:border-left:#15181c
  covers: paint:dom:article:border-right:#15181c ;; paint:dom:article:border-top:#15181c ;; paint:dom:header:bg:#1f2328@96
  covers: paint:dom:header:border-bottom:#15181c ;; paint:dom:header:border-left:#15181c ;; paint:dom:header:border-right:#15181c
  covers: paint:dom:header:border-top:#15181c ;; paint:dom:section:bg:#2f343b ;; paint:dom:section:border-bottom:#15181c
  covers: paint:dom:section:border-left:#15181c ;; paint:dom:section:border-right:#15181c ;; paint:dom:section:border-top:#15181c
  covers: role:aria:group ;; shape:dom:article ;; shape:dom:header
  covers: shape:dom:nav ;; shape:dom:section ;; font:dom:pixelify sans:14px
  covers: paint:dom:code:color:#454b55 ;; paint:dom:legend:color:#f5f3ec ;; paint:dom:li:bg:#f5f3ec
  covers: paint:dom:li:border-bottom:#15181c ;; paint:dom:li:border-left:#15181c ;; paint:dom:li:border-right:#15181c
  covers: paint:dom:li:border-top:#15181c ;; paint:dom:main:bg:#2f343b ;; paint:dom:main:border-bottom:#15181c
  covers: paint:dom:main:border-left:#15181c ;; paint:dom:main:border-right:#15181c ;; paint:dom:main:border-top:#15181c
  covers: paint:dom:p:color:#454b55 ;; paint:dom:p:color:#c9cdd4 ;; paint:dom:span:color:#1f2328
  covers: shape:dom:code ;; shape:dom:fieldset ;; shape:dom:legend
  covers: shape:dom:li ;; shape:dom:main ;; shape:dom:ul
  covers: text:filter ;; shape:dom:a ;; shape:dom:b
  covers: shape:dom:button ;; shape:dom:div ;; shape:dom:p
  covers: shape:dom:span
