import { WATCH } from "@/lib/content";
import { Icon } from "@/components/ui/Icon";
import { Reveal } from "@/components/ui/Reveal";

/** What ConsumerShield watches: six capability tiles plus one dark tile. */
export function StatsStrip() {
  return (
    <section id="watch" aria-labelledby="watch-heading" className="container-page scroll-mt-20 pb-28">
      <Reveal>
        <h2 id="watch-heading" className="max-w-[760px] text-[22px] leading-7 sm:text-lead">
          Six things worth watching after you buy. One place that remembers them.
        </h2>
      </Reveal>
      <Reveal delay={0.1} className="mt-10">
        <ul className="grid grid-cols-2 overflow-hidden rounded-xl border border-line sm:grid-cols-3 lg:grid-cols-7">
          {WATCH.map((s) => (
            <li key={s.name} className="group flex h-[170px] flex-col justify-between border-b border-r border-line p-4 transition-colors duration-300 ease-ramp hover:bg-canvas lg:h-[200px] lg:border-b-0">
              <span className="flex items-center gap-2 text-sm">
                <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-md bg-shield-soft text-shield transition-transform duration-300 group-hover:rotate-6"><Icon name={s.icon} /></span>
                {s.name}
              </span>
              <span className="text-sm text-muted">{s.note}</span>
            </li>
          ))}
          <li className="col-span-2 flex h-[170px] flex-col justify-end bg-[linear-gradient(160deg,#2a2622,#0c0a08)] p-5 text-white sm:col-span-3 lg:col-span-1 lg:h-[200px]">
            <span className="text-sm text-white/70">You decide</span>
            <span className="text-[22px] leading-7 tracking-[-0.02em]">Nothing is sent for you</span>
          </li>
        </ul>
      </Reveal>
    </section>
  );
}
