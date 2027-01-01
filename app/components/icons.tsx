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
export const GiftIcon = () => (
  <Icon>
    <path d="M4 12h16v9H4zM3 8h18v4H3zM12 8v13M12 8S10.5 3 8 3a2.5 2.5 0 0 0 0 5M12 8s1.5-5 4-5a2.5 2.5 0 0 1 0 5" />
  </Icon>
);
export const UndoIcon = () => (
  <Icon>
    <path d="M9 5 4 10l5 5M4 10h10a5.5 5.5 0 0 1 0 11h-3" />
  </Icon>
);
export const RedoIcon = () => (
  <Icon>
    <path d="m15 5 5 5-5 5M20 10H10a5.5 5.5 0 0 0 0 11h3" />
  </Icon>
);
export const PlusIcon = () => (
  <Icon>
    <path d="M12 5v14M5 12h14" />
  </Icon>
);
export const MinusIcon = () => (
  <Icon>
    <path d="M5 12h14" />
  </Icon>
);
/** Points up. Turn it with CSS for the other three. */
export const ArrowIcon = () => (
  <Icon>
    <path d="M12 20V5M6 11l6-6 6 6" />
  </Icon>
);
export const ShuffleIcon = () => (
  <Icon>
    <path d="M3 7h3.5c5 0 5.5 10 10.5 10H21M3 17h3.5c1.6 0 2.700-1 3.6-2.3M13.5 8.3C14.4 7.5 15.5 7 17 7h4M18 4l3 3-3 3M18 14l3 3-3 3" />
  </Icon>
);
export const NextIcon = () => (
  <Icon>
    <path d="M4 12h15M13 6l6 6-6 6" />
  </Icon>
);
export const CheckIcon = () => (
  <Icon>
    <path d="m5 12.500 4.500 4.500L19 7.500" />
  </Icon>
);
export const DownIcon = () => (
  <Icon>
    <path d="m6 9.500 6 6 6-6" />
  </Icon>
);
export const MenuIcon = () => (
  <Icon>
    <path d="M4 8.500h16M4 15.500h16" />
  </Icon>
);
export const CloseIcon = () => (
  <Icon>
    <path d="m6 6 12 12M18 6 6 18" />
  </Icon>
);
export const PauseIcon = () => (
  <Icon>
    <path d="M9 6v12M15 6v12" />
  </Icon>
);
export const PlayIcon = () => (
  <Icon>
    <path d="M8 5.500v13l10.500-6.500z" />
  </Icon>
);
export const PackIcon = () => (
  <Icon>
    <path d="M8 8.5h11v11H8zM5 15.5V5h10.5" />
  </Icon>
);
export const GripIcon = () => (
  <Icon>
    <path d="M5 9.500h14M5 14.500h14" />
  </Icon>
);

/* The owner portal */
export const TodayIcon = () => (
  <Icon>
    <path d="M12 7v5l3.500 2" />
    <circle cx="12" cy="12" r="8.500" />
  </Icon>
);
export const OrdersIcon = () => (
  <Icon>
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9.500 8h5M9.500 12h5" />
  </Icon>
);
export const PrinterIcon = () => (
  <Icon>
    <path d="M7 8V3h10v5M7 17H4V8h16v9h-3M7 13h10v8H7z" />
  </Icon>
);
export const MoreIcon = () => (
  <Icon>
    <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="2.600" />
  </Icon>
);
export const MoneyIcon = () => (
  <Icon>
    <path d="M7 5h10M7 9.500h10M7 5h3.500a4.500 4.500 0 0 1 0 9H7l7 6.500" />
  </Icon>
);
export const SettingsIcon = () => (
  <Icon>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="9" cy="17" r="2" />
  </Icon>
);
export const FileIcon = () => (
  <Icon>
    <path d="M6 3h8l4 4v14H6zM14 3v4h4M9.500 13h5M9.500 17h5" />
  </Icon>
);
export const DownloadIcon = () => (
  <Icon>
    <path d="M12 4v11M7 10.500l5 5 5-5M5 20h14" />
  </Icon>
);
export const SetIcon = () => (
  <Icon>
    <path d="M3 5h8v14H3zM14 5h7v6h-7zM14 14h7v5h-7z" />
  </Icon>
);
export const LeaveIcon = () => (
  <Icon>
    <path d="M10 4H5v16h5M9.500 12H20M16 8l4 4-4 4" />
  </Icon>
);
export const WarnIcon = () => (
  <Icon>
    <path d="M12 4 2.500 20h19zM12 10v4.500M12 17.300v.01" />
  </Icon>
);
