/** Three posters on a wall. In the shop's header they change places under the mouse. */
export const BrandMark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 30 30" width="30" height="30" className={className} fill="currentColor" aria-hidden="true">
    <rect x="1" y="9" width="7" height="12" rx="1.500" />
    <rect x="10.500" y="3" width="9" height="24" rx="1.500" fill="var(--accent)" />
    <rect x="22" y="9" width="7" height="12" rx="1.500" />
  </svg>
);
