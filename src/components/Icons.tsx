type IconName =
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
  | 'home'
  | 'pie'
  | 'calendar'
  | 'chev'
  | 'gift'
  | 'clock'
  | 'trendUp'

const paths: Record<IconName, JSX.Element> = {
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
  stop: <rect x="6" y="6" width="12" height="12" rx="2" />,
  bell: <><path d="M18 9a6 6 0 0 0-12 0c0 6-2 7-2 8h16c0-1-2-2-2-8" /><path d="M10 20h4" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2 20a7 7 0 0 1 14 0" /><path d="M16 5a3.5 3.5 0 0 1 0 7M17 14a7 7 0 0 1 5 6" /></>,
  layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
  send: <><path d="m21 3-9 18-2.5-7.5L2 11l19-8Z" /><path d="M9.5 13.5 21 3" /></>,
  menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  home: <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />,
  pie: <path d="M12 3v9h9A9 9 0 0012 3zM10 5a8 8 0 108.5 8.5" />,
  calendar: <path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" />,
  chev: <path d="M9 6l6 6-6 6" />,
  gift: <path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13" />,
  clock: <path d="M12 7v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z" />,
  trendUp: <path d="M7 17L17 7M9 7h8v8" />,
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
