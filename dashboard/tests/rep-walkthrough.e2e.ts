import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { z } from 'zod';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

test.setup('sign in as a Radar admin', { sessions: ['rep'], timeout: 300_000 }, async ({ app, browser, session }) => {
  await app.open('/login');
  console.log('>>> Sign in with Google in the open browser window (5 min).');
  for (let i = 0; i < 300; i++) {
    const url = await browser.url();
    if (!url.includes('/login') && !url.includes('accounts.google') && url.startsWith('http://localhost:3007')) break;
    await sleep(1000);
  }
  await expect(browser).toHaveURL(/localhost:3007\/(?!login)/);
  await session.save('rep');
});

const Review = z.object({
  whatIThinkThisPageIsFor: z.string(),
  whatIWouldDoHereThisMonday: z.string(),
  makesSense: z.array(z.string()),
  confusing: z.array(z.string()),
  missingForMe: z.array(z.string()),
  unclearWordsOrNumbers: z.array(z.string()),
  trustInTheNumbers1to5: z.number(),
});

async function readOnly(browser: { route: Function }) {
  await browser.route({ method: 'POST', url: /.*/ }, (r: { abort: () => Promise<void> }) => r.abort());
}

const pages = [
  { path: '/list', goal: 'Figure out which companies you should contact this week, why each one is on your list, what Duo vs Radar vs backfill means, and what would happen if you pushed. Switch the rep, try the filters, expand rows, open a company.' },
  { path: '/', goal: 'Understand what this overview tells you about your pipeline and the market, and whether you are on track for your weekly target.' },
  { path: '/signals', goal: 'Understand which buying signals fired, for which companies, and which ones you would act on first.' },
  { path: '/companies', goal: 'Find a company you would want to call and understand why Radar thinks it fits Settly. Open its detail page.' },
];

for (const p of pages) {
  test(`rep explores ${p.path}`, { session: 'rep' }, async ({ app, agent, browser }) => {
    await readOnly(browser);
    await app.open(p.path);
    await expect(browser).toHaveURL(new RegExp(`localhost:3007${p.path === '/' ? '/?$' : p.path}`));
    const act = await agent.act(`${p.goal} Pages and company detail pages can show a grey loading placeholder for up to 15 seconds: wait for content before judging. Rows may expand via a small chevron.`, { maxSteps: 30 });
    console.log(`\n### ${p.path} — what I did\n${act.summary}`);
    const review = await agent.extract(
      'As the sales rep, give honest, specific feedback on what you just explored. Quote exact labels and numbers from the screen.',
      { schema: Review },
    );
    console.log(`### ${p.path} — review\n${JSON.stringify(review, null, 2)}`);
    await expect(browser).toHaveURL(/localhost:3007/);
  });
}
