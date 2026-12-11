import { EmailForm } from "@/components/ui/EmailForm";
import { Reveal } from "@/components/ui/Reveal";

/** Closing call to action; its rounded bottom edge sits over the dark footer. */
export function FinalCta() {
  return (
    <section aria-labelledby="final-heading" className="relative z-10 rounded-b-[40px] bg-white pb-24 pt-8 sm:pb-32">
      <Reveal className="container-page flex flex-col items-center text-center">
        <h2 id="final-heading" className="text-[30px] leading-9 tracking-[-0.02em] sm:text-h2-md sm:leading-[42px]">Ready when your team is.</h2>
        <EmailForm className="mt-8 flex w-full flex-col items-center [&>form]:max-w-[500px]" />
      </Reveal>
    </section>
  );
}
