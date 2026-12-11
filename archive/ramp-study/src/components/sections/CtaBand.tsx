import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";

export function CtaBand() {
  return (
    <Reveal className="container-page pb-28">
      <div className="relative flex flex-col items-start justify-between gap-6 overflow-hidden rounded-xl bg-canvas px-8 py-10 sm:flex-row sm:items-center sm:px-16 sm:py-12">
        <div aria-hidden="true" className="absolute inset-y-0 right-0 w-[45%] bg-[repeating-linear-gradient(115deg,transparent_0_46px,rgb(255_255_255/0.5)_46px_92px),linear-gradient(100deg,transparent,#e4f22290)]" />
        <div className="relative max-w-xl">
          <h2 className="text-xl leading-7">See what agents can automate.</h2>
          <p className="mt-1 text-muted">Get a personalized look at the busywork agents can lift off your team’s plate.</p>
        </div>
        <Button href="#" variant="dark" size="lg" className="relative">View demo</Button>
      </div>
    </Reveal>
  );
}
