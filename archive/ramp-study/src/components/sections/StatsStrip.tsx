import { STATS } from "@/lib/content";
import { Reveal } from "@/components/ui/Reveal";

/** Customer proof row: abstract logo tiles with a headline figure, plus one dark feature tile. */
export function StatsStrip() {
  return (
    <section aria-labelledby="proof-heading" className="container-page pb-28">
      <Reveal>
        <h2 id="proof-heading" className="max-w-[760px] text-[22px] leading-7 sm:text-lead">
          Join 85,000 ambitious companies growing 3.2× faster than the average.
        </h2>
      </Reveal>
      <Reveal delay={0.1} className="mt-10">
        <ul className="grid grid-cols-2 overflow-hidden rounded-xl border border-line sm:grid-cols-3 lg:grid-cols-7">
          {STATS.map((s) => (
            <li key={s.name} className="group flex h-[170px] flex-col justify-between border-b border-r border-line p-4 transition-colors duration-300 ease-ramp hover:bg-canvas lg:h-[200px] lg:border-b-0">
              <span className="flex items-center gap-2 text-sm text-muted">
                <span aria-hidden="true" className="size-5 rounded-md bg-ink/90 transition-transform duration-300 group-hover:rotate-12" />
                {s.name}
              </span>
              <span>
                <span className="block text-[28px] leading-8 tracking-[-0.02em]">{s.figure}</span>
                <span className="text-sm text-muted">{s.note}</span>
              </span>
            </li>
          ))}
          <li className="col-span-2 flex h-[170px] flex-col justify-end bg-[linear-gradient(160deg,#2a2622,#0c0a08)] p-5 text-white sm:col-span-3 lg:col-span-1 lg:h-[200px]">
            <span className="text-sm text-white/70">Faster close</span>
            <span className="text-[28px] leading-8 tracking-[-0.02em]">4× quicker</span>
          </li>
        </ul>
      </Reveal>
    </section>
  );
}
