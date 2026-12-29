type IconProps = { className?: string; size?: number };

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.4,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
});

export function ChevronLeft({ className, size = 18 }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M15 5 L8 12 L15 19" />
    </svg>
  );
}

export function ChevronRight({ className, size = 18 }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M9 5 L16 12 L9 19" />
    </svg>
  );
}

export function ChevronDown({ className, size = 16 }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M6 9 L12 15 L18 9" />
    </svg>
  );
}

export function SearchIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20 L16.2 16.2" />
    </svg>
  );
}

export function MenuIcon({ className, size = 22 }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M4 7 H20 M4 12 H20 M4 17 H20" />
    </svg>
  );
}

export function CloseIcon({ className, size = 22 }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M6 6 L18 18 M18 6 L6 18" />
    </svg>
  );
}

export function InstagramIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
    </svg>
  );
}

export function MailIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M4 7 L12 13 L20 7" />
    </svg>
  );
}

/** The retro stage microphone, used on image placeholders. */
export function MicIcon({ className, size = 64 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden
      className={className}
    >
      <rect
        x="24"
        y="11"
        width="16"
        height="27"
        rx="8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect x="22" y="23.5" width="20" height="3.5" rx="1.7" fill="#FF4D8D" />
      <path
        d="M32 38 V51"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M22 55 Q32 49 42 55"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function EditIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M4 20 H8 L19 9 A2.8 2.8 0 0 0 15 5 L4 16 Z" />
      <path d="M13.5 6.5 L17.5 10.5" />
    </svg>
  );
}

export function CopyIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15 H4.5 A1.5 1.5 0 0 1 3 13.5 V4.5 A1.5 1.5 0 0 1 4.5 3 H13.5 A1.5 1.5 0 0 1 15 4.5 V5" />
    </svg>
  );
}

/** A ticket, for "back on sale". */
export function TicketIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path
        d="M3 8 V6 A1 1 0 0 1 4 5 H20 A1 1 0 0 1 21 6 V8 A2.5 2.5 0 0 0 21 13 V15 A1 1 0 0 1 20 16 H4 A1 1 0 0 1 3 15 V13 A2.5 2.5 0 0 0 3 8 Z"
        transform="translate(0 1.5)"
      />
      <path d="M14 6.5 V17.5" strokeDasharray="2 2" />
    </svg>
  );
}

/** A crossed-out ticket, for "mark sold out". */
export function SoldOutIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path
        d="M3 8 V6 A1 1 0 0 1 4 5 H20 A1 1 0 0 1 21 6 V8 A2.5 2.5 0 0 0 21 13 V15 A1 1 0 0 1 20 16 H4 A1 1 0 0 1 3 15 V13 A2.5 2.5 0 0 0 3 8 Z"
        transform="translate(0 1.5)"
      />
      <path d="M4 21 L20 2" />
    </svg>
  );
}

export function ExternalIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M14 4 H20 V10" />
      <path d="M20 4 L11 13" />
      <path d="M18 14 V19 A1 1 0 0 1 17 20 H5 A1 1 0 0 1 4 19 V7 A1 1 0 0 1 5 6 H10" />
    </svg>
  );
}

export function StarIcon({ className, size = 20, filled = false }: IconProps & { filled?: boolean }) {
  return (
    <svg {...base(size)} fill={filled ? "currentColor" : "none"} strokeWidth={2} className={className}>
      <path d="M12 3.5 L14.6 8.9 L20.5 9.6 L16.1 13.6 L17.3 19.5 L12 16.6 L6.7 19.5 L7.9 13.6 L3.5 9.6 L9.4 8.9 Z" />
    </svg>
  );
}

export function ArrowUpIcon({ className, size = 18 }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M5 13 L12 6 L19 13" />
      <path d="M12 6 V19" />
    </svg>
  );
}

export function ArrowDownIcon({ className, size = 18 }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M5 11 L12 18 L19 11" />
      <path d="M12 18 V5" />
    </svg>
  );
}

/** A tick: the Save action on a row or a small form. */
export function SaveIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M5 12.5 L10 17.5 L19 7" />
    </svg>
  );
}

