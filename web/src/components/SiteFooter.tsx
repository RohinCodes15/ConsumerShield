import { Wordmark } from "./Wordmark";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line bg-canvas py-10 text-sm text-muted">
      <div className="container-page flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <Wordmark className="text-ink" />
        <p className="max-w-xl">
          A hackathon prototype for the Creators AI Winter Challenge. Every receipt, store term and recall here is made-up
          demo data, saved only in your browser. Nothing here is legal or financial advice, and no refund is guaranteed.
        </p>
      </div>
    </footer>
  );
}
