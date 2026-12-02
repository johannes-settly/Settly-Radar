# Duo setup: base lists + five Settly signals (1 Dec 2026)

**Idea.** Amplemarket's own Duo agents (job openings, headcount growth, news, funding, job changes, closed-lost reactivation)
are good at *when*, but generic about *who*. The Radar fixes the who and adds the signals Amplemarket cannot see:

1. **Base lists → Duo's own agents.** Upload the Radar's company lists as the "Current Company" filter on the existing
   native agents, so they fire only on companies in Settly's market.
2. **Five Custom API agents → Settly-only signals.** The Radar sends one company per POST; Duo picks the HR contacts,
   writes the message and routes it. Every agent is one signal type, so Duo's agent stats show which signal converts.

Why these five: they are the patterns behind the last 12 months of wins (`research/backtest-closed-won.md`).

| Agent | Fires on (Radar rule) | Behind which wins |
|---|---|---|
| Settly · Re-engage deal | HubSpot open / nurture / lost deal whose wait has passed (wait by loss reason), or open deal untouched 60 days | Kaleido, Polarsteps (€105k) |
| Settly · Not a sponsor yet | NL entity, NL ads for roles we relocate for, not on the IND register | EUCLYD, Orion (€120k) |
| Settly · New Dutch entity | New NL office / B.V. of a foreign company (NFIA, InnovationQuarter, Brainport; later KvK) | CCE, Nourish, Boundless (€70k) |
| Settly · New recognised sponsor | New on the IND register since the previous monthly version | Timing: first highly skilled migrants about to start |
| Settly · Fast hiring, small team | Under 100 staff, open NL roles we relocate for | 5 of 12 wins < 55 staff (€210k, overlaps) |

One company goes to one agent per week, in the order above, max 15 per agent per week. A company sent to Duo is skipped
for 90 days (`data/radar/pushed.json`), because Duo treats every POST as a new signal.

## Part 1: base lists for the native agents

