# Data sources and signals: what is reliable, how often it changes, who detects it

*26 Nov 2026 · Johannes + Claude · status: draft, crawl tests still open*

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
| S02 | NL job ads mentioning visa sponsorship or relocation | Company career pages | No | Weekly | **We build** (Amplemarket has job titles only, no ad text) |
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
| S15 | Intern or graduate programme for internationals | Career pages, same crawl as S02 | No | Quarterly | **We build** |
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
  block it (assumption, test below). Amplemarket already supplies job titles from it, but not the ad text.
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
| Career pages | S02, S14, S15, S19 | ~1,250 or more (one per SAM company at least) | 4 | To test | To test per site | To test | 5,000 or more | Open |
| Investment announcements | S06 | To test (NFIA + regional agencies) | 4 | To test | To test | To test | To test | Open |
| LinkedIn Jobs | S02, S03 | n/a | n/a | Expected blocked | Scraping forbidden (assumption) | n/a | n/a | Open: one page to confirm |

IND detail: the parsed file has 13,087 distinct rows, 13,083 unique KvK numbers and 4 rows without one. It was
parsed with a short script and no model tokens.

Test plan once Firecrawl's tools are loaded (added to the config on 26 Nov, needs a session restart):

1. 20 customer career pages: share reachable, pages per company, size per page, share behind a hiring-tool feed.
2. The NFIA news page and three regional agency news pages.
3. One LinkedIn job page, to confirm whether it is blocked.

## 5. So what for the weekly pipeline math

- **S01 cannot carry the "30 new companies a week" target alone.** The register is updated monthly, not
  weekly, and grew from 12,984 (sales slide, Sep 2026) to 13,089 rows (3 Nov 2026). That is roughly 100 net
  additions in about two months, across all company sizes and before any fit filter. The two counts come from
  different moments and may be counted differently, so treat it as an order of magnitude.
- **The career-page crawl is the test that matters most.** It feeds four of the six signals we build, it is
  the only route to the 30% ruling angle, and it is where the cost sits.
- **8 of 22 signals are already bought.** The first check is whether they are switched on in Duo, since the
  feed was almost only follower signals.
- **Depends on the tool decision:** the "Amplemarket" rows move to whichever tool wins (Chrono vs Amplemarket).
  The sources and the three crawls are tool-agnostic.

## 6. Open points

- Crawl tests in section 4 are not run yet.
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
