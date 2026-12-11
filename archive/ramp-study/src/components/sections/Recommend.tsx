"use client";

import { useId, useState, type FormEvent } from "react";
import { RECOMMEND_CHIPS, RECOMMEND_RESULTS } from "@/lib/content";
import { Reveal } from "@/components/ui/Reveal";

const SITE = /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/.*)?$/i;

/** Interactive picker: choose pain points, get matching modules. Runs fully client-side. */
export function Recommend() {
  const id = useId();
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<readonly string[] | null>(null);

  const toggle = (chip: string) =>
    setPicked((cur) => (cur.includes(chip) ? cur.filter((c) => c !== chip) : [...cur, chip]));

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const site = String(new FormData(e.currentTarget).get("site") ?? "").trim();
    if (!SITE.test(site)) return setError("Enter your company website, like company.com.");
    if (picked.length === 0) return setError("Pick at least one thing you’d like to spend less time on.");
    setError(null);
    setResults(picked);
  }

  return (
    <section aria-labelledby="rec-heading" className="pb-28">
      <div className="relative mx-auto max-w-[1440px] overflow-hidden rounded-t-2xl py-20"
        style={{ background: "radial-gradient(55% 70% at 25% 30%, #ddd9d4, transparent), radial-gradient(45% 60% at 80% 70%, #cdc8c2, transparent), #f0eeeb" }}>
        <Reveal className="relative mx-auto w-full max-w-[644px] px-4">
          <h2 id="rec-heading" className="text-center text-[34px] leading-10 tracking-[-0.02em] sm:text-h2 sm:leading-[50px]">See recommendations<br />for your business.</h2>
          <form onSubmit={onSubmit} noValidate className="mt-10">
            <label htmlFor={`${id}-site`} className="sr-only">Company website</label>
            <input id={`${id}-site`} name="site" type="text" inputMode="url" placeholder="Company website"
              className="h-[60px] w-full rounded-md border border-line bg-white px-6 text-lg outline-none placeholder:text-muted focus:border-ink" />
            <fieldset className="mt-8">
              <legend className="mb-3 text-sm">What would you like to spend less time on?</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {RECOMMEND_CHIPS.map((chip) => (
                  <button key={chip} type="button" aria-pressed={picked.includes(chip)} onClick={() => toggle(chip)}
                    className="h-[52px] rounded-md bg-white px-2 text-base ring-1 ring-transparent transition-all duration-200 ease-ramp hover:-translate-y-0.5 aria-pressed:bg-ink aria-pressed:text-white">
                    {chip}
                  </button>
                ))}
              </div>
            </fieldset>
            <button type="submit" className="mt-8 h-[51px] w-full rounded-md bg-night text-base text-white transition-colors duration-300 ease-ramp hover:bg-night-hover">
              Get my recommendations
            </button>
            <p role="alert" className="mt-3 min-h-5 text-center text-sm text-[#b91c1c]">{error}</p>
          </form>
          {results && (
            <ul aria-label="Your recommendations" className="mt-2 grid gap-2 sm:grid-cols-2">
              {results.map((r) => (
                <li key={r} className="rounded-md bg-white p-4 text-sm">
                  <span className="block text-base">{RECOMMEND_RESULTS[r].title}</span>
                  <span className="text-muted">{RECOMMEND_RESULTS[r].blurb}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-6 text-center text-xs text-ink/80">Suggestions are generated locally in this design study.</p>
        </Reveal>
      </div>
    </section>
  );
}