/** A circled "!": shown before an error message. */
export function AlertIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5 V13" />
      <path d="M12 16.5 V16.6" />
    </svg>
  );
}

/** A circled "i": the "More details" link on show cards. */
export function InfoIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11 V16.5" />
      <path d="M12 7.5 V7.6" />
    </svg>
  );
}

/* Menu icons for the admin and dashboard sidebars. */

/** A house. `filled` = solid (used for "on the homepage"). */
export function HomeIcon({ className, size = 20, filled = false }: IconProps & { filled?: boolean }) {
  return (
    <svg {...base(size)} fill={filled ? "currentColor" : "none"} strokeWidth={2} className={className}>
      <path d="M4 11 L12 4 L20 11 V20 H14.5 V14.5 H9.5 V20 H4 Z" />
    </svg>
  );
}

/** Two small stars, for Featured on What's on (Dina, 2026-12-20, option A). */
export function SparkleIcon({ className, size = 20, filled = false }: IconProps & { filled?: boolean }) {
  return (
    <svg {...base(size)} fill={filled ? "currentColor" : "none"} strokeWidth={2} className={className}>
      <path d="M10 3 L11.8 7.7 L16.5 9.5 L11.8 11.3 L10 16 L8.2 11.3 L3.5 9.5 L8.2 7.7 Z" />
      <path d="M18 14 L18.9 16.1 L21 17 L18.9 17.9 L18 20 L17.1 17.9 L15 17 L17.1 16.1 Z" />
    </svg>
  );
}

/** A clipboard with a tick, for the Review queue. */
export function ClipboardCheckIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <rect x="5" y="4.5" width="14" height="16.5" rx="2" />
      <path d="M9 4.5 V3 H15 V4.5" />
      <path d="M8.5 13 L11 15.5 L15.5 10.5" />
    </svg>
  );
}

/** A small line microphone, for Comedians. */
export function MicLineIcon({ className, size = 20, filled = false }: IconProps & { filled?: boolean }) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <rect x="9" y="3" width="6" height="11" rx="3" fill={filled ? "currentColor" : "none"} />
      <path d="M6 11 A6 6 0 0 0 18 11" />
      <path d="M12 17 V21" />
      <path d="M9 21 H15" />
    </svg>
  );
}

/** Megaphone: the host of the show, on the lineup chips (Dina, 2026-12-30). */
export function MegaphoneIcon({ className, size = 20, filled = false }: IconProps & { filled?: boolean }) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M4 9.5 V14.5 H7.5 L17 19 V5 L7.5 9.5 Z" fill={filled ? "currentColor" : "none"} />
      <path d="M8 14.5 L9.3 20 H12 L11 16.2" />
      <path d="M20 9.5 A4 4 0 0 1 20 14.5" />
    </svg>
  );
}

/** Two people, for Groups and Team. */
export function PeopleIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20 A6 6 0 0 1 15 20" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M16 14.2 A5 5 0 0 1 21 19" />
    </svg>
  );
}

/** A folded map, for Tours. */
export function MapIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M9 4 L3 6 V20 L9 18 L15 20 L21 18 V4 L15 6 Z" />
      <path d="M9 4 V18" />
      <path d="M15 6 V20" />
    </svg>
  );
}

export function UploadIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M12 15 V4" />
      <path d="M7 9 L12 4 L17 9" />
      <path d="M4 15 V19 A1 1 0 0 0 5 20 H19 A1 1 0 0 0 20 19 V15" />
    </svg>
  );
}

export function UserIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21 A8 8 0 0 1 20 21" />
    </svg>
  );
}

/** Rising line chart, for Insights. */
export function ChartIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M4 4 V20 H20" />
      <path d="M7.5 15 L11 11 L14 13.5 L19 8" />
    </svg>
  );
}

export function ClockIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7 V12 L15.5 14" />
    </svg>
  );
}

/** Two sliders, for Settings. */
export function SlidersIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M4 7 H13" />
      <path d="M19 7 H20" />
      <circle cx="16" cy="7" r="2.5" />
      <path d="M4 17 H5" />
      <path d="M11 17 H20" />
      <circle cx="8" cy="17" r="2.5" />
    </svg>
  );
}

