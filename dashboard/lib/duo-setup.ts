export const SHARED_PROMPT =
  "Settly handles relocation for companies that hire internationally into the Netherlands: visas and the IND recognised sponsor process, housing, registration and onboarding of new hires and their families. Write to an HR, People, Talent Acquisition or Global Mobility person. Short, plain, no hype, one clear ask for a 20-minute call. Never invent facts: only use what is in the fields.";

export const AGENT_PROMPT: Record<string, string> = {
  "Settly · New recognised sponsor":
    "These companies just became recognised sponsors with the IND (`why_now`). That usually means the first highly skilled migrants are about to start. Congratulate them, then offer to make those first arrivals smooth: permits, housing, registration, family. Ask when their first international hire starts.",
  "Settly · Not a sponsor yet":
    "These companies hire for roles that often need relocation (see `hiring`, `evidence_quote`) but are not a recognised sponsor with the IND yet. Without recognition every non-EU hire is slow and uncertain. Explain in one sentence that Settly can take them through the recognition and then handle the relocations, and that this is what we did for other fast-growing Dutch companies. Ask if international hiring is part of their plan this year.",
  "Settly · New Dutch entity":
    "These are foreign companies that recently opened or announced an office or entity in the Netherlands (`why_now`, `evidence_url`). Their first hires and transfers to NL are coming. Congratulate briefly on the move, then offer to handle visas, housing and onboarding for the people they bring or hire, so the Dutch team is running sooner.",
  "Settly · Fast hiring, small team":
    "These are smaller companies (`employees`) hiring several roles that often come from abroad (`hiring`, `evidence_quote`). A small HR team rarely has time for relocation. Reference the roles, say Settly handles the whole relocation so HR doesn't have to, and ask how many of these hires they expect from outside the Netherlands.",
  "Settly · Re-engage deal":
    "These companies talked to Settly before; the deal went quiet, was lost or went to nurture, and enough time has passed to try again. `why_now` says why and how long ago; `previous_deal` says the stage. Open by referring to the earlier conversation without guilt-tripping, mention what changed (use `hiring` or `other_signals` if present), and ask whether relocation is on the table again this quarter.",
};

export function setupSteps(agent: string, env: string) {
  return [
    { title: "Create the agent", body: `In Amplemarket: Settings → Duo Control Center → Duo Copilot → Agents → Create agent → Custom API signals (under Build your own). Agent name and Signal label: “${agent}”. Signal target: Companies.` },
    { title: "Save the webhook URL", body: `Copy the URL under Configure webhook. Add it as ${env} to the .env in the repo root and to Vercel (Production), restart the dev server, then press Send test on this row. Amplemarket confirms on the Signal step when the test data arrives. Until you press Create Agent, everything sent is test data and makes no leads.` },
    { title: "Check the enrichment mappings", body: "They appear after the test data arrives. Check company_domain → Company domain and company_name → Company name. Leave “Generate leads even if enrichment fails” off." },
    { title: "Filters", body: "Next step → Filters: titles or personas HR, People, Talent Acquisition and Global Mobility; person location Netherlands; 2 contacts per company if the option is there. No company-size filter: the Radar already decided the company fits." },
    { title: "Distribution", body: "Only yourself while testing. Switch to Paul and Mahshad once the first real batch looks right." },
    { title: "Output and create", body: "AI personalization fields: why_now, evidence_quote, evidence_url, hiring, other_signals (and previous_deal for Re-engage). Paste the prompt below into “How this agent writes to the leads it finds”, then press Create Agent. From then on every company the Radar sends is a real signal." },
  ];
}
