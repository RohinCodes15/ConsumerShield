"use client";

import { useRef, useState } from "react";
import { draftClaim } from "@/lib/claim";
import { todayIso } from "@/lib/dates";
import { SAMPLE_RECEIPTS, purchaseFromSample } from "@/lib/purchases";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";

export function Testimonial() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<string | null>(null);

  const openSample = () => {
    const sample = purchaseFromSample(SAMPLE_RECEIPTS[0], todayIso(), "sample", "sample-scan");
    setDraft(draftClaim(sample, "return").body);
    dialog.current?.showModal();
  };

  return (
    <section id="claims" aria-labelledby="claims-heading" className="container-page scroll-mt-20 pb-28">
      <Reveal className="text-center">
        <h2 id="claims-heading" className="mx-auto max-w-[1100px] text-[30px] leading-9 tracking-[-0.015em] sm:text-h2 sm:leading-[50px]">
          Know exactly what to ask for.<br /><span className="text-muted">From a closing deadline to a message you can send.</span>
        </h2>
        <Button href="/app" variant="primary" size="md" className="mt-8">Open the dashboard</Button>
      </Reveal>

      <Reveal className="mt-20 grid gap-8 lg:grid-cols-[1fr_1.35fr]">
        <figure className="flex flex-col justify-between gap-10">
          <p className="text-[22px] leading-8 sm:text-lead">
            Claim help. <span className="text-muted">Plain messages you edit and send yourself.</span>
          </p>
          <div>
            <blockquote className="text-lg leading-7">&ldquo;I&apos;d like to return the Warmly Space Heater for a refund. Please let me know the next steps and what you need from me.&rdquo;</blockquote>
            <figcaption className="mt-5"><span className="block">Sample draft</span><span className="text-sm text-muted">Made-up purchase. Real policies vary, and no outcome is guaranteed.</span></figcaption>
            <a href="/app" className="group mt-6 inline-flex items-center gap-2 text-muted transition-colors hover:text-ink">
              Try it on the demo dashboard <span aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1">→</span>
            </a>
          </div>
        </figure>

        <div className="relative min-h-[360px] overflow-hidden rounded-xl bg-sand sm:min-h-[480px]">
          <div aria-hidden="true" className="absolute inset-x-0 top-[34%] h-40 bg-[radial-gradient(50%_100%_at_50%_100%,#8fa0ffcc,transparent)]" />
          <p aria-hidden="true" className="absolute inset-x-0 top-[22%] text-center text-[84px] leading-none tracking-[-0.05em] [mask-image:linear-gradient(#000_55%,transparent_85%)] sm:text-[120px]">Hello,</p>
          <button type="button" onClick={openSample}
            className="absolute bottom-5 right-5 flex h-14 items-center gap-2 rounded-full bg-ink px-6 text-white transition-colors duration-300 hover:bg-night-hover">
            See a sample message
          </button>
        </div>
      </Reveal>

      <dialog ref={dialog} aria-label="Sample claim message" onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="m-auto w-[min(640px,92vw)] rounded-xl bg-white p-0 text-ink backdrop:bg-ink/60">
        <pre className="whitespace-pre-wrap p-6 font-sans text-sm leading-6">{draft}</pre>
        <p className="px-6 pb-2 text-xs text-muted">Sample for a made-up purchase. ConsumerShield never sends this for you.</p>
        <form method="dialog" className="flex justify-end p-3"><button className="rounded-md bg-canvas px-4 py-2 text-sm hover:bg-line">Close</button></form>
      </dialog>
    </section>
  );
}
