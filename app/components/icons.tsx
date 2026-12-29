import type { ReactNode } from 'react';

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export const SearchIcon = () => (
  <Icon>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.5 15.5 21 21" />
  </Icon>
);
export const ShopIcon = () => (
  <Icon>
    <path d="M4 4h7v9H4zM14 4h6v6h-6zM14 13h6v7h-6zM4 16h7v4H4z" />
  </Icon>
);
export const WallIcon = () => (
  <Icon>
    <path d="M9 4h6v9H9zM3 6h3v6H3zM18 6h3v6h-3zM2 18h20M5 18v3M19 18v3" />
  </Icon>
);
export const PhotoIcon = () => (
  <Icon>
    <path d="M4 3h16v18H4zM7 6h10v9H7z" />
    <path d="m7 13 3-3 3 3 2-2 2 2" />
  </Icon>
);
export const BagIcon = () => (
  <Icon>
    <path d="M5 8h14l1 13H4zM9 8V6a3 3 0 0 1 6 0v2" />
  </Icon>
);