Build: `python3 data/pipeline/12_find_domains.py` (web search for the names Amplemarket did not match, Firecrawl, stops at a 1,000-credit reserve), then `python3 data/pipeline/11_base_list.py` → `data/radar/duo_base_ind_<n>_<date>.csv` (lists of max 5,000, Amplemarket's limit per agent filter; one copy of each native agent per list) and `duo_base_presponsor_<date>.csv`
(download from the /radar page). Domains come from HubSpot or from Amplemarket company search, matched on the exact
company name in the Netherlands; customers and open deals are left out (Duo's CRM agents cover them).

| List | What | Size |
|---|---|---|
| IND sponsors | Recognised sponsors with a domain, 11–1,000 staff first, max 5,000 | see `duo_base_<date>.json` |
| Foreign HQ | Dutch branches found by web search under their global parent's domain (e.g. dhl.com) | 1,216 |
| Pre-sponsors | Hiring roles we relocate for, not on the IND register | small, grows with the weekly job pull |

In Amplemarket, for each native agent you keep (**Job openings, Headcount growth, News and events, Funding, Recent job
changes**): open the agent → **Filters** → Current Company → upload the CSV (domain column). For **Foreign HQ**, make separate copies of Job openings and Headcount growth with location Netherlands only and skip
News and Funding: the domain is the global parent, so global news would fire on every Dutch branch. Leave the agents that already
work on HubSpot data (Past customer / prospect job changes, Closed lost reactivation) as they are.

Suggested native-agent settings:
- **Job openings:** titles of roles Settly relocates for (engineers, developers, data, scientists, specialists), location Netherlands.
- **Headcount growth:** 6-month window, growing or hypergrowth, location Netherlands.
- **Recent job changes:** personas HR / People / Talent Acquisition / Global Mobility; a new HR lead reviews suppliers.
- **Turn off:** Followers of your company, Profile visits, Posts from competitors / thought leaders, G2 reviews, Slack.

## Part 2: create the five Custom API agents

For each agent: Settings → Duo Copilot → Agents → Create agent → **Custom API**.

1. **Signal:** agent name and signal label as in the table; target **Companies**. Copy the webhook URL into `.env` in the
   project root (keep it secret, anyone with the URL can post to it):
   ```
   DUO_WEBHOOK_REENGAGE=
   DUO_WEBHOOK_NOT_SPONSOR=
   DUO_WEBHOOK_NEW_ENTITY=
   DUO_WEBHOOK_NEW_SPONSOR=
   DUO_WEBHOOK_SMALL_FAST=
   ```
   Restart the dev server, then click **Send test** for that agent on /radar. During setup this is test data only and
   creates no leads. Map **company_domain** → Company domain and **company_name** → Company name. Leave "Generate leads even
   if enrichment fails" off.
2. **Filters:** personas HR, People, Talent Acquisition, Global Mobility; person location Netherlands. No company-size
   filter (the Radar already decided the company fits).
3. **Distribution:** only yourself while testing.
4. **Output:** personalization fields `why_now`, `evidence_quote`, `hiring`, `other_signals` (+ `previous_deal` for
   Re-engage). Then the prompt below.

### Fields the Radar sends

`company_name`, `company_domain`, `signal_type`, `why_now`, `evidence_quote`, `evidence_url`, `hiring`, `other_signals`,
`employees`, `location`, `previous_deal`, `fit`, `timing`, `priority`, `radar_key`, `radar_week`. All strings.

### Prompts (paste into "How this agent writes to the leads it finds")

Shared context for all five, put it first:
> Settly handles relocation for companies that hire internationally into the Netherlands: visas and the IND recognised
> sponsor process, housing, registration and onboarding of new hires and their families. Write to an HR, People, Talent
> Acquisition or Global Mobility person. Short, plain, no hype, one clear ask for a 20-minute call. Never invent facts:
> only use what is in the fields.

**Settly · Re-engage deal**
> These companies talked to Settly before; the deal went quiet, was lost or went to nurture, and enough time has passed
> to try again. `why_now` says why and how long ago; `previous_deal` says the stage. Open by referring to the earlier
> conversation without guilt-tripping, mention what changed (use `hiring` or `other_signals` if present), and ask
> whether relocation is on the table again this quarter.

**Settly · Not a sponsor yet**
> These companies hire for roles that often need relocation (see `hiring`, `evidence_quote`) but are not a recognised
> sponsor with the IND yet. Without recognition every non-EU hire is slow and uncertain. Explain in one sentence that
> Settly can take them through the recognition and then handle the relocations, and that this is what we did for other
> fast-growing Dutch companies. Ask if international hiring is part of their plan this year.

**Settly · New Dutch entity**
> These are foreign companies that recently opened or announced an office or entity in the Netherlands (`why_now`,
> `evidence_url`). Their first hires and transfers to NL are coming. Congratulate briefly on the move, then offer to
> handle visas, housing and onboarding for the people they bring or hire, so the Dutch team is running sooner.

**Settly · New recognised sponsor**
> These companies just became recognised sponsors with the IND (`why_now`). That usually means the first highly
> skilled migrants are about to start. Congratulate them, then offer to make those first arrivals smooth: permits,
> housing, registration, family. Ask when their first international hire starts.

**Settly · Fast hiring, small team**
> These are smaller companies (`employees`) hiring several roles that often come from abroad (`hiring`,
> `evidence_quote`). A small HR team rarely has time for relocation. Reference the roles, say Settly handles the whole
> relocation so HR doesn't have to, and ask how many of these hires they expect from outside the Netherlands.

## Measuring it

- Duo's agent stats per agent = conversion per signal. Compare after 3–4 weeks with the native agents on the base list.
- Duo's daily lead limit per user caps how fast a batch turns into leads; 15 a week per agent keeps it inside the limit.
- Open: the re-engage waits per reason are guesses (check with Paul and Mahshad); "Not a sponsor yet" needs the 167
  unread job-search companies checked before it gets volume.
