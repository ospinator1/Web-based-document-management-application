import React from 'react';

// Тип пропсов: наследуем от стандартных SVG props, добавляя наш кастомный size
type IconProps = React.SVGProps<SVGSVGElement> & {
  size?: number;
};

// Базовые атрибуты для всех иконок (единый стиль stroke)
const baseSvgProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

// ============================================================================
// NAVIGATION & UI ICONS
// ============================================================================

export const ArrowLeftIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <line x1="19" y1="12" x2="5" y2="12" />
    <polyline points="12 19 5 12 12 5" />
  </svg>
);

export const SearchIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

export const FilterIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
  </svg>
);

export const ChevronRightIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

export const ChevronDownIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

export const PlusIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

// ============================================================================
// DOCUMENT & FILE ICONS
// ============================================================================

export const DocumentIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="16" y1="13" x2="8" y2="13" />
    <line x1="16" y1="17" x2="8" y2="17" />
    <polyline points="10 9 9 9 8 9" />
  </svg>
);

export const FileTextIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="16" y1="13" x2="8" y2="13" />
    <line x1="16" y1="17" x2="8" y2="17" />
    <polyline points="10 9 9 9 8 9" />
  </svg>
);

export const UploadCloudIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <polyline points="16 16 12 12 8 16" />
    <line x1="12" y1="12" x2="12" y2="21" />
    <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
  </svg>
);

export const DownloadIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

export const EditIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
);

export const TrashIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    <line x1="10" y1="11" x2="10" y2="17" />
    <line x1="14" y1="11" x2="14" y2="17" />
  </svg>
);

export const EyeIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

// ============================================================================
// USER & GROUP ICONS
// ============================================================================

export const UserIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

export const UsersIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

export const BuildingIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <rect x="4" y="2" width="16" height="20" rx="1" />
    <path d="M9 22v-4h6v4" />
    <path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01" />
  </svg>
);

// ============================================================================
// NOTIFICATION & STATUS ICONS
// ============================================================================

export const BellIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
);

export const CheckIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export const CheckCircleIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <polyline points="22 4 12 14.01 9 11.01" />
  </svg>
);

export const XCircleIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <circle cx="12" cy="12" r="10" />
    <line x1="15" y1="9" x2="9" y2="15" />
    <line x1="9" y1="9" x2="15" y2="15" />
  </svg>
);

export const AlertCircleIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);

export const ClockIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

export const GlobeIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <circle cx="12" cy="12" r="10" />
    <line x1="2" y1="12" x2="22" y2="12" />
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
  </svg>
);

// ============================================================================
// CHART & ANALYTICS ICONS
// ============================================================================

export const ChartBarIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </svg>
);

export const TrendingUpIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
    <polyline points="17 6 23 6 23 12" />
  </svg>
);

// ============================================================================
// COMMUNICATION ICONS
// ============================================================================

export const MailIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
    <polyline points="22,6 12,13 2,6" />
  </svg>
);

export const HistoryIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <path d="M3 3v5h5" />
    <path d="M3.05 13A9 9 0 1 0 6 5.3L3 8" />
    <path d="M12 7v5l4 2" />
  </svg>
);

// ============================================================================
// ARCHIVE & STORAGE ICONS
// ============================================================================

export const ArchiveIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <path d="M21 8v13H3V8" />
    <path d="M1 3h22v5H1z" />
    <path d="M10 12h4" />
  </svg>
);

// ============================================================================
// PROFILE & SECURITY ICONS
// ============================================================================

export const CalendarIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

export const ShieldIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

export const HashIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <line x1="4" y1="9" x2="20" y2="9" />
    <line x1="4" y1="15" x2="20" y2="15" />
    <line x1="10" y1="3" x2="8" y2="21" />
    <line x1="16" y1="3" x2="14" y2="21" />
  </svg>
);
export const FolderIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
  </svg>
);


export const SendIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <line x1="22" y1="2" x2="11" y2="13" />
    <polygon points="22 2 15 22 11 13 2 9 22 2" />
  </svg>
);
export const InfoIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="16" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12.01" y2="8" />
  </svg>
);

// ============================================================================
// SECURITY ICONS
// ============================================================================

export const LockIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

export const UnlockIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 9.9-1" />
  </svg>
);

// ============================================================================
// WORK & BUSINESS ICONS
// ============================================================================

export const BriefcaseIcon: React.FC<IconProps> = ({ size = 16, ...props }) => (
  <svg width={size} height={size} {...baseSvgProps} {...props}>
    <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
  </svg>
);