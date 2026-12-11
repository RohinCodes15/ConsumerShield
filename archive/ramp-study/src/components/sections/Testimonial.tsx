"use client";

import { useRef } from "react";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";

export function Testimonial() {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <section aria-labelledby="intel-heading" className="container-page pb-28">
      <Reveal className="text-center">
        <h2 id="intel-heading" className="mx-auto max-w-[1100px] text-[30px] leading-9 tracking-[-0.015em] sm:text-h2 sm:leading-[50px]">
          Built on the experience of 85k+ finance teams.<br /><span className="text-muted">One platform for the agentic era.</span>
        </h2>
        <Button href="#" variant="lime" size="md" className="mt-8">Explore the platform</Button>
      </Reveal>

      <Reveal className="mt-20 grid gap-8 lg:grid-cols-[1fr_1.35fr]">
        <figure className="flex flex-col justify-between gap-10">
          <p className="text-lead leading-8 text-[22px] sm:text-lead">
            Introducing Plinth. <span className="text-muted">The operating system built for today’s finance teams.</span>
          </p>
          <div>
            <blockquote className="text-lg leading-7">“Plinth finally automated what we always knew was coming — and did it reliably, every single time.”</blockquote>
            <figcaption className="mt-5"><span className="block">Tyler Reed</span><span className="text-sm text-muted">President, Specialized Accounting</span></figcaption>
            <a href="#" className="group mt-6 inline-flex items-center gap-2 text-muted transition-colors hover:text-ink">
              Read their story <span aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1">→</span>
            </a>
          </div>
        </figure>

        <div className="relative min-h-[360px] overflow-hidden rounded-xl bg-sand sm:min-h-[480px]">
          <div aria-hidden="true" className="absolute inset-x-0 top-[34%] h-40 bg-[radial-gradient(50%_100%_at_50%_100%,#e4f222cc,transparent)]" />
          <p aria-hidden="true" className="absolute inset-x-0 top-[22%] text-center text-[84px] leading-none tracking-[-0.05em] [mask-image:linear-gradient(#000_55%,transparent_85%)] sm:text-[120px]">Plinth</p>
          <button type="button" onClick={() => dialog.current?.showModal()}
            className="absolute bottom-5 right-5 flex h-14 items-center gap-2 rounded-full bg-ink/15 px-6 text-white backdrop-blur transition-colors duration-300 hover:bg-ink/30">
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5l9 5.5-9 5.5z" fill="currentColor" /></svg>
            Watch video
          </button>
        </div>
      </Reveal>

      <dialog ref={dialog} aria-label="Customer story video" onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="m-auto w-[min(900px,92vw)] rounded-xl bg-night p-0 text-white backdrop:bg-ink/70">
        <div className="flex aspect-video items-center justify-center text-white/70">Video placeholder — no media in this study.</div>
        <form method="dialog" className="flex justify-end p-3"><button className="rounded-md bg-white/10 px-4 py-2 text-sm hover:bg-white/20">Close</button></form>
      </dialog>
    </section>
  );
}
