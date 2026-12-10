# TODO — Project Radar

## Now (this week)
- [ ] Post workshop summary in a dedicated sales-automation Slack channel (goal, decision, risks, next steps)
- [ ] Get into Amplemarket (invite from Paul) and explore Duo Copilot signals, search filters, analytics
- [x] Fix / set up the Amplemarket ↔ Claude integration Paul couldn't get working (Claude Code: `claude mcp add --transport http amplemarket https://mcp.amplemarket.com/mcp`, then `/mcp` → Authenticate)
- [ ] Ask Paul/Mahshad whether they have private saved searches or lead lists in Amplemarket (Johannes's login sees none, only one auto-generated persona)
- [x] Ask Amplemarket "what is our TAM/SAM?" with Settly's ICP filters and record the number + filters used (`research/tam-sam-som.md`, `dashboard/`)
- [ ] Review the market dashboard with Marieke and agree on one unit for TAM (companies vs hires)
- [ ] Match the IND sponsor register (KvK) against Amplemarket and HubSpot to measure coverage
- [ ] Ask Amplemarket for their subprocessor / data-vendor list (none named publicly)
- [ ] Get the excluded industry names from the Amplemarket auto-persona (IDs could not be resolved via MCP)
- [ ] Collect inputs promised by the team:
  - [ ] Mahshad: list of signals the team defined
  - [ ] Mahshad: Claude scheduled-job instructions / project folder
  - [ ] Paul: pricing calculator (received — park, see parked topics)
  - [ ] Chrono guest access or API docs

## TAM / SAM baseline (first target)
- [x] Write down the ICP as explicit, testable filters F1–F7, tested on 2026 deals (`research/next-steps-status.md`)
- [ ] Check ICP filters, SQL definition and the deal-amount field with Paul and Marieke
- [ ] Raise with Marieke: €2.1M needs ~58 wins at today's €36k average, or €100k deals; 9 SQLs/month gives ~13 wins
- [ ] Propose a "Trigger: why now" field on new deals in HubSpot (no signal is recorded today)
- [ ] Inventory candidate data sources: IND recognised sponsor register, 30% ruling signals, KvK, CBS, job boards, LinkedIn headcount growth, funding news (EU-Startups, Tech.eu)
- [ ] Build a first TAM → SAM funnel estimate with ranges and documented method (`research/tam-sam.md`)
- [ ] Validate Amplemarket's number against independent deep research; quantify the coverage gap (cf. Sales Navigator ~20%)
- [ ] Get Marieke's sign-off on one agreed TAM/SAM number and list

## Account pipeline setup (see `research/account-pipeline-setup.md`)
- [x] Audit Amplemarket workspace structure (0 lead lists / workflows / territories; Duo feed 26/28 "follows Settly")
- [x] Research how others do fit × timing scoring, weekly allocation, cooldowns; Amplemarket's own guides
- [ ] Review the proposed setup with Paul and Mahshad (30 min); agree fit criteria, signal list, capacity per rep
- [ ] Check Paul's and Mahshad's Duo feeds: which signal types are switched on? Why no hiring/funding/job-change signals?
- [ ] Resolve owner conflicts: HubSpot owner = the one truth (e.g. Deltares: Paul in Amplemarket, Mahshad in HubSpot)
- [ ] Clarify: is the 200 prospected / week target companies or people?
- [x] Build TAM list v0 locally from the IND register: 13,086 companies in `data/tam/tam_v0.csv` (see `research/tam-sam-som.md` section 6)
- [x] Read-only HubSpot company pull (4,883 companies, 26 Nov 2026) matched to TAM v0 on name: 995 exact, 526 probable, 34 on web domain only (see `research/tam-sam-som.md` section 7)
- [x] Trace the 34 unmatched customers: 21 are on the list under another legal name, 13 are not on it (IND register covers 55 of 68 customers; name matching finds 62% of those)
- [x] Check in HubSpot what signed and lead companies have in common (285 companies with a deal): size, industry and funding do not separate customers; 63% of won deals were inbound; IND list holds 84% of customers and about 73% of opportunity companies (see `research/tam-sam-som.md` 7d)
- [x] Test SAM filters against the 72 companies with a deal in 2026: list holds 83% (outbound 91%), name match finds 53%; drop foreign legal form, education, staffing (0 deals lost); keep public/non-profit (2 wins) and holdings (see `research/tam-sam-som.md` 7e)
- [x] Add a `sam_v0` column to the list (12,752 rows, 12,553 companies after merging shared names) and show it on the dashboard Companies table
- [x] Test staff number from Amplemarket by name on 50 list companies: 42% clean, 18% group number, 22% wrong company, 18% not found (see `research/tam-sam-som.md` 7g)
- [ ] Add staff number to the list and test a 25+ floor (51+ loses aNewSpring)
- [ ] Decide with Marieke: foreign head office with a Dutch entity in or out of SAM (8 open deals in 2026)
- [ ] Re-run `data/pipeline/05_eval_sam.py` each quarter with the new deals
- [ ] Add HubSpot history as a second seed for the list: every company with a deal, form fill or meeting, with the reason stored
- [ ] Add a `source` and `reason` column to TAM v0 (IND register, HubSpot history, inbound, manual)
- [ ] Set up the reliability check: per quarter, share of new deals whose company was on the list before first contact
- [x] Improve the HubSpot match: brand name as the start of the legal name, plus an alias file `data/tam/aliases.csv`: 2,212 list rows matched (was 1,555), 53 of 60 deal companies of 2026 found by rules (was 38), 50 of 55 customers with aliases (see `research/tam-sam-som.md` 7f)
- [x] Dashboard filter "In SAM v0, not in HubSpot" on the Companies table: 10,579 rows (2,173 SAM rows are already in HubSpot)
- [ ] Hand-check the 372 single-word matches (about 7 to 8% wrong, e.g. Apple → Apple Inn Hotel B.V.) and add the 5 customers still missing to the alias file
- [ ] Get trade names and website per KvK number (KvK Basisprofiel, test on 100) to match names with no shared word and to reach the 10,874 list rows that are not in HubSpot
- [ ] Look at the 6 Dutch customers not in the IND register (EUCLYD, Gisou, Kaleido, NATO Innovation Fund, Orion, ProActive): what would have found them?
- [ ] Use the HubSpot domain of the 2,191 matched rows as the first domain column in TAM v0
- [ ] Clean HubSpot records where name and domain disagree (e.g. 4PS Development B.V. with domain 2getthere.eu)
- [ ] Add domain and headcount to TAM v0 (Amplemarket match, KvK); then apply the 51+ FTE and NL-HQ filters
- [ ] Add a second source for companies that hire only EU movers or interns (not in the IND register)
- [ ] Move `data/pipeline/` scripts to a tracked folder (they are gitignored with `data/`)
- [ ] Build `radar_accounts` v0 locally (TAM v0 → domain → Amplemarket + HubSpot match); report coverage
- [ ] Backtest fit criteria on ~35 customers: Tier 1+2 must contain ≥ 70% of them
- [ ] Prototype monthly IND register diff ("newly recognised sponsor"; IND updates the register monthly) and a job-post keyword scan (visa, relocation, 30% ruling)
- [ ] Run the Monday list by hand for 4 weeks; track positive reply rate per signal vs 1% baseline
- [ ] Trial checks: HubSpot list refresh rate as Duo filter; filtering Accounts on HubSpot custom properties; plan gating for Custom API signals / API
- [ ] Legal check: Telecommunicatiewet art. 11.7 email opt-in for B2B (legal persons) before scaling email-first sequences

## Radar MVP (see `research/data-sources-and-signals.md`, last section)
- [x] One weekly run by hand: IND list + Amplemarket job search + job ads → fit × timing → 35 companies, dashboard tab "This week" (30 Nov)
- [ ] Show the "This week" tab to Paul and Mahshad: would they call these 35? Note why not per company
- [x] Backtest on the 12 wins of the last 12 months (`research/backtest-closed-won.md`): fit does not separate won from lost/nurture; 2 of 12 wins were Radar-type cold outbound
- [x] Build rules v1 (pre-sponsor, no staff floor, S06 foreign entrants, re-engage lane, 90-day attempt, dated snapshots) and compare with v0 (`research/backtest-closed-won.md`, last section)
- [ ] Review v1 with Paul and Mahshad: re-engage waits per lost/nurture reason, the 10-a-week re-engage lane, the 90 + 90 day attempt rule
- [ ] Read ads (or match by KvK) for the 167 job-search companies not found on the IND register before treating them as pre-sponsors
- [ ] Script the S06 crawl (NFIA, InnovationQuarter, Brainport) weekly; add KvK new foreign B.V. registrations
- [ ] Fit still does not separate won from lost deals (82 vs 78): find a signal that does (inbound activity, 'no relocation partner yet', funding)
- [ ] Ask Paul for an Amplemarket API key to script the weekly pull (`/job-openings`, company search), read-only
- [ ] Decide what to do with the 245 job-search companies not on the IND list (add to TAM with source `job_search`?)
- [x] Weekly IND check (`10_ind_check.py`, "Check IND" button): diffs KvK numbers against the last register version, new sponsors become a `new_sponsor` signal (1 Dec)
- [x] "Push to Amplemarket" on /radar: private `titles_and_company` lead list with the why-now as context; `data/radar/pushed.json` keeps a 90-day attempt so pushed companies drop off next week's list (1 Dec)
- [x] First test push (titles_and_company): only 2 of 9 title rows matched a person. Switched to people search per company (HR / recruitment / Global Mobility in NL, best 2 by title rank) + a `linkedin` lead list (1 Dec)
- [ ] Send the next test from /radar and check credit cost per contact in Amplemarket
- [x] Duo setup (`research/duo-agents-setup.md`): 5 Custom API agents for the signals behind the last wins + base lists for the native agents (`11_base_list.py`), "Send to Duo" panel on /radar (1 Dec)
- [x] New sponsor signal backfilled: Oct register (Wayback copy, 5 Oct) vs Nov (3 Nov) = 104 new sponsors, 49 with a domain ready for Duo
- [ ] Create the first Custom API agent (Settly · New recognised sponsor), add `DUO_WEBHOOK_NEW_SPONSOR`, send test, then 15
- [ ] Create the other 4 Custom API agents in Amplemarket, add the webhook URLs to `.env`, send a test per agent, map company_domain / company_name
- [ ] Upload `duo_base_ind_<date>.csv` as Current Company filter on Job openings, Headcount growth, News, Funding, Recent job changes
- [ ] "Fast hiring, small team" has 0 companies: job ads were only read for larger companies. Read ads for the small job-search companies
- [x] Web domain search (`12_find_domains.py`, 1 Dec): 6,040 searched, 3,688 candidates, 1,696 kept after Amplemarket check → base lists 6,027 domains (5,000 + 1,027); Firecrawl at 1,022 credits
- [x] 1,216 web matches with a foreign HQ (global parent domain, e.g. dhl.com) moved to their own "Foreign HQ" list; Dutch list now 4,811 (fits one agent filter)
- [ ] Create NL-only copies of Job openings / Headcount growth for the Foreign HQ list; compare conversion with the Dutch list after 3–4 weeks
- [ ] 5,459 IND sponsors still without a domain (~450 unsearched + no-hit names); retry after the credit reset on 19 Dec
- [ ] New sponsors from the IND diff are not matched to HubSpot yet (only by KvK to the TAM): add a name/domain check before they reach a rep
- [ ] Schedule the IND check + list rebuild for Monday 07:00 once the manual run has worked for two weeks
- [ ] Update PRODUCT.md: the dashboard now writes to Amplemarket, no longer read-only

## Radar v2: Signal setup (phase 1 of 3, 4 Dec)
- [x] Signal setup page (/signal-types): per custom signal its source, method, Duo agent, last run, hits, latest detections; tune live / strength / half-life / weekly cap / detector settings
- [x] Weekly run (`07_radar_week.py`) reads signal config from Supabase, falls back to the old hard-coded values (regression: identical output with defaults)
- [x] `npm run load` no longer overwrites tuning in `signal_types`; logs one `signal_runs` row per detector
- [x] Applied `20261204100000_signal_config.sql`, seeded weekly caps, `npm run load` logged 9 detector runs; save tested end to end (4 Dec)
- [ ] S02 visa ad finds 0 in the last run: check the keyword list against real ads
- [x] Weekly cap is read by the Duo push (`lib/duo-push.ts`): max per agent per week, 90-day skip, exclusions and cooldown respected (4 Dec)
- [x] Sunday push: `/api/cron/duo` + `vercel.json` cron (Sun 08:00 and 09:00 UTC, the route only runs at 10:00 Amsterdam); manual: `npm run push:duo -- [--dry-run] [--test] [--only S01]` (4 Dec)
- [x] Deploy the dashboard to Vercel with CRON_SECRET and the .env keys, so the Sunday cron runs (ran Sun 6 Dec 10:00: 15 sent to New recognised sponsor, New Dutch entity nothing new, Not a sponsor yet + Re-engage have no webhook)
- [x] Sunday run v2 (9 Dec): IND register check runs before the push (`lib/ind-check.ts`), pushes need domain + headcount, every push stored in `duo_runs`, home page shows Last Sunday's run vs the Sunday before
- [ ] Apply `20261209100000_duo_runs_ind_register.sql`, seed `ind_register` from `data/raw/ind-arbeid-2026-11-26.csv` (else the first check saves today's register as the baseline and misses the 84 sponsors published 1 Dec)
- [ ] Paul: check the New recognised sponsor agent in Duo (Current company filter, persona/headcount filters, daily lead limit, 'Generate leads even if enrichment fails') and look for the 15 companies sent 6 Dec
- [ ] Enrich new IND sponsors (domain + headcount) so they can pass the Duo gate; add DUO_WEBHOOK_NOT_SPONSOR / DUO_WEBHOOK_REENGAGE in Vercel if those agents should run
- [x] Phase 2: Targets page replaces Companies (/companies): ranked by priority, +0.1 when Radar and Duo both flag; filters for state, source, owner; Sync Amplemarket button; Duo card on the company page (4 Dec)
- [x] Amplemarket sync (`npm run sync:amplemarket`, or the button): reads Duo picks from sequence names (company and reason only, no person names), adds unmatched companies as Duo only; dry run 69 sequences, 41 Duo, 27 matched, 14 new
- [ ] Apply `20261204130000_amplemarket_sync.sql` (not in the DB yet on 4 Dec), then run the first real sync
- [ ] Reply webhook for Duo sequences (needs a deployed URL, phase 4)
- [x] Companies page: shadcn data table (TanStack v9) over all 13.5k companies, sort and filter per column, server-side 50 rows a page (4 Dec)
- [x] Phase 3: Monday list plans 100 per rep (Duo this week → Radar signal picks within weekly caps → backfill by fit); push button per rep creates the rep's Amplemarket lead list and records pushes in Supabase + pushed.json (4 Dec)
- [x] Overview rethink: real-signal radar (4 sectors: Sponsor, Hiring, Duo, Re-engage; rings This week / Ready / Warming / Approaching) with sweep pings for signals from the last 7 days; week flow, per-rep plan and signals-this-week cards replace the demo targets and the Monday top 10 (4 Dec)
- [ ] Radar rep filter only works for the This week ring: ready/warming companies mostly have no owner. Decide whether to show suggested owners there
- [x] `07_radar_week.py` writes `fit_all_<date>.json` (fit_v1 for every company; weekly output unchanged), `npm run load` stores it in companies.fit / base_status
- [x] Applied `20261204160000_backfill_fit.sql`, `npm run load` filled fit for 13,421 companies; both reps at 100 (4 Dec)
- [ ] Weekly caps (10–15 per signal type) hold back ~490 signal picks: decide per-rep caps or raise them
- [ ] Backlog fit is coarse (IND + staff only, 4,174 companies at 55): add industry or hiring data to rank the backfill better

## Data sources and signals (see `research/data-sources-and-signals.md`)
- [x] Map the 22 sales signals (S01–S22) to a best source, check frequency and who detects it
- [x] Measure the IND register: one public page, plain download, 13,089 rows, updated monthly (first snapshot in `data/raw/`)
- [x] Firecrawl API key in `.env` (gitignored); tests run through the v2 API, 65 credits
- [x] Crawl test: 20 career pages (random IND sponsors): 20/20 load, ~14/20 found on first search, 0/20 show visa wording on the list page
- [x] Crawl test: NFIA + regional agency news (S06): 3 of 4 reachable, ~16 credits a month
- [x] Crawl test: LinkedIn Jobs: Firecrawl refuses the site
- [ ] Repeat the career-page test on 20 real customers (HubSpot export) and scrape individual ads for visa/relocation wording
- [ ] Decide the career-crawl scope: full SAM ~11k–16k credits/month vs 5,000 in the plan (best-fit ~400 weekly + hiring-tool feeds?)
- [x] Check KvK Handelsregister price: €6.40 a month per API key, Zoeken free, Basisprofiel and Naamgeving €0.02 per lookup (developers.kvk.nl/nl/pricing, 26 Nov 2026); terms of use not read yet
- [ ] Ask KvK (account@kvk.nl) for a count and cost indication: main branches, legal entities, 50+ staff (estimate €3,400 to €5,300, see `research/tam-sam-som.md` 7c)
- [ ] Test KvK as the name bridge on the 68 customers: brand name → KvK number and trade names → IND register
- [ ] Add the other three IND registers (research, study, exchange) to TAM v0; only the labour register is in today
- [ ] Confirm with sales: drop S16, S17, S20 from scoring; use S21 and S22 as weightings
- [ ] Check which of the 8 Amplemarket signals are switched on in Paul's and Mahshad's Duo
- [x] Enrichment pilot (27 Nov): 25 SAM v0 companies not in HubSpot, two Firecrawl searches each, 90 credits. ~15/25 websites right; FTE from snippets unreliable (parent counts, wrong firms). Script: `data/pipeline/06_enrich_firecrawl.py`, output `data/enrich/`
- [x] Amplemarket `enrich_company` on 4 pilot domains: clean FTE, size band, industry; HQ/parent sometimes wrong (Dekimo → India, Jinshan → China group)
- [ ] Decide enrichment route and budget: Firecrawl for domain + Amplemarket for FTE (check Amplemarket credit cost per enrich first)
- [ ] Improve domain picking (verify against the name Amplemarket returns) and re-run pilot on 50 incl. known customers as ground truth

## Settly's own data as signal source
- [ ] Map where data lives: HubSpot companies/contacts/deals, meeting transcripts (where are they stored?), Chrono activity, Mahshad's reporting Excel
- [ ] Review HubSpot company setup and lifecycle stages (contacted → engaged → nurture → opportunity → customer)
- [ ] Start with customers + recent closed-won: what was the signal, what message, what timing? Look for a common denominator
- [ ] Mine closed-lost (102) and nurture (~120) for re-engagement timing signals
- [ ] Mine call transcripts for seasonal/timing intel (e.g. internship programmes → reach out in May)
- [ ] Agree scope of a one-time cleanup (data older than 6–8 months)

## Weekly flow design
- [ ] Design the "Monday list": accounts not contacted in the last ~month, ranked by signal strength, split per person (Mahshad's ideal end state)
- [ ] Decide where it lives (HubSpot view vs Claude output) — depends on tool decision
- [ ] Define "attempt" logic so a sequence counts as one try, not N touches
- [ ] Define success metrics: % accurate signals, meetings/week, positive reply rate by signal type

## Tool landscape
- [ ] Plot current tools vs a consolidated target stack (Claude job, Google Alerts, Sales Navigator, Chrono, Amplemarket, HubSpot)
- [ ] Note what Amplemarket could replace (Sales Navigator, Chrono, Claude job, dialer) and the ROI question (€600+/mo vs Chrono ~€200/mo)
- [ ] Wait for Chrono vs Amplemarket + CRM decision (~end Nov) before building any automation

## Follow-ups
- [ ] Schedule 1:1s with Paul and Mahshad as questions come up
- [ ] Set a check-in meeting once there is something to show
- [ ] Later: separate marketing session with Kimmo, Mahshad, Paul

## Open questions
- What exactly counts as an SQL at Settly?
- Which signals have historically produced meetings (vs noise)?
- Where are meeting transcripts stored, and how far back?
- Is the 1% positive reply rate across all sequences, or does it vary strongly by signal / FTE cohort?
- How much of Amplemarket's data covers non-SaaS, NL-specific companies?

## S15 internship signal (9 Dec 2026)
- [ ] Run `supabase/migrations/20261209120000_intern_programmes.sql` in Supabase
- [ ] Create the Duo Custom API agent "Settly · Intern programme" and set `DUO_WEBHOOK_INTERNS`
- [ ] Re-run `13_intern_fairs.py` each December/January when fairs publish their lists
- [ ] Ask Magnet.me about a data partnership (their terms forbid scraping)
- [ ] Backtest intake timing against HubSpot deals that mention interns

## Monday list: draft then approve (9 Dec 2026)
- [ ] Run `supabase/migrations/20261209140000_reps.sql` in Supabase (until then reps fall back to Paul and Mahshad at 100, read-only)
- [ ] Add Amplemarket emails per rep under "Reps and weekly targets" if name matching fails
- [ ] Review the 282 signal picks held back by weekly caps: are the caps still right?
