# Data sources and signals: what is reliable, how often it changes, who detects it

*26 Nov 2026 · Johannes + Claude · status: draft, crawl tests run 26 Nov*

**Question:** for each layer of the market and each of the 22 signals the sales team listed, what is the most
reliable resource, how often does it change, and is the detection bought, already ours, or something to build?

Related: market size in `tam-sam-som.md`, scoring and weekly allocation in `account-pipeline-setup.md`.

## 1. Method

Each resource is rated on the same columns. Every cell is marked by how we know it:
**measured** (we ran it), **docs** (stated by the provider), or **assumption** (to verify).

| Column | Why it matters |
|---|---|
| Official? | Government or institution. Authoritative, but often slow or without company names. |
| Names companies? | CBS and the Belastingdienst only publish totals. Good for sizing, useless for a list. |
| Join key | KvK number or domain. Without one the resource cannot be matched to HubSpot or Amplemarket. |
| Coverage of the ICP | Which part of the market it can see at all. |
| Source changes | How often the resource itself is updated. |
| We check | How often we need to look. Set by the use, not by the market level (see below). |
| Access | Free download, API, scrape, paid, or blocked by terms. |

Three working rules:

1. **Frequency follows the job, not the market level.** Sizing the market (TAM) needs a yearly check. Keeping
   the company list current (SAM) needs a monthly one. Timing needs weekly or daily. SOM is not a data layer:
   it is the list filtered by what two reps can work.
2. **Source vs signal is how a resource is used, not what it is.** The IND register is a source (who is a
   sponsor) and its monthly change is a signal (S01). Hence two tables: resources in section 2, signals in
   section 3.
3. **Start from the 22 signals.** Only 6 need a crawl we build, and those come down to 3 crawls.

## 2. Sources (static view of the market)

| Resource | Official? | Names companies? | Join key | Coverage of the ICP | Source changes | Used for | Access |
|---|---|---|---|---|---|---|---|
| IND public register, labour | Yes | Yes | KvK number | Non-EU sponsors only, about 20% of the picture (Marieke's estimate) | Monthly (docs: stated on the page; last update 3 Nov 2026) | List, and S01 | One public page, plain download (measured) |
| CBS StatLine | Yes | No, totals only | None | Whole economy by sector | Quarterly to yearly | Size, and S21 | Free open data |
| Ministry of Finance / Belastingdienst, 30% ruling figures | Yes | No, totals only | None | Skilled international hires | Yearly | Size | Published reports |
| KvK Handelsregister | Yes | Yes | KvK number | Every Dutch company: HQ, sector code, legal form | Continuous | List (HQ in NL, sector) | Paid per lookup (assumption: price and terms not checked) |
| NFIA / Invest in Holland and regional agencies | Yes | Partly: yearly totals, news names some | Name only | Foreign companies entering NL (180 NFIA-assisted projects in 2025) | Yearly totals, news as it happens | Size, and S06 | Public pages (not tested) |
| Amplemarket company database | No | Yes | Domain, LinkedIn URL, no KvK | 10,195 NL companies with 51+ employees (measured 25 Nov) | Continuous, method not published | List (headcount, growth) | In the trial |
| HubSpot | Own data | Yes | Domain | Companies Settly already knows (2,399 reviewed by sales) | Continuous, older than 6–8 months is unreliable | List (customer, owner, history) | Own system |

No official resource names the companies that use the 30% ruling, so Paul's angle (30% ruling employers rather
than IND sponsors only) can only be reached through proxies such as job ad text (S02).

## 3. Signals (the 22 from sales)

"Check" is how often we need to look. Amplemarket signal names are the ones its API lists (docs); they have
**not** been seen firing in Settly's workspace, where the Duo feed was almost only follower signals on 25 Nov.

