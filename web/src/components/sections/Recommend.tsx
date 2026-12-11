"use client";

import { useId, useState, type FormEvent } from "react";
import { matchRecall } from "@/lib/alerts";
import { RECOMMEND_CHIPS, RECOMMEND_RESULTS } from "@/lib/content";
import { Reveal } from "@/components/ui/Reveal";

interface Result { title: string; blurb: string }

/** Interactive picker: say what you bought and what worries you, get the matching tools. Runs fully in the browser. */
export function Recommend() {
  const id = useId();
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<readonly Result[] | null>(null);

  const toggle = (chip: string) =>
    setPicked((cur) => (cur.includes(chip) ? cur.filter((c) => c !== chip) : [...cur, chip]));

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const item = String(new FormData(e.currentTarget).get("item") ?? "").trim();
    if (item.length < 2) return setError("Enter what you bought, like a kettle or a tent.");
    if (picked.length === 0) return setError("Pick at least one thing that worries you.");
    setError(null);
    const out: Result[] = picked.map((p) => RECOMMEND_RESULTS[p]);
    const recall = matchRecall(item);
    if (recall) out.unshift({ title: "Possible recall match (demo)", blurb: `${recall.title}. This is a made-up demo notice, not a real recall.` });
    setResults(out);
  }

  return (
    <section aria-labelledby="rec-heading" className="pb-28">
      <div className="relative mx-auto max-w-[1440px] overflow-hidden rounded-t-2xl py-20"
        style={{ background: "radial-gradient(55% 70% at 25% 30%, #dfe4ff, transparent), radial-gradient(45% 60% at 80% 70%, #d7dcf5, transparent), #f0eeeb" }}>
        <Reveal className="relative mx-auto w-full max-w-[644px] px-4">
          <h2 id="rec-heading" className="text-center text-[34px] leading-10 tracking-[-0.02em] sm:text-h2 sm:leading-[50px]">See what we would<br />watch for you.</h2>
          <form onSubmit={onSubmit} noValidate className="mt-10">
            <label htmlFor={`${id}-item`} className="sr-only">What did you buy?</label>
            <input id={`${id}-item`} name="item" type="text" placeholder="What did you buy? Try “air fryer”"
              className="h-[60px] w-full rounded-md border border-line bg-white px-6 text-lg outline-none placeholder:text-muted focus:border-ink" />
            <fieldset className="mt-8">
              <legend className="mb-3 text-sm">What worries you about it?</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {RECOMMEND_CHIPS.map((chip) => (
                  <button key={chip} type="button" aria-pressed={picked.includes(chip)} onClick={() => toggle(chip)}
                    className="min-h-[52px] rounded-md bg-white px-2 py-2 text-base leading-5 ring-1 ring-transparent transition-all duration-200 ease-ramp hover:-translate-y-0.5 aria-pressed:bg-ink aria-pressed:text-white">
                    {chip}
                  </button>
                ))}
              </div>
            </fieldset>
            <button type="submit" className="mt-8 h-[51px] w-full rounded-md bg-night text-base text-white transition-colors duration-300 ease-ramp hover:bg-night-hover">
              Show me what you&apos;d watch
            </button>
            <p role="alert" className="mt-3 min-h-5 text-center text-sm text-danger">{error}</p>
          </form>
          {results && (
            <ul aria-label="What we would watch" className="mt-2 grid gap-2 sm:grid-cols-2">
              {results.map((r) => (
                <li key={r.title} className="rounded-md bg-white p-4 text-sm">
                  <span className="block text-base">{r.title}</span>
                  <span className="text-muted">{r.blurb}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-6 text-center text-xs text-ink/80">Suggestions are generated in your browser. Recall matches use demo notices only.</p>
        </Reveal>
      </div>
    </section>
  );
}
