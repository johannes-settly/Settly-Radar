# Next steps: where the research stands

*26 Nov 2026 · Johannes + Claude · status: draft for Paul and Marieke*

Status of the four next steps from the workshop follow-up. HubSpot was read only (company and deal level, no
contacts). Details and method for steps 1 and 2 are in `tam-sam-som.md` (sections 3, 6 and 7).

| # | Next step | Status |
|---|---|---|
| 1 | ICP as clear filters | Draft below, tested against this year's deals. Needs a check with Paul and Marieke |
| 2 | Market size vs Amplemarket | Done |
| 3 | Signal and timing of recent wins | Done with HubSpot data. The trigger before first contact is not recorded |
| 4 | Work back from 9 SQLs a month | Done, with one open definition (what is an SQL) |

## 1. ICP as testable filters

Each filter is tested against the 72 companies with a deal in 2026 (10 won). "Lost" means deal companies the
filter would have removed.

| # | Filter | Rule | Use as | Lost in the 2026 test | Evidence |
|---|---|---|---|---|---|
| F1 | Hires non-EU staff | On the IND labour sponsor register, or has HubSpot history (deal, form, meeting) | Must | 12 of 72 not on the register; 5 of them are Dutch targets (Orion and EUCLYD won) | Register holds 84% of all customers and 91% of this year's outbound deals |
| F2 | Not a staffing firm, school or university, or foreign legal form | Name and legal form rules | Exclude | 0 | 334 rows removed |
| F3 | Staff 25 or more | Staff number per company | Floor | 1 open deal (21 staff) | 51+ would lose a 2026 win (aNewSpring, 48 staff). Staff number is not on the list yet |
| F4 | Head office and decision-making in NL | Main office in NL, not a branch of a foreign group | Rank, do not drop | 13, of which 8 open (Tesla, Mercer, JetBrains…) | None of the foreign ones has been won yet. Decision for Marieke |
| F5 | Public or non-profit | Keep | Keep | Dropping it loses 2 wins (Van Gogh Museum, eScience Center) | |
| F6 | One row per group | Merge holdings and sister entities | Merge | 0 | 13,086 rows become 12,553 companies |
| F7 | No relocation partner yet | Known only after a call | Score and message | n/a | 37% of won deals had no support, 50% in-house, 19% an external partner |

What does not work as a filter: industry, funding, founding year, city. They do not separate the 65 customers
from the 214 opportunity companies (`tam-sam-som.md` 7d).

**Result:** F1, F2 and F6 give SAM v0 = 12,553 companies. F3 and F4 need the staff number and head office per
company, which the list does not have yet (Amplemarket by name is right for 42% of companies, see 7g).

**Questions for Paul and Marieke**
1. Foreign head office with a Dutch entity (F4): in SAM with a lower rank, or out?
2. Is 25 staff the right floor?
3. Companies that only hire EU movers or interns are outside F1. How much of the pipeline is that today?

## 2. Market size vs Amplemarket

| Layer | Sales slide | Amplemarket | Own estimate (official sources) | Own list (named companies) |
|---|---|---|---|---|
| TAM | 19,000 hires a year | 10,195 (NL, 51+ staff) | about 13,100 companies (11,700 to 16,000) | 13,086 IND sponsors |
| SAM | 1,400 | 861 (51+ staff, 10%+ growth) | about 1,250 (1,000 to 1,650) | 12,553 (SAM v0) |
| SOM | 450 | 384 (plus open roles) | about 440 (350 to 550) | not yet |

- SOM agrees across all three sources (384 to 450). SAM agrees between the slide and the estimate.
- Amplemarket cannot see the core ICP trait (hiring internationals, IND sponsor, 30% ruling) or head office vs
  branch. Its counts are proxies built on size and growth.
- The named list is the real gain: 12,553 companies with a KvK number, of which 2,173 are already in HubSpot and
  10,579 are not.
- The slide's 19,000 is the 2016 inflow of the 30% ruling and counts hires, not companies. The 2022 inflow was
  46,042.

## 3. Signal and timing of recent wins

**Data.** 25 won deals since Jan 2024 (10 in 2026), deal fields filled in by sales.

| | 2024–2025 (15 wins) | 2026 (10 wins) |
|---|---|---|
| Inbound (website, organic, LinkedIn) | 9 | 4 |
| Outbound (cold email) | 4 | 4 |
| Referral (founder network, partner) | 1 | 2 |
| Event follow-up | 1 | 0 |
| Average deal amount | €62k | €36k (median €27.5k) |
| Median days from deal to won | 66 | 32 |