| ID | Signal | Best source | Official? | Check | Detected by |
|---|---|---|---|---|---|
| S01 | Newly added to IND recognised sponsor register | IND register, compared with the previous month | Yes | Monthly | **We build** (one page) |
| S02 | NL job ads mentioning visa sponsorship or relocation | Company career pages | No | Weekly | Amplemarket job openings API returns the full ad text (corrected 30 Nov). But 0 of 76 ads read (70 companies) carried positive visa or relocation wording; see Radar MVP below |
| S03 | 5 or more open roles in NL | Amplemarket `company_recent_job_opening` | No | Weekly | Amplemarket |
| S04 | NL headcount up 10% or more in 6 months | Amplemarket `company_headcount_growth` | No | Monthly | Amplemarket |
| S05 | Funding round of €10m or more | Amplemarket `company_last_funding` | No | Weekly | Amplemarket |
| S06 | Foreign company opening or growing a Dutch entity | NFIA and regional agency announcements | Yes | Weekly | **We build** |
| S07 | New TA, HR ops or Mobility lead hired | Amplemarket `recent_job_changes` | No | Daily | Amplemarket |
| S08 | HR contact at a customer moves to a new company | Amplemarket `job_change_alerts_past_customers` | No | Daily | Amplemarket (needs customer contacts in HubSpot) |
| S09 | Uses or is unhappy with a competitor | Amplemarket competitor signals; "unhappy" mostly from calls | No | Weekly | Amplemarket, partly |
| S10 | Visited pricing, customers or get-started pages | Own website (Amplemarket lists `website_visitors`, setup not checked) | Own data | Daily | Own data |
| S11 | Attended Settly event or webinar | HubSpot | Own data | Per event | Own data |
| S12 | Referral from a partner (lawyer, EOR, Techleap) | HubSpot | Own data | As it happens | Own data |
| S13 | Acquisition or merger | Amplemarket `company_news`; ACM notifications for large deals (assumption) | Partly | Weekly | Amplemarket |
| S14 | Hiring in a second country Settly serves (BE, ES, IT) | Career pages, same crawl as S02 | No | Weekly | **We build** |
| S15 | Intern or graduate programme for internationals | Public ATS boards (Greenhouse, Lever, Recruitee, Teamtailor, Personio) found by web search; Delft Career Days and Maastricht STEM Career Day lists | No | Weekly (fairs yearly) | **Built 9 Dec 2026**: `13_intern_fairs.py`, `14_intern_ads.py`; outreach window before each intake, see below |
| S16 | IND sponsorship application pending | Not public | n/a | n/a | Only from calls or partners |
| S17 | Revenue growth | KvK annual accounts, 12+ months late; small companies do not file revenue | Yes | Yearly | Too slow for timing; a fit input at most |
| S18 | New product or market launch | Amplemarket `company_news` | No | Weekly | Amplemarket |
| S19 | Rotation programme | Career pages, same crawl as S02 | No | Quarterly | **We build** |
| S20 | High attrition | No reliable public source; proxy: many open roles (S03) with flat headcount (S04) | n/a | Monthly | Proxy only |
| S21 | Industry trend: sector growing or high turnover | CBS, UWV | Yes | Quarterly | Sector weighting, not a company signal |
| S22 | Seasonality: before a hiring peak | Settly's own deal history | Own data | Yearly | Calendar weighting |

**Count:** 8 from Amplemarket (S03, S04, S05, S07, S08, S09, S13, S18) · 4 from own data (S10, S11, S12, S22) ·
6 we build (S01, S02, S06, S14, S15, S19) · 4 weak or not observable (S16, S17, S20, S21).

The 6 we build need **3 crawls**: the IND register (S01), career pages (S02, S14, S15, S19) and investment
announcements (S06).

Sources the team suggested:

- **LinkedIn Jobs.** Expected to be the hardest: LinkedIn's terms forbid scraping and Firecrawl is believed to
  block it (assumption, test below). Amplemarket supplies these ads with the full text (`GET /job-openings`, then one call per ad; checked 30 Nov 2026).
- **Company jobs.** The best source for S02, S14, S15 and S19. Many companies publish jobs through a hiring
  tool (Recruitee, Greenhouse, Personio) with an open feed, which is cheaper than crawling pages (assumption:
  share of SAM companies with such a feed is unknown).
