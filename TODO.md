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
- [ ] Write down the ICP as explicit, testable filters (HQ NL, NL decision power, FTE bands, hiring internationals, categories incl. interns / EU movers)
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
- [ ] Build `radar_accounts` v0 locally (IND register → KvK → domain → Amplemarket + HubSpot match); report coverage
- [ ] Backtest fit criteria on ~35 customers: Tier 1+2 must contain ≥ 70% of them
- [ ] Prototype monthly IND register diff ("newly recognised sponsor"; IND updates the register monthly) and a job-post keyword scan (visa, relocation, 30% ruling)
- [ ] Run the Monday list by hand for 4 weeks; track positive reply rate per signal vs 1% baseline
- [ ] Trial checks: HubSpot list refresh rate as Duo filter; filtering Accounts on HubSpot custom properties; plan gating for Custom API signals / API
- [ ] Legal check: Telecommunicatiewet art. 11.7 email opt-in for B2B (legal persons) before scaling email-first sequences

## Data sources and signals (see `research/data-sources-and-signals.md`)
- [x] Map the 22 sales signals (S01–S22) to a best source, check frequency and who detects it
- [x] Measure the IND register: one public page, plain download, 13,089 rows, updated monthly (first snapshot in `data/raw/`)
- [ ] Restart the session so Firecrawl's tools load (added to the config on 26 Nov)
- [ ] Crawl test: 20 customer career pages (reachable, pages per company, size, share with a hiring-tool feed)
- [ ] Crawl test: NFIA news page + three regional agency news pages (S06)
- [ ] Crawl test: one LinkedIn job page, to confirm whether it is blocked
- [ ] Check KvK Handelsregister price and terms
- [ ] Confirm with sales: drop S16, S17, S20 from scoring; use S21 and S22 as weightings
- [ ] Check which of the 8 Amplemarket signals are switched on in Paul's and Mahshad's Duo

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
