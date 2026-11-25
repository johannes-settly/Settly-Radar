# TAM / SAM / SOM: sales slide vs Amplemarket vs independent estimate

*25 Nov 2026 · Johannes + Claude · status: draft for Marieke*

**Question:** how many companies can Settly realistically sell to in the Netherlands, and does that market sustain the
weekly pipeline math (200 prospected, 30 added, 3 meetings a week; 21 new companies for ~€2.1M H1 ACV)?

Dashboard: `dashboard/` (run `npm --prefix dashboard run dev`).

## 1. Sales slide (input from sales)

| Layer | Number | Definition |
|---|---|---|
| TAM | ~19,000 **hires** / yr | Skilled international hires moving to NL (30% ruling arrivals, Ministry of Finance) |
| SAM | ~1,400 companies | Hiring 5+ internationals a year (~1,200) + ~200 new to NL per year |
| SOM | ~450 companies | Best-fit 2027 focus, incl. ~100 new to NL. Plan: win 21 (~5%) |

Clients: ~35 → ~56 (2.5% → 4% of SAM). Sources on slide: Ministry of Finance (30% ruling), IND register (12,984
recognised sponsors, Sep 2026), Invest in Holland (180 foreign companies in 2025), HubSpot review of 2,399 companies.

**Unit issue:** TAM is in hires and SAM/SOM in companies, so the layers are not nested. Share-of-TAM (1.3% → 2.7%) is
a share of hires, not of companies.

## 2. Amplemarket (25 Nov 2026, exact totals via MCP `search_companies`)

| Query | Filters | Count |
|---|---|---|
| Q1 | Location = Netherlands | 302,995 |
| Q2 | + 11+ employees | 40,640 |
| Q3 | + 51+ employees | 10,195 |
| Q4 | + 201+ employees | 3,010 |
| Q7 | Q3 + headcount growth ≥10% / 12 mo | 861 |
| Q8 | Q3 + open roles (20 generic job titles) | 4,331 |
| Q9 | NL, 51–1,000 FTE, growth ≥10%, open roles | 384 |

Q3 by size: 51–200: 7,185 · 201–500: 1,436 · 501–1,000: 549 · 1,001–5,000: 709 · 5,001–10,000: 148 · 10,001+: 168.

**What Amplemarket cannot filter:** HQ vs office (one location tag), decision-making in NL, international hiring /
IND sponsor / 30% ruling, multinational flag, industry exclusions (the auto persona has these, search does not).
5 of 15 sampled Q9 companies are already on Settly's exclusion list, so the net-new share of 384 is lower.

Mapping used on the dashboard: TAM ≈ Q3, SAM ≈ Q7, SOM ≈ Q9. These are proxies; Amplemarket does not see the core
ICP signal (hiring internationals).

## 3. Independent estimate (official NL sources)

### Source checks on the slide

| Slide claim | What the source says | Verdict |
|---|---|---|
| ~19k arrivals / yr (30% ruling) | 19,254 was the **2016** inflow. 2017: 22,811 · 2018: 27,579 · 2019: 29,658 · 2020: 22,742 · 2021: 30,884 · **2022: 46,042**. Total users 2023: 114,508 (SEO 2024 table 3.7; Kamervragen nr. 1773) | Outdated, and counts hires |
| 12,984 IND recognised sponsors (Sep 2026) | 13,089 rows in the IND labour register on 3 Nov 2026 | Correct |
| 180 foreign companies set up or expanded in NL (2025) | 180 NFIA-assisted *projects*, ~25–30% of them expansions → ~130 new entrants | Roughly right, loosely worded |
| ~1,200 companies hiring 5+ internationals / yr | No public distribution. Almost half of sponsors bring in one kennismigrant a year (Eerste Kamer, July 2025) | Plausible, unsourced |

### Supporting data

- Non-EU kennismigranten (CBS 84809NED): 26,180 (2022) → 21,550 (2023) → 16,085 (2024) → 13,905 (2025), down 47%.
- IND Kennis & Talent applications: 25,870 (2023) → 21,730 (2024) → 19,490 (2025).
- 30% ruling users by employer size (SEO 2024, table 3.4): >250 FTE 58% · 50–250: 20% · 10–49: 17% · <10: 5%.
- CBS companies (86281NED, 2026 Q4): 50–99: 7,340 · 100–249: 4,845 · 250+: 3,780 → ~16k with 50+.
- EU/EFTA labour immigrants (CBS 84808NED): 48,070 (2022), 40,965 (2024). These people don't need a sponsor, so they are a broader pool outside the IND data.
- Staffing firms: 277 sponsors employed ~7% of kennismigranten (1 Jan 2024; Kamerstuk via search, not opened).

### Estimate and method

| Layer | Estimate | Range | Method |
|---|---|---|---|
| TAM (hires) | ~31k / yr | 26k–38k | 2022 inflow 46,042. EU share (~32%) held flat; non-EU share scaled by the drop in kennismigranten from 2022 to 2025 (×0.53) |
| TAM (companies) | ~13,100 | 11,700–16,000 | IND recognised sponsors, up to ~16k when companies with 50+ FTE that hire only EU nationals are added |
| SAM | ~1,250 | 1,000–1,650 | Repeat hirers: assume ~7–9k sponsors are active each year and hiring per sponsor follows a Pareto curve (α 1.1–1.3), so 860–1,530 hire 5+ a year. Add ~130 new foreign entrants (NFIA) |
| SOM | ~440 | 350–550 | SAM × 35–50% with NL HQ and decision-making in NL, minus staffing firms, universities and ~35 current clients |