/** An ID card, for Profiles. */
export function IdCardIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="9" cy="11" r="2.5" />
      <path d="M5.5 16.5 A3.5 3.5 0 0 1 12.5 16.5" />
      <path d="M15 10 H18" />
      <path d="M15 14 H18" />
    </svg>
  );
}

/** An inbox tray, for Requests. */
export function InboxIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M3 13 H8 L9.5 16 H14.5 L16 13 H21" />
      <path d="M5.5 5 H18.5 L21 13 V19 H3 V13 Z" />
    </svg>
  );
}

/** A globe, for a website link. */
export function GlobeIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12 H21" />
      <path d="M12 3 A14 14 0 0 1 12 21 A14 14 0 0 1 12 3" />
    </svg>
  );
}

export function FacebookIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M15 3 H12.5 A3.5 3.5 0 0 0 9 6.5 V9 H7 V12.5 H9 V21 H12.5 V12.5 H15 L15.5 9 H12.5 V7 A1 1 0 0 1 13.5 6 H15 Z" />
    </svg>
  );
}

export function TikTokIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M14 3 V14.5 A3.5 3.5 0 1 1 10.5 11" />
      <path d="M14 3 C14.5 5.8 16.4 7.6 19 8" />
    </svg>
  );
}

export function YouTubeIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
      <path d="M10 9.5 V14.5 L14.5 12 Z" fill="currentColor" />
    </svg>
  );
}

/** Three linked dots, for Share. */
export function ShareIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="M8.6 13.5 L15.4 17.5" />
      <path d="M15.4 6.5 L8.6 10.5" />
    </svg>
  );
}

export function WhatsAppIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M4 20 L5.3 16 A8 8 0 1 1 8 18.7 Z" />
      <path
        d="M9 9.5 C9 12.5 11.5 15 14.5 15 L15.7 13.7 L13.9 12.7 L12.9 13.5 A4 4 0 0 1 10.5 11.1 L11.3 10.1 L10.3 8.3 Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

/** A map pin, for venues without a logo. */
export function PinIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M12 21 C12 21 5 14.8 5 9 A7 7 0 0 1 19 9 C19 14.8 12 21 12 21 Z" />
      <circle cx="12" cy="9" r="2.5" />
    </svg>
  );
}

/** A plus: "Add new …" buttons. */
export function PlusIcon({ className, size = 18 }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

/** A picture, for Social images. */
export function ImageIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="9" cy="10" r="2" />
      <path d="M21 16 L16 11 L6 20" />
    </svg>
  );
}

/** An arrow into a tray, for downloads. */
export function DownloadIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M12 4 V15" />
      <path d="M7 10 L12 15 L17 10" />
      <path d="M4 15 V19 A1 1 0 0 0 5 20 H19 A1 1 0 0 0 20 19 V15" />
    </svg>
  );
}

/** Eye: shown on the homepage. Press to hide. */
export function EyeIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/** Crossed-out eye: hidden from the homepage. Press to show. */
export function EyeOffIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-2.6 3.5" />
      <path d="M6.6 6.6A17.4 17.4 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      <path d="m2 2 20 20" />
    </svg>
  );
}

export function TrashIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={`text-[#d12a1f] ${className ?? ""}`}>
      <path d="M4 7 H20" />
      <path d="M9 7 V4.5 A1 1 0 0 1 10 3.5 H14 A1 1 0 0 1 15 4.5 V7" />
      <path d="M6 7 L7 19.5 A1.5 1.5 0 0 0 8.5 21 H15.5 A1.5 1.5 0 0 0 17 19.5 L18 7" />
      <path d="M10 11 V17" />
      <path d="M14 11 V17" />
    </svg>
  );
}

/** Six dots: the grip you drag to reorder a card. */
export function GripIcon({ className, size = 18 }: IconProps) {
  return (
    <svg {...base(size)} stroke="none" fill="currentColor" className={className}>
      {[6, 12, 18].map((y) => (
        <g key={y}>
          <circle cx="9" cy={y} r="1.9" />
          <circle cx="15" cy={y} r="1.9" />
        </g>
      ))}
    </svg>
  );
}