- **Official investment announcements.** Right for S06: NFIA plus the regional agencies.

## 4. Crawl tests

Firecrawl bills **credits, 1 per page** scraped or crawled (docs, 26 Nov 2026). Model tokens are only spent when
a model reads the page, so the number to estimate per source is pages per run × runs per month. Keyword
matching in code comes first; a model only reads the hits.

| Crawl | Signals | Pages per run | Runs / month | Reachable without login | Site terms | Size per page | Credits / month | Status |
|---|---|---|---|---|---|---|---|---|
| IND register | S01 | 1 | 1 | Yes, plain download, no JavaScript | robots.txt does not block the page | 974 KB, 13,089 rows | 0, no Firecrawl needed | **Measured 26 Nov** |
| Career pages | S02, S14, S15, S19 | 1,250 job-list pages, plus each new ad | 4 | 20 of 20 loaded (status 200) | Not checked per site | Median ~5,100 characters (~1,300 tokens); 2 global sites 74k–90k | ~11,000–16,000 (estimate, see below) | **Measured 26 Nov** |
| Investment announcements | S06 | 3–4 news pages | 4 | 3 of 4 (NFIA, InnovationQuarter, Brainport); Amsterdam inbusiness unreachable | Not checked | 4k–16k characters | ~16 | **Measured 26 Nov** |
| LinkedIn Jobs | S02, S03 | n/a | n/a | No: Firecrawl refuses the site ("we do not support this site", 403) | Scraping forbidden | n/a | n/a | **Measured 26 Nov** |

IND detail: the parsed file has 13,087 distinct rows, 13,083 unique KvK numbers and 4 rows without one. It was
parsed with a short script and no model tokens.

### Firecrawl test, 26 Nov 2026

Run through the Firecrawl v2 API with a script; 65 credits in total, no model tokens (keyword matching in code).
There is no customer list in the repo, so the career-page sample is 20 companies drawn at random (fixed seed)
from the IND register. Raw results: `data/raw/firecrawl-test-2026-11-26.json` (gitignored).

**Career pages (S02, S14, S15, S19)**

- **Finding the page:** one search per company ("<name> vacatures werken bij careers", 2 credits). Judged from
  the URL, the first hit was the company's own job page for about 14 of 20. The rest were Indeed company pages
  (2), a culture page, a homepage, or another company's site. So about 30% need a second lookup or a manual fix.
  This is a one-off cost: about 3 credits per company, ~3,750 credits for 1,250 companies.
- **Loading:** all 20 pages returned status 200, in 0.5–7 seconds each. Sites built with JavaScript loaded too.
- **Size:** median ~5,100 characters (~1,300 tokens if a model reads it). Two global careers sites (Microsoft,
  Huntsman) were 74k–90k characters, so global groups need a filter on the NL location.
- **Visa or relocation wording on the job-list page: 0 of 20.** The list page shows titles; the ad text sits one
  click deeper. S02 therefore needs each new ad scraped, not just one page per company.
- **Hiring-tool feed found from the page links: 2 of 20** (Workday, SmartRecruiters). This is a lower bound,
  because many sites load the job list in an embedded frame that this check does not see.

Cost estimate per month (assumption: 1–2 new ads per company per week): 1,250 list pages × 4.3 weeks ≈ 5,400
credits, plus 1,250–2,500 new ads a week ≈ 5,400–10,800 credits. **Total ~11,000–16,000 credits a month,
against 5,000 in the current plan.** Ways down: crawl weekly only the best-fit ~400 and the rest monthly, and
read hiring-tool feeds (Greenhouse, Lever, SmartRecruiters, Recruitee publish open job APIs) instead of pages.

**Investment announcements (S06)**

