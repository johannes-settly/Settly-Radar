export function Section({
  eyebrow,
  title,
  lede,
  children,
}: {
  eyebrow?: string;
  title: string;
  lede?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-24">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 className="mt-2 max-w-3xl text-[28px] font-semibold leading-[1.1] sm:text-[36px]">{title}</h2>
      {lede && <p className="mt-3 max-w-[68ch] text-[17px] leading-relaxed text-muted-foreground">{lede}</p>}
      <div className="mt-8">{children}</div>
    </section>
  );
}