/** Four tiles, for the creator dashboard. */
export function DashboardIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </svg>
  );
}

/** A shield, for the admin panel. */
export function ShieldIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M12 3 L19.5 6 V11.5 C19.5 16 16.3 19.6 12 21 C7.7 19.6 4.5 16 4.5 11.5 V6 Z" />
      <path d="M9 12 L11.2 14.2 L15.2 10" />
    </svg>
  );
}

/** A door with an arrow in, for acting as an account (Admin > Accounts). */
export function SignInIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M14 4 H18.5 A1.5 1.5 0 0 1 20 5.5 V18.5 A1.5 1.5 0 0 1 18.5 20 H14" />
      <path d="M4 12 H14 M10.5 8.5 L14 12 L10.5 15.5" />
    </svg>
  );
}

/** A door with an arrow out, for Sign out. */
export function SignOutIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M14 4 H6.5 A1.5 1.5 0 0 0 5 5.5 V18.5 A1.5 1.5 0 0 0 6.5 20 H14" />
      <path d="M10 12 H20 M16.5 8.5 L20 12 L16.5 15.5" />
    </svg>
  );
}

/** A flag on a pole, for claims. */
export function FlagIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M5 21 V4" />
      <path d="M5 4 H17 L15 8 L17 12 H5" />
    </svg>
  );
}

/** A heart, for Following. */
export function HeartIcon({ className, size = 20, filled = false }: IconProps & { filled?: boolean }) {
  return (
    <svg {...base(size)} strokeWidth={2} fill={filled ? "currentColor" : "none"} className={className}>
      <path d="M12 20 C12 20 4.5 15.4 4.5 9.8 A4 4 0 0 1 12 7.6 A4 4 0 0 1 19.5 9.8 C19.5 15.4 12 20 12 20 Z" />
    </svg>
  );
}

/** A padlock, for password and security. */
export function LockIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11 V8 A4 4 0 0 1 16 8 V11" />
    </svg>
  );
}

export function ArchiveIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <rect x="3" y="4" width="18" height="4" rx="1" />
      <path d="M5 8 V19 A1 1 0 0 0 6 20 H18 A1 1 0 0 0 19 19 V8" />
      <path d="M10 12 H14" />
    </svg>
  );
}

export function CalendarIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 10 H20.5 M8 3 V7 M16 3 V7" />
    </svg>
  );
}

export function ListIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M9 6 H20 M9 12 H20 M9 18 H20 M4.5 6 H4.6 M4.5 12 H4.6 M4.5 18 H4.6" />
    </svg>
  );
}

/** Phone handset, for "Call" (booking by phone). */
export function PhoneIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2} className={className}>
      <path d="M5 4 H9 L11 9 L8.5 10.5 A11 11 0 0 0 13.5 15.5 L15 13 L20 15 V19 A2 2 0 0 1 18 21 A16 16 0 0 1 3 6 A2 2 0 0 1 5 4 Z" />
    </svg>
  );
}

/** Four squares, for the Grid view of Coming up. */
export function GridIcon({ className, size = 18 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2.2} className={className}>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </svg>
  );
}

/** A crossed-out link, for dates without a ticket link. */
export function LinkOffIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} strokeWidth={2.2} className={className}>
      <path d="M10 14 A4 4 0 0 0 15.7 14 L19 10.7 A4 4 0 0 0 13.3 5 L12 6.3" />
      <path d="M14 10 A4 4 0 0 0 8.3 10 L5 13.3 A4 4 0 0 0 10.7 19 L12 17.7" />
      <path d="M4 4 L20 20" />
    </svg>
  );
}

export function BroadcastIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <circle cx="12" cy="12" r="2" />
      <path d="M8.5 8.5 A5 5 0 0 0 8.5 15.5 M15.5 8.5 A5 5 0 0 1 15.5 15.5" />
      <path d="M5.6 5.6 A9 9 0 0 0 5.6 18.4 M18.4 5.6 A9 9 0 0 1 18.4 18.4" />
    </svg>
  );
}

export function MoneyIcon({ className, size = 20 }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6 9 V9.01 M18 15 V15.01" />
    </svg>
  );
}