- investinholland.com/news: loads through Firecrawl (7,300 characters), although a plain request gets a 403.
- InnovationQuarter: loads (redirects to /en/updates/).
- Brainport: the old URL is a 404; the news moved to brainporteindhoven.com/int/news, which loads (15,900 characters).
- Amsterdam inbusiness: failed twice with a Firecrawl proxy error, and a plain request did not connect either.
- About 16 credits a month for weekly checks. Cheap; the work is matching company names to KvK numbers.

**LinkedIn Jobs:** Firecrawl refuses the site outright ("we do not support this site", HTTP 403, 0 page
content). Job titles from LinkedIn stay with Amplemarket.

## 5. So what for the weekly pipeline math

- **S01 cannot carry the "30 new companies a week" target alone.** The register is updated monthly, not
  weekly, and grew from 12,984 (sales slide, Sep 2026) to 13,089 rows (3 Nov 2026). That is roughly 100 net
  additions in about two months, across all company sizes and before any fit filter. The two counts come from
  different moments and may be counted differently, so treat it as an order of magnitude.
- **The career-page crawl works but is the cost.** It feeds four of the six signals we build and is the only
  route to the 30% ruling angle. Pages load fine, but visa or relocation wording is only in the ads themselves,
  which puts the full SAM at ~11,000–16,000 credits a month against 5,000 in the plan. Start with the best-fit
  ~400 weekly and hiring-tool feeds where they exist.
- **S06 is cheap and reachable** for NFIA, InnovationQuarter and Brainport. LinkedIn Jobs is closed to Firecrawl.
- **8 of 22 signals are already bought.** The first check is whether they are switched on in Duo, since the
  feed was almost only follower signals.
- **Depends on the tool decision:** the "Amplemarket" rows move to whichever tool wins (Chrono vs Amplemarket).
  The sources and the three crawls are tool-agnostic.

## 6. Open points

- Repeat the career-page test on 20 real customers once a company list is exported from HubSpot, and scrape a
  few individual ads to count how many mention visa or relocation.
- Share of SAM companies with a hiring-tool feed (the 2 of 20 found is a lower bound).
- KvK Handelsregister price and terms.
- Confirm with sales that S16, S17 and S20 are dropped from scoring, and that S21 and S22 act as weightings.
- S07 and S08 involve people. That data stays in Amplemarket and HubSpot, never in this repo.
- Site terms need a check per source before any recurring crawl.
- Not in the sales list but in `account-pipeline-setup.md`: closed-lost re-engage date and "follows Settly".

## Sources

- Sales team's signal list S01–S22, shared 26 Nov 2026.
- IND openbaar register arbeid, downloaded 26 Nov 2026:
  https://ind.nl/nl/openbaar-register-erkende-referenten/openbaar-register-arbeid ("De openbare registers
  worden maandelijks bijgewerkt"; "bijgewerkt op 3 november 2026"). robots.txt: https://ind.nl/robots.txt
- Firecrawl billing: https://docs.firecrawl.dev/billing.md · setup: https://docs.firecrawl.dev/mcp-server/keyless.md
- Amplemarket signal types: `signal_kind` values of `list_duo_leads` via MCP, 26 Nov 2026.
- Amplemarket NL company counts, sales slide figures: `tam-sam-som.md`.

## Radar MVP: one weekly run by hand (30 Nov 2026)

Read-only pulls from Amplemarket via MCP; nothing was written to Amplemarket or HubSpot. Script:
`data/pipeline/07_radar_week.py`, output `data/radar/radar_week_2026-11-30.json`, shown on the dashboard tab "This week".

| Step | What we did | Result |
|---|---|---|
| TAM | SAM v0 from the IND register | 12,553 companies |
| Job search (add to TAM) | Amplemarket `search_companies`: NL, 11–10,000 staff, open roles such as Software, Data, Embedded, Electrical, Mechanical Engineer, Product Manager | 1,378 companies in all; first 485 pulled; 240 already on the list, **245 not on it** |
| Signals | `list_company_job_openings` + one ad text per role for 40 random list companies and the 30 best-fit job-search companies | 48 of 70 have open NL roles we often relocate for |
| Visa wording | Phrase check on 76 full ad texts (visa, sponsorship, relocation, 30% ruling, kennismigrant…) | **0 positive.** 3 ads rule sponsorship out (local hires only) |
| Gates | Customer out, contacted < 120 days ago held back, Amplemarket exclusion list out | 54 in cooldown, 75 left out |
| List | priority = fit/100 × timing, top 35 | 35 companies |

