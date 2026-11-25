import { AMP_FUNNEL, AMP_GAPS } from "@/data/market";
import { fmt } from "@/lib/format";
import { WarningCircle } from "@phosphor-icons/react/dist/ssr";

const top = Math.log10(AMP_FUNNEL[0].count);

export function AmpFunnel() {
  return (
    <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
      <ol className="surface p-5 sm:p-8">
        {AMP_FUNNEL.map((step, i) => {
          const width = 18 + (Math.log10(step.count) / top) * 82 * (i === 0 ? 1 : 0.94);
          return (
            <li key={step.id} className="rise grid gap-2 py-3 first:pt-0 last:pb-0 sm:grid-cols-[1fr_220px] sm:items-center sm:gap-6" style={{ "--i": i } as React.CSSProperties}>
              <div className="flex h-11 items-center gap-3">
                <div
                  className="grow-x h-full rounded-lg bg-src-amp"
                  style={{ width: `${width * 0.78}%`, opacity: 0.3 + (i / (AMP_FUNNEL.length - 1)) * 0.7, "--i": i } as React.CSSProperties}
                />
                <span className="tabular shrink-0 text-lg font-display font-semibold">{fmt(step.count)}</span>
              </div>
              <div className="text-sm leading-snug">
                <span className="font-semibold">{step.label}</span>
                <span className="block text-muted-foreground">{step.filter}</span>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="rounded-[18px] bg-warn-soft p-5 sm:p-8">
        <div className="flex items-center gap-2 text-warn">
          <WarningCircle size={22} weight="bold" aria-hidden />
          <h3 className="text-lg font-display font-semibold">What Amplemarket can&apos;t filter</h3>
        </div>
        <ul className="mt-4 space-y-4 text-sm leading-relaxed">
          {AMP_GAPS.map((g) => (
            <li key={g.title}>
              <span className="font-semibold">{g.title}.</span> <span className="text-foreground/80">{g.body}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