**Timing**
- Inbound and referral deals close fast: 8 to 42 days for 5 of the 6 in 2026.
- Outbound wins come in two kinds. Fresh ones close within days of the first meeting (EUCLYD 8 days, THORIZON 9).
  Revived ones sat in nurture for 1.5 to 2 years and then signed (Polarsteps 545 days, Kaleido 628).
- Most deals that do not close go to nurture, not to lost: of 56 deals created in 2025, 9 were won, 1 lost and
  46 went to nurture. Nurture is where the second chance sits, so re-contact timing matters as much as the
  first contact.

**Signal**
- Why they bought (won reason): one-stop shop for vendors and countries, quality of service, employee
  experience, credibility. Three in four needed visa support, which confirms the IND register as the core.
- Why they moved *now* is not recorded. "Jobs open" is empty for most deals and there is no trigger field.
  For outbound wins we cannot say which signal opened the door.
- Source fields disagree in places: GEA and The Social Hub are "Inbound" in one field and "Outbound (cold
  email)" in the other.

**So what**
1. Add one field at deal creation: "Trigger: why now" (new office, funding, hiring wave, vendor change,
   nurture re-contact, inbound). After one quarter this gives the signal list real evidence.
2. Treat nurture as a feed. Two of the four outbound wins this year came from nurture, not from new companies.
3. Inbound brings half of the wins and needs no list. The list and signals serve the outbound half.

## 4. Working back from 9 SQLs a month

**Definition used.** HubSpot has no SQL field. A deal is created after the first meeting, so "deal created" is
used as a first meeting, and "deal reached Discovery" as an SQL. This needs a check with Paul.

**Today (deals created in 2026, to 26 Nov)**

| Step | Count | Per month | Rate |
|---|---|---|---|
| Deals created (first meetings) | 69 | 6.4 | |
| Reached Discovery (SQL) | 36 | 3.3 | 52% of deals (2025: 66%) |
| Reached Proposal | 22 | 2.0 | 32% of deals |
| Won (2025 cohort, mostly closed) | 9 of 37 SQLs | | 24% of SQLs, 16% of deals |

All HubSpot meetings (any type) run at about 17 a week, so the meeting log alone cannot count first meetings.

**Working back**

| Target | SQLs a month | Deals (first meetings) a week | Wins in H1 at 24% | Revenue at €36k / €62k |
|---|---|---|---|---|
| Today | 3.3 | 1.5 | 5 | €0.2M / €0.3M |
| Plan: 9 SQLs a month | 9 | 3.5 | 13 | €0.5M / €0.8M |
| 21 wins in H1 | 15 | 5.8 | 21 | €0.8M / €1.3M |
| €2.1M at today's deal size | 36 | 14 | 58 | €2.1M |

Assumptions: 60% of deals reach SQL (between 2026 and 2025), 24% of SQLs win, 26 weeks in H1. The deal
amount may not be ACV; check the field with Paul.

**Outbound volume behind 3.5 meetings a week (the 9 SQL plan)**
- Inbound and referral bring about 0.8 deals a week today. Outbound must bring the other 2.7 (today 0.7).
- At a 1% positive reply rate and one meeting per positive reply: 270 people a week, about 135 companies at
  two people each. If half of positive replies become meetings: about 270 companies a week.
- Paul's 200 companies a week sits inside this range. The volume target is consistent; today's outbound runs
  at about a quarter of it.

**So what**
1. 9 SQLs a month gives about 13 wins in H1, not 21. 21 wins needs about 15 SQLs a month, or a higher win rate.
2. €2.1M needs either €100k deals or about 58 wins at today's deal size. Today's average is €36k. This gap is
   bigger than any list or signal gap and should go to Marieke first.
3. Supply is not the limit: 200 companies a week for H1 is 5,200 companies, less than half of SAM v0. Ranking
   (staff number, signals, nurture timing) decides which 200.

**Limits.** 2026 deals are still open (35 of 69), so 2026 rates are early. 37 won deals before 2024 share one
migrated date and are left out. The 1% reply rate is from interviews, not measured per company.

## Sources

- HubSpot portal 6836695, read-only queries on 26 Nov 2026: won deals since 2024 (deal source, won reason, days
  to close, amount), deals by create quarter and stage, deals that entered Discovery and Proposal, meetings by
  quarter.
- `tam-sam-som.md` sections 2, 3, 6, 7d, 7e, 7g; `data/eval/deals_2026.tsv`.
- Interviews: `docs/02-interview-mahshad.md`, `docs/03-interview-paul.md`, `docs/01-workshop-summary.md`.
