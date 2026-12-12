import { Reveal } from "@/components/ui/Reveal";

const COLUMNS = [
  { title: "Where it comes from", body: "Recalls come from the U.S. Consumer Product Safety Commission and, for food, openFDA. Return and warranty dates come from the store and maker pages we link, shown with the date we read them." },
  { title: "What it cannot tell you", body: "A search that finds nothing is not proof an item is safe. Receipt names are often abbreviated, so a match stays possible until you compare the model and serial. Dates are estimates unless a source confirms them, and coverage is small: one retailer and four manufacturers." },
  { title: "What stays with you", body: "Your file is read once on the server and never saved. Typed details and claim drafts stay in this browser. Claim messages are never sent to stores. You copy them yourself." },
] as const;

export function EvidenceLimits() {
  return (
    <section id="limits" aria-labelledby="limits-heading" className="container-page scroll-mt-20 pb-28">
      <Reveal>
        <h2 id="limits-heading" className="max-w-[760px] text-[26px] leading-8 tracking-[-0.015em] sm:text-lead">Where this comes from, and what it cannot tell you</h2>
        <div className="mt-8 grid gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-3">
          {COLUMNS.map((c) => (
            <div key={c.title} className="bg-white p-6">
              <h3 className="text-base">{c.title}</h3>
              <p className="mt-3 text-sm leading-6 text-muted">{c.body}</p>
            </div>
          ))}
        </div>
      </Reveal>
    </section>
  );
}
