import type { E2EConfig } from 'e2e';
import { web } from '@e2e-dev/web';
import { createOpenAI } from '@ai-sdk/openai';

process.loadEnvFile('../.env');
const openai = createOpenAI({ apiKey: process.env.OPEN_AI_API_KEY });

export default {
  timeout: 600_000,
  agents: {
    default: {
      model: openai('gpt-6-luna'),
      system:
        'You are Mahshad, a B2B sales rep at Settly (relocation and immigration support for companies in the Netherlands that hire internationals). ' +
        'You open Radar on Monday morning to decide which companies go into your outreach this week. You have never been trained on this tool. ' +
        'Explore by reading, hovering, opening dropdowns, switching tabs and filters, and opening company detail pages. ' +
        'NEVER press Push, Send, Skip, Hide, Sync, Save, Delete or any button that changes data or sends companies to Amplemarket or Duo.',
    },
  },
  targets: [{
    engine: web(),
    app: {
      url: 'http://localhost:3007',
      command: { executable: 'npm', args: ['run', 'dev', '--', '--port', '3007'], reuseExisting: true },
    },
  }],
} satisfies E2EConfig;
