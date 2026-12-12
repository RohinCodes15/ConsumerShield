// ConsumerShield mark: a shield whose centre holds a receipt tick.
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-[19px] leading-none tracking-[-0.02em] ${className}`}>
      <svg width="22" height="24" viewBox="0 0 22 24" fill="none" aria-hidden="true">
        <path d="M11 1.5l8.5 3.2v7.1c0 5-3.6 8.5-8.5 10.7C6.1 20.3 2.5 16.800 2.5 11.800V4.700z" fill="#2f4bff" />
        <path d="M7.200 11.800l2.900 2.900 4.800-5.200" stroke="#fff" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      ConsumerShield
    </span>
  );
}