**Confidence:** high for the TAM inputs, low for SAM and SOM, which are modelled, not counted. SAM and SOM can only be
validated with Settly's own data (hires per year at current clients) or an IND tabulation of kennismigranten per
sponsor (Woo request).

### Agreement across sources

- **SOM:** slide 450 · Amplemarket 384 · estimate 440 (350–550). All three agree.
- **SAM:** slide 1,400 · estimate 1,250 (1,000–1,650) agree. Amplemarket's 861 measures growth, not hiring internationals.
- **TAM:** the sources disagree because each counts a different unit. Pick one unit.

### Where Amplemarket's data comes from (checked 25 Nov 2026)

- **Company records:** "solely based on publicly available professional profiles" (GDPR page). The records are keyed on the LinkedIn URL, so LinkedIn is the backbone (inferred). Size is self-reported. HQ comes from an `is_primary` location flag whose method is not published. Industry is given as US SIC codes, with no SBI codes or KvK numbers.
- **Raw source types** (data-broker notice): public records, company websites and directories, forums, data resellers, Amplemarket's own customers, survey firms, event lists, website and email tracking. **No vendors are named** anywhere public.
- **Contacts:** a multi-provider waterfall. Amplemarket claims a bounce rate under 3% and 96.5% phone accuracy, but gives no method.
- **Signals (Duo):** hiring, job changes, funding, news, G2 reviews, website visits and tech adoption, scanned daily. The upstream sources are not disclosed. Job openings are a signal, not a field on the company record.
- **Coverage claims:** 20M+ companies, 200M+ contacts, 70M+ record updates a week. No NL coverage figure is published. Data is hosted in the US under the EU-US DPF, on a legitimate-interest basis.
- **So what:** official NL sources capture the ICP signal (sponsoring internationals) but carry no timing. Amplemarket carries timing but not the ICP signal. Ask Amplemarket for its subprocessor list during the trial.
- Sources: amplemarket.com/legal/gdpr, /legal/data-broker-privacy-notice, /duo, /data-enrichment, docs.amplemarket.com (search-companies), sacra.com/c/amplemarket.

## 4. So what for the weekly pipeline

| Segment | Companies | Weeks at 30 new / wk | Weeks at 200 prospected / wk |
|---|---|---|---|
| Amplemarket SOM proxy | 384 | 13 | 1.9 |
| Slide SOM | 450 | 15 | 2.3 |
| Amplemarket SAM proxy | 861 | 29 | 4.3 |
| Slide SAM | 1,400 | 47 | 7 |

- The 200 prospected / week target exhausts even the slide's SAM in ~7 weeks. Either prospecting means re-working
  the same accounts over time (timing / signals), or the target is set against a much larger market than the SAM.
  This is likely why Mahshad "runs out of companies".
- 21 wins from a 450 SOM is 4.7%: it needs most SOM companies contacted in H1 and a ~27% meeting-to-win rate at
  3 meetings / week (78 meetings in 26 weeks).

- At 200 prospected / week, only the TAM of ~13k sponsors lasts about a year (65 weeks). That target only fits if
  prospecting runs at TAM level and qualification happens afterwards.
- **Where custom work pays off (hypothesis 1 and 3):** Amplemarket can't see international hiring. Matching the IND
  register (by KvK number) against Amplemarket and HubSpot gives the qualified list and measures coverage.

## 5. Open questions

1. Do we size TAM in companies (~13k IND sponsors) or in hires (~31k a year)? Pick one unit.
2. Is 5+ internationals a year the right SAM cut? Check hires per year at our ~35 clients in HubSpot.
3. Do Dutch entities of foreign groups count when HR decisions sit in NL? This is the biggest swing factor in the SOM.
4. Are staffing firms and universities in scope?
5. What is the re-contact cadence for a SOM of ~450 companies?
6. Match the IND register to Amplemarket and HubSpot to measure coverage (vs Sales Navigator's ~20%)?

**Depends on the pending tool decision:** the Amplemarket numbers and the matching approach apply only if
Amplemarket is chosen over Chrono (~end Nov).

## Sources

- Sales slide "A large market with room to grow" (shared by Johannes, 25 Nov 2026)
- Amplemarket MCP `search_companies`, run 25 Nov 2026 (company-level only, no credits used)
- SEO, "Kunde, kosten en keuzes" (June 2024): https://zoek.officielebekendmakingen.nl/blg-1150158.pdf
- Kamervragen 30%-regeling, Aanhangsel 2024–2025 nr. 1773: https://berthub.eu/tkconv/getraw/2025D13726
- IND openbaar register arbeid: https://ind.nl/nl/openbaar-register-erkende-referenten/openbaar-register-arbeid
- IND jaarcijfers 2025: https://ind.nl/nl/documenten/02-2026/ind-jaarcijfers-2025.pdf
- Eerste Kamer, Aanscherping eisen erkend referentschap (July 2025): https://eerstekamer.nl/9370000/1/j4nvgs5kjg27kof_j9vvkfvj6b325az/vmp3lh7fd7zv
- CBS StatLine 84809NED, 84808NED, 86281NED: https://opendata.cbs.nl
- NFIA results 2025: https://www.rijksoverheid.nl/actueel/nieuws/2026/02/12/aandeel-rd-binnen-buitenlandse-investeringen-neemt-toe-in-2025