**So what**
- Amplemarket can feed both TAM growth (job search finds ~2 new companies for every 1 already on the list) and the
  hiring signal (open NL roles and how new they are). The API has the same endpoints (`/job-openings`, company search),
  so the weekly run can be a script once we have an API key. Depends on the Amplemarket vs Chrono decision.
- Visa or relocation wording in job ads is rare: 0 of 76 ads. S02 is weaker than assumed. Hiring volume in roles we
  relocate for is the usable signal, and "no sponsorship" wording is a useful *negative* filter.
- Fit weights are v0 guesses and many companies hit 100. Backtest on customers before using the ranking for real.
- Counts per company were partly tallied by hand by an agent; large employers hit the 100-ad page cap.


## S15 internship signal (built 9 Dec 2026)

**Why:** interns don't get the 30% ruling and housing is their main problem, so companies with intern intakes are
in Settly's ICP even when they are not IND sponsors. Timing matters more than for other signals, because intakes are
fixed: reach out months before the start, not when the ad appears.

**Sources** (all public, no login, company-level data only):
- **Career fairs, yearly** (`13_intern_fairs.py`): Delft Career Days (~190 profiles with NL staff, number of
  internships or graduation projects, languages, Orientation Days date, careers URL) and Maastricht FSE STEM Career Day
  (names and websites). Erasmus Recruitment Days publishes no company list.
- **ATS job boards, weekly** (`14_intern_ads.py`): web search (Firecrawl, `site:<ats host> internship <city>`, about
  4 credits per 20 results) finds boards; each board is then read through its public feed. Boards are kept in
  `data/signals/intern_boards.json`, so coverage grows week by week. Fair companies are linked to their board via
  their careers page, or a slug guess that must match the board's company name.
- **Websites** (`14_intern_ads.py`, `domain_rules.pick_strict`): companies without a domain get one web search
  (`"<name>" official website`, 2 credits). The domain must be spelled from the name's own words (plus add-ons like
  "group"), so kpnfresh.com is not taken for KPN. Cached in `data/signals/intern_domains.json`; misses retried after
  90 days. First run: 117 searches, 87 found, 144 of 169 companies now have a website. Known miss: NTS → nts.live.
- **Weekly cap on the rep list** (`radar_rules.fill_list`, all signals): a company whose strongest signal has used up
  that signal's `weekly_cap` (the Duo cap on the Signal setup page) waits and the next company takes the slot.
  Without it, intern companies took ~25 of 35 slots (fit 50 × 0.5); with it, 15 interns, 14 new sponsors, 6 entrants.
- **Left out:** Magnet.me. Its member and client terms (sections 7.2/7.3, Dec 2026) forbid scraping the public
  listings. Ask Magnet.me for a data partnership or API before using it. Amplemarket job search is not used here.

**Rules** (`intern_rules.py`, tests in `test_intern_rules.py`): job title has an intern keyword (EN/NL), location
is in NL, the ad is in English and does not require a Dutch university or fluent Dutch, at least `min_openings` ads
per company. The intake comes from the ad (start month or season); else from the company's earlier intakes or the
fair (September); else the next default intake (Feb, Jun, Sep) at least `lead_months_close` months away.

**Timing:** the signal has a window instead of a half-life: full strength from `lead_months_open` (7) to
`lead_months_close` (2) months before the intake, zero outside. An August intake is live January to June.
Intakes are remembered per company (`intern_programmes`), so a programme comes back every year without a new ad.

**Fit:** a company that is not on the IND register but runs an international intern programme gets the same 30
points as "probably on the register" (`radar_rules.fit_v1`).
