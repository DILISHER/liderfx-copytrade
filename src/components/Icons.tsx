type IconName =
  | 'pie'
  | 'bank'
  | 'shieldCheck'
  | 'trash'
  | 'moon'
  | 'sun'
  | 'eye'
  | 'eyeOff'
  | 'grid'
  | 'wallet'
  | 'users'
  | 'copy'
  | 'layers'
  | 'history'
  | 'chart'
  | 'bell'
  | 'settings'
  | 'support'
  | 'market'
  | 'portfolio'
  | 'trophy'
  | 'user'
  | 'search'
  | 'check'
  | 'close'
  | 'copy'
  | 'arrow'
  | 'shield'
  | 'flame'
  | 'chart'
  | 'plus'
  | 'stop'
  | 'bell'
  | 'users'
  | 'layers'
  | 'send'
  | 'settings'
  | 'menu'
  | 'note'
  | 'home'
  | 'book'
  | 'calendar'
  | 'star'
  | 'laptop'
  | 'globe'
  | 'lock'

const paths: Record<IconName, JSX.Element> = {
  home: <><path d="m3 11 9-8 9 8" /><path d="M5 9.5V21h5v-6h4v6h5V9.5" /></>,
  book: <><path d="M12 6c-2-1.5-5-2-9-1.5v14c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5v-14c-4-.5-7 0-9 1.5Z" /><path d="M12 6v14" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 10h18M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01" /></>,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  laptop: <><rect x="4" y="5" width="16" height="11" rx="1.5" /><path d="M2 20h20" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>,
  pie: <><path d="M11 3.5A9 9 0 1 0 20.5 13H11Z" /><path d="M14.500 3a7.500 7.500 0 0 1 6.500 6.500h-6.500Z" /></>,
  bank: <><path d="M3 9.500 12 4l9 5.500ZM5 10v8M9.500 10v8M14.500 10v8M19 10v8M3 21h18" /></>,
  shieldCheck: <><path d="M12 3 4.500 6v5.500c0 4.500 3.200 8 7.500 9.500 4.300-1.500 7.500-5 7.500-9.500V6Z" /><path d="m8.500 12 2.500 2.500 4.500-5" /></>,
  moon: <path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500Z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M4.900 4.900l1.800 1.800M17.300 17.300l1.800 1.800M19.100 4.900l-1.800 1.800M6.700 17.300l-1.800 1.800" /></>,
  eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M4 4l16 16M9.9 5.2A10 10 0 0 1 12 5c6.400 0 10 7 10 7a17 17 0 0 1-3 3.8M6.500 6.700C3.700 8.500 2 12 2 12s3.600 7 10 7a9.600 9.600 0 0 0 4.200-.9" /><path d="M9.900 9.900a3 3 0 0 0 4.200 4.200" /></>,
  star: <path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8Z" />,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  wallet: <><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10h18M16 15h2" /></>,
  history: <><path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5" /><path d="M12 7v5l3.5 2" /></>,
  support: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.3A2.6 2.6 0 1 1 12 14v.5" /><path d="M12 17.3h.01" /></>,
  market: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  portfolio: <><rect x="2" y="5" width="20" height="15" rx="3" /><path d="M2 9h20" /><path d="M16 14h2" /></>,
  trophy: <><path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" /><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" /><path d="M12 14v4M8 21h8M9 18h6" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>,
  arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
  shield: <path d="M12 3 4 6v6c0 5 3.5 8.5 8 9 4.5-.5 8-4 8-9V6l-8-3Z" />,
  flame: <path d="M12 3c1 3-2 4-2 7a3 3 0 0 0 6 0c0-1-.5-2-1-3 3 2 4 4.5 4 7a7 7 0 1 1-14 0c0-4 4-7 7-11Z" />,
  chart: <><path d="M4 19V5M4 19h16" /><path d="m7 15 4-5 3 3 5-7" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  note: <><path d="M5 4h10l4 4v12H5Z" /><path d="M15 4v4h4M8.5 13h7M8.5 16.5h5" /></>,
  trash: <><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 13h10l1-13M9 7V4h6v3" /></>,
  stop: <rect x="6" y="6" width="12" height="12" rx="2" />,
  bell: <><path d="M18 9a6 6 0 0 0-12 0c0 6-2 7-2 8h16c0-1-2-2-2-8" /><path d="M10 20h4" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2 20a7 7 0 0 1 14 0" /><path d="M16 5a3.5 3.5 0 0 1 0 7M17 14a7 7 0 0 1 5 6" /></>,
  layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
  send: <><path d="m21 3-9 18-2.5-7.5L2 11l19-8Z" /><path d="M9.5 13.5 21 3" /></>,
  menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 2v2m0 16v2M4.9 4.9 6.3 6.3m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
}

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}
