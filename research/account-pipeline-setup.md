# Account pipeline setup: right companies, right time, into Amplemarket

*25 Nov 2026 · Johannes + Claude · status: proposal for discussion with Paul, Mahshad, Marieke*

**Question:** what data structure do we need so that every Monday the right ICP companies, at the right moment,
land in Amplemarket per rep, and how do others do this?

**Short answer:** keep one Settly-owned **account table** (company-level, keyed on KvK number + domain) that holds
*fit* (who), a separate **signal log** that drives *timing* (when), and a weekly **allocation** step with
cooldowns. Push the result into Amplemarket through HubSpot (company properties + a list that Duo watches) and
Amplemarket's Custom API signals. Amplemarket keeps doing what it is good at: finding the right people, contact
data, sequences, its own signals. We own what it cannot see: the IND/30% ruling fit and Settly-specific timing.

## 1. What is in Amplemarket today (workspace audit via MCP, 25 Nov)

| Area | State | So what |
|---|---|---|
| Accounts | Exist, created by HubSpot sync and by sequencing. Only custom field: `company_lifecycle_stage`. No tags in the sample | HubSpot company properties do sync into Amplemarket, so that is the route for our own fields |
| Lead lists, saved searches, workflows, territories | **0** of each | Nothing structures *which* companies get worked; everything is ad hoc |
| Personas | 1 auto-generated ("People and hiring leaders relocating talent to the Netherlands") | Persona is fine for *who to contact*, not for *which company* |
| Duo feed (Johannes's login) | 28 pending leads: **26** "follows Settly on LinkedIn" (follow date unknown), 1 competitor-post engagement, 1 keyword post. **0** hiring, funding, growth or job-change signals | Timing signals that matter are not switched on, or not reaching this feed. Check Paul's and Mahshad's feeds |
| Duo feed quality | 8 of 28 companies HQ outside NL (US, UK, SE, IN); 1 is a relocation competitor; 1 appears to be a customer (its draft sequence quotes that company's own testimonial) | Duo is not restricted to an ICP account list and not deduped against customers |
| Ownership | Example: Deltares is owned by Paul in Amplemarket, by Mahshad in HubSpot | Two owner fields → double-touch risk. Pick HubSpot owner as the one truth |
| Location data | Example: Oracle located in "Amsterdam, TX, United States" | Amplemarket HQ data needs our own HQ check (KvK) for ICP filtering |

## 2. How others do it (research summary)

Sources are mostly vendors describing their own process; treat formulas as starting points to calibrate.

- **Fit and timing are separate axes.** Fit is a gate set quarterly; timing is recalculated continuously and decays.
  Clay's own 2×2: high fit + high engagement = Tier 1, high fit + low engagement = nurture, low fit + high
  engagement = opportunistic, rest = ignore ([Clay](https://www.clay.com/blog/how-clay-identifies-tier-1-accounts),
  [Common Room](https://commonroom.io/blog/account-prioritization)).
- **Multiply, don't add.** Unify: score = Fit × Intent × Recency × Reachability, recency = 0.5^(age / half-life),
  half-life 30 days default, 60 for hiring/funding. A hot signal cannot rescue a bad-fit company
  ([Unify](https://www.unifygtm.com/explore/composite-account-scoring-signal-led-outbound)).
- **Data model:** `accounts` (key = domain; fit, tier, owner, status, cooldown) + append-only `signals` log
  (type, source, timestamp, strength). Scores are derived from signals, never stored as signals
  ([Fabric](https://gtm.fabric.pro/docs/features/signals)).
- **Weekly carve (Clay's internal process):** eligible = fit > threshold, no open opp, no owner. Assign highest
  score first until rep capacity is full; manager approves; weekly re-rank delivered as CRM field + Slack digest
  ([Clay territory planning](https://www.clay.com/blog/sales-territory-planning)).
- **Cooldowns instead of list burn:** 90–180 days after a no-reply sequence, max 2–3 cycles, each with a new
  angle or contact; park accounts on a watchlist rather than dropping them.
- **Backtest before buying signals:** Tier 1 should contain ≥70% of your last closed-won accounts
  ([Clay lead scoring](https://www.clay.com/guides/lead-scoring)). With tens of wins this is pattern-finding,
  not a model; rules first.
- **Coverage test:** vendor matches ÷ an official denominator, measured on the fields you need, not "any field"
  ([Apollo](https://www.apollo.io/insights/how-do-i-evaluate-the-data-coverage-of-a-b2b-contact-database-for-my-target-geography)).

**Amplemarket's own guidance** ([Signal-based selling](https://amplemarket.com/blog/signal-based-selling),
[Account-based selling](https://amplemarket.com/blog/account-based-selling)): detect → prioritise → contextualise →
act. Score each signal on strength, contact fit, account fit and recency; every signal type has an action window
and a decay point (job change act in 7–14 days, dead after 30; funding 7–30 / 60). Account tier comes from a
CRM field. "A signal is a reason to review an account, not proof of intent." No Amplemarket guide on building a
TAM exists; their own view is that firmographic fit says nothing about timing.

**Reading list (top 4):**
1. Amplemarket, *Signal-based selling* guide (above) + Amplemarket University Duo course.
2. Clay University, *TAM Sourcing* (free course): ICP → TAM → enrichment → scoring → refresh → activation.
3. Jordan Crawford (Blueprint GTM), *Pain-Qualified Segments* and *Permissionless Value Propositions*: join odd
   public data (here: IND register, 30% ruling job posts) to prove a company has the pain, then lead with that
   data. The closest match to Settly's edge.
4. Common Room, *Account prioritisation*: quarterly fit tiers vs. "today / this week / this month" timing bands.

## 3. Proposed setup

### 3.1 Data model (tool-agnostic, company-level only)

**`radar_accounts`** (one row per company; the golden record)

| Group | Fields |
|---|---|
| Identity | `kvk_number`, `domain`, `linkedin_url`, `name`, `hubspot_company_id`, `amplemarket_account_id` |
| Fit inputs | `hq_nl` (KvK hoofdvestiging), `parent_country`, `decision_in_nl` (yes / no / unknown), `fte_band`, `sbi_code`, `ind_sponsor` + `ind_since`, `ruling_30_evidence`, `headcount_growth_12m`, `lookalike_closed_won` |
| Fit output | `fit_score` 0–100, `tier` (1/2/3/out), `fte_cohort` (for messaging) |
| State | `status` (new · eligible · in_sequence · cooldown · nurture · opportunity · customer · excluded), `owner` (= HubSpot owner), `cooldown_until`, `attempts`, `last_touched_at` |
| Timing output | `timing_score` 0–1, `top_signal` (text used in outreach), `priority` = fit × timing |

**`radar_signals`** (append-only event log): `account`, `type`, `source`, `detected_at`, `evidence_url`,
`strength`, `half_life_days`, `used_in_outreach`, `outcome`.

**`radar_allocation`** (one row per account per week): `week`, `account`, `rep`, `rank`, `reason`,
`pushed_via`, `outcome` (meeting · positive reply · negative · no reply). This is the feedback loop and the
weekly report Mahshad now builds by hand.

### 3.2 Fit score (static, refresh monthly; weights to calibrate on the ~35 customers)

| Criterion | Source | Points |
|---|---|---|
| **Gate:** HQ in NL and decision-making in NL | KvK + manual check for Tier 1 | pass / fail |
| **Gate:** not customer, open opp, competitor, staffing firm, university | HubSpot, own list | pass / fail |
| IND recognised sponsor | IND register (KvK number) | 30 |
| 30% ruling / relocation evidence in job posts or careers page | job boards, careers sites | 20 |
| FTE 51–1,000 (sweet spot, per cohort) | KvK / Amplemarket | 15 |
| Headcount growth ≥10% in 12 months | Amplemarket | 10 |
| Looks like closed-won (industry × size) | HubSpot closed-won | 15 |
| Hires EU movers / interns (English job posts, internship programme) | job posts | 10 |

Tier 1 ≥ 70 · Tier 2 50–69 · Tier 3 < 50. **Validation:** Tier 1+2 must contain ≥ 70% of current customers.

### 3.3 Timing signals (dynamic, decaying)

`timing = min(1, Σ strength × 0.5^(age / half_life))` · `priority = fit/100 × max(timing, 0.2 if Tier 1)`
(the 0.2 floor keeps strong logos without a signal in rotation, as Mahshad does today).

| Signal | Where it comes from | Strength | Half-life | Owner |
|---|---|---|---|---|
| **Newly recognised IND sponsor** (monthly diff of the register; IND updates it monthly) | IND register | 1.0 | 60 d | **Radar (unique)** |
| Job post mentioning visa sponsorship, relocation, 30% ruling, "English-speaking" | job boards / careers pages | 0.8 | 30 d | **Radar (unique)** |
| New foreign entrant / new NL office | NFIA news, KvK new establishments | 0.8 | 60 d | Radar |
| Seasonal window (e.g. internship intake → contact in April–May) | mined from call transcripts | 0.6 | 30 d | **Radar (unique)** |
| Closed-lost re-engage date (set by loss reason) | HubSpot | 0.7 | 30 d | Radar → Amplemarket |
| New HR / People / TA / Mobility leader | Amplemarket job changes | 0.7 | 21 d | Amplemarket |
| Funding round | Amplemarket | 0.6 | 45 d | Amplemarket |
| Headcount growth spike (3 months) | Amplemarket | 0.5 | 45 d | Amplemarket |
| Engaged with competitor post | Amplemarket | 0.4 | 14 d | Amplemarket |
| Follows Settly on LinkedIn | Amplemarket | 0.2 | 14 d | Amplemarket |

Strengths are hypotheses until the closed-won backtest (TODO) and 4–6 weeks of reply data by signal type.

### 3.4 Weekly allocation ("Monday list")

1. **Eligible** = passes fit gates · not customer / open opp / active sequence · `cooldown_until` passed · not
   touched in 30 days.
2. **Rank** by priority. Take the top N per rep up to capacity (~100 people/week/person ≈ 30–35 accounts at
   3 contacts each).
3. **Keep the owner** if the account has one (HubSpot owner); only unowned accounts are split by load.
4. **After the sequence:** no reply → `cooldown` 120 days, then re-enter with a new angle/contact, max 3 attempts
   a year; negative reply → `nurture` with a date; meeting → `opportunity`.

**Why this fixes "running out of companies":** a SAM of ~1,250 with a 120-day cooldown supports ~3 attempts per
account per year ≈ 3,750 account-attempts ≈ **~70 accounts a week**, which is ~200 people a week at 3 contacts.
The SOM of ~440 alone supports only ~25–35 accounts a week. The pool lasts if it is *re-worked on timing*, not
burned once. (Open question: is the 200/week target companies or people? The interviews say both.)

### 3.5 How it gets into Amplemarket (three lanes, confirmed in docs)

| Lane | Mechanism | Use for |
|---|---|---|
| **A. HubSpot as carrier** (recommended) | Write `radar_tier`, `radar_fit_score`, `radar_top_signal`, `ind_sponsor`, `kvk_number`, `fte_cohort` as HubSpot company properties → sync into Amplemarket account custom fields. Active HubSpot lists "Radar – this week – Paul / Mahshad" → Duo agent with **CRM-based filter** on that list → Duo finds the right people (persona) and drafts sequences, routed to the HubSpot owner | The weekly list. Works because HubSpot stays either way |
| **B. Custom API signals** | Radar posts its own signals (new IND sponsor, job-post keyword hit, seasonal window, closed-lost re-engage) to Duo via webhook with domain + reason text; Duo suggests contacts and uses the reason as context | Settly-specific timing between Mondays |
| **C. Lead list `titles_and_company`** | Push domain + target titles + context columns (tier, signal, cohort) as a lead list; use columns as sequence variables | Fallback / batch campaigns per FTE cohort |

Plus: HubSpot → Amplemarket **exclusion pull** filtered on lifecycle stage (customer, open opportunity), and Duo
agents restricted to the Radar list so off-ICP followers stop flooding the feed.

### 3.6 Where the account table lives

| Phase | Home | Why |
|---|---|---|
| 0 (now, 2 weeks) | Local CSV in `data/` + a Claude script; push by hand | Prove fit + timing with real replies before building anything |
| 1 (after tool decision) | HubSpot company properties = system of record; Radar script writes them weekly | HubSpot stays; Amplemarket reads it; tool-agnostic if Chrono wins |
| 2 (only if justified) | Supabase table + scheduled job + small review UI | When signal volume or the eval set needs it |

## 4. Plan and metrics

| Step | Output | Metric | Depends on tool decision? |
|---|---|---|---|
| 1. Build `radar_accounts` v0: IND register → KvK → domain → match to Amplemarket and HubSpot | Coverage number (Amplemarket vs ground truth, by FTE band) + status per account | Coverage %; SAM count | No |
| 2. Backtest fit on the ~35 customers + recent closed-lost | Calibrated weights, tier cut-offs | Tier 1+2 contains ≥ 70% of customers | No |
| 3. Signal inventory: Mahshad's list + transcripts + the table above; monthly IND register diff and job-post keyword scan | `radar_signals` v0 | Signal accuracy (manual check) ≥ 90% vs ~80% today | No |
| 4. Monday list v1 for 4 weeks, pushed by hand | 30–35 accounts per rep per week | Positive reply rate by signal vs 1% baseline; meetings/week | No |
| 5. Wire lanes A + B, exclusion pull, cooldown workflow | Automated weekly flow | Time per account (~2 min today) and meetings/week | **Yes** |

## 5. Risks and open points

- **Email consent in NL.** Research flagged that the Dutch Telecommunicatiewet art. 11.7 requires opt-in for
  commercial email, also to legal persons since 2021, with exceptions (existing customers; possibly contact
  details a company published for this purpose). **Not verified; needs a legal check** before scaling
  email-first sequences. LinkedIn and phone plays to BVs are likely lower-risk, also to confirm.
- **Unverified Amplemarket capabilities to test in the trial:** how often a HubSpot list used as a Duo filter
  refreshes; whether any HubSpot company property can be filtered in Accounts; which plan includes Custom API
  signals and the API ($600/mo Startup plan lists Duo, signals, workflows, CRM integration).
- **No job-post keyword search in Amplemarket** (job openings API returns titles only). Keyword signals
  (visa, relocation, 30% ruling) must come from our side → lane B.
- **"Decision-making in NL"** cannot be derived from any source automatically; proxy with parent country and a
  manual check for Tier 1 only.
- **Owner conflicts** between Amplemarket and HubSpot must be resolved before any automation.

## Sources

- Amplemarket workspace via MCP (`list_accounts`, `get_account`, `list_duo_leads`, `list_lead_lists`,
  `list_workflows`, `list_territories`, `list_personas`), 25 Nov 2026. No credits used, nothing written.
- Amplemarket docs: [Accounts API](https://docs.amplemarket.com/api-reference/accounts/get-accounts.md) ·
  [Lead lists](https://docs.amplemarket.com/guides/lead-lists.md) ·
  [Exclusion lists](https://docs.amplemarket.com/guides/exclusion-lists.md) ·
  [HubSpot integration](https://knowledge.amplemarket.com/articles/8661663156-integrating-with-hubspot) ·
  [Custom API signals](https://knowledge.amplemarket.com/articles/6200724072-custom-api-signals) ·
  [Duo on a specific company list](https://knowledge.amplemarket.com/articles/9651032681-how-to-track-duo-copilot-signals-for-a-specific-list-of-companies) ·
  [Workflow webhooks](https://knowledge.amplemarket.com/articles/8519711847-webhook-triggers-http-request-actions-in-workflows) ·
  [Territories](https://knowledge.amplemarket.com/articles/6619751638-territories) ·
  [Pricing](https://www.amplemarket.com/pricing)
- Practice: Clay ([tier 1](https://www.clay.com/blog/how-clay-identifies-tier-1-accounts),
  [territories](https://www.clay.com/blog/sales-territory-planning),
  [TAM sourcing](https://www.clay.com/guides/how-to-do-tam-sourcing),
  [University](https://university.clay.com/courses/tam-sourcing)) ·
  [Unify scoring](https://www.unifygtm.com/explore/composite-account-scoring-signal-led-outbound) ·
  [Common Room](https://commonroom.io/blog/account-prioritization) ·
  [UserGems backtest](https://www.usergems.com/the-ai-for-outbound-aeo-hub/custom-scoring-model-built-on-closed-won-data-how-it-works-and-how-to-validate-it) ·
  [Jordan Crawford / Pavilion](https://www.joinpavilion.com/blog/the-man-who-mastered-ai-gtm-meet-jordan-crawford)
- GDPR / NL: [KvK direct marketing](https://www.kvk.nl/en/about-kvk/direct-marketing-and-the-law/) ·
  [CJEU KNLTB ruling (CMS)](https://cms.law/en/nld/legal-updates/european-court-overrules-dutch-data-protection-authority-a-purely-commercial-interest-can-constitute-a-lawful-basis-for-the-processing-of-personal)
