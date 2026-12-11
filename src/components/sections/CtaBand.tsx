import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";

export function CtaBand() {
  return (
    <Reveal className="container-page pb-28">
      <div className="relative flex flex-col items-start justify-between gap-6 overflow-hidden rounded-xl bg-canvas px-8 py-10 sm:flex-row sm:items-center sm:px-16 sm:py-12">
        <div aria-hidden="true" className="absolute inset-y-0 right-0 w-[45%] bg-[repeating-linear-gradient(115deg,transparent_0_46px,rgb(255_255_255/0.5)_46px_92px),linear-gradient(100deg,transparent,#2f4bff40)]" />
        <div className="relative max-w-xl">
          <h2 className="text-xl leading-7">See what ConsumerShield would catch.</h2>
          <p className="mt-1 text-muted">Scan a sample receipt and watch the dates and alerts appear.</p>
        </div>
        <Button href="/#scan" variant="dark" size="lg" className="relative">Scan a receipt</Button>
      </div>
    </Reveal>
  );
}
