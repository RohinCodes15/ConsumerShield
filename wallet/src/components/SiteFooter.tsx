import { Wordmark } from "./Wordmark";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line bg-canvas py-10 text-sm text-muted">
      <div className="container-page flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <Wordmark className="text-ink" />
        <div className="max-w-xl space-y-2">
          <p>
            Recall data comes from the U.S. Consumer Product Safety Commission (CPSC) and the Food and Drug Administration (FDA).
            Matches are by product name, so always confirm the brand, model or lot number with the official notice. Spending, plans and claims are worked out on your device from your own receipts.
          </p>
          <p>Built for the Creators AI Winter Challenge. Not affiliated with the CPSC or FDA. Not legal, tax or medical advice.</p>
        </div>
      </div>
    </footer>
  );
}
