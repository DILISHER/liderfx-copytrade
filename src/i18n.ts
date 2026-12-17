import { createContext, useContext } from 'react'

export const LANGUAGE_OPTIONS = [
  { id: 'uz', label: 'O‘zbekcha', native: 'O‘zbek' },
  { id: 'ru', label: 'Russian', native: 'Русский' },
  { id: 'en', label: 'English', native: 'English' },
  { id: 'tg', label: 'Tajik', native: 'Тоҷикӣ' },
  { id: 'ky', label: 'Kyrgyz', native: 'Кыргызча' },
] as const

export type LanguageId = typeof LANGUAGE_OPTIONS[number]['id']

const STRINGS = {
  uz: {
    menu: 'Menyu', nastroyka: 'Nastroyka', darkMode: 'Dark mode', accountSecurity: 'Account and security', notifications: 'Notifications',
    basicInformation: 'Basic information', externalAccounts: 'External accounts', googleAuthenticator: 'Google authenticator', loggedInDevice: 'Logged in device',
    referralLink: 'Referral link', language: 'Til', copy: 'Nusxalash', connect: 'Ulash', share: 'Ulashish', currentDevice: 'Joriy qurilma',
    clearLocalData: 'Mahalliy ma\'lumotni tozalash', profile: 'Profil', securityPrivacy: 'Xavfsizlik va maxfiylik', support: 'Yordam', about: 'Haqida',
    dashboard: 'Boshqaruv', results: 'Natijalar', market: 'Treyderlar', portfolio: 'Portfel', leaderboard: 'Reyting', traders: 'Treyderlar', baskets: 'Basketlar', squads: 'Squadlar',
    marketplaceDesc: 'Treyderlar o\'z signallarini sotadi · copy-trading', live: 'LIVE', searchPlaceholder: 'Treyder yoki strategiya qidirish...',
    all: 'Barchasi', risk: 'Xavf', riskAll: 'Xavf: barchasi', low: 'Past', medium: 'O\'rtacha', high: 'Yuqori', sortRoi: 'ROI bo\'yicha', sortFollowers: 'Obunachilar', sortWinRate: 'G\'alaba %',
    tradersFound: 'treyder topildi', notFound: 'Hech narsa topilmadi. Filtrlarni o\'zgartiring.', back: 'Orqaga', copyStart: 'Kopiyalashni boshlash', demo: 'Demo',
    notificationsTitle: 'Xabarnomalar', test: 'Test', markAll: 'Barchasini o\'qildi', unread: 'O\'qilmagan',
  },
  ru: {
    menu: 'Меню', nastroyka: 'Настройки', darkMode: 'Тёмная тема', accountSecurity: 'Аккаунт и безопасность', notifications: 'Уведомления',
    basicInformation: 'Основная информация', externalAccounts: 'Внешние аккаунты', googleAuthenticator: 'Google Authenticator', loggedInDevice: 'Устройства входа',
    referralLink: 'Реферальная ссылка', language: 'Язык', copy: 'Копировать', connect: 'Подключить', share: 'Поделиться', currentDevice: 'Текущее устройство',
    clearLocalData: 'Очистить локальные данные', profile: 'Профиль', securityPrivacy: 'Безопасность и конфиденциальность', support: 'Поддержка', about: 'О приложении',
    dashboard: 'Панель', results: 'Результаты', market: 'Трейдеры', portfolio: 'Портфель', leaderboard: 'Рейтинг', traders: 'Трейдеры', baskets: 'Корзины', squads: 'Группы',
    marketplaceDesc: 'Трейдеры продают свои сигналы · copy-trading', live: 'LIVE', searchPlaceholder: 'Поиск трейдера или стратегии...',
    all: 'Все', risk: 'Риск', riskAll: 'Риск: все', low: 'Низкий', medium: 'Средний', high: 'Высокий', sortRoi: 'По ROI', sortFollowers: 'Подписчики', sortWinRate: 'Win %',
    tradersFound: 'трейдеров найдено', notFound: 'Ничего не найдено. Измените фильтры.', back: 'Назад', copyStart: 'Начать копирование', demo: 'Демо',
    notificationsTitle: 'Уведомления', test: 'Тест', markAll: 'Отметить всё прочитанным', unread: 'Непрочитанные',
  },
  en: {
    menu: 'Menu', nastroyka: 'Nastroyka', darkMode: 'Dark mode', accountSecurity: 'Account and security', notifications: 'Notifications',
    basicInformation: 'Basic information', externalAccounts: 'External accounts', googleAuthenticator: 'Google authenticator', loggedInDevice: 'Logged in device',
    referralLink: 'Referral link', language: 'Language', copy: 'Copy', connect: 'Connect', share: 'Share', currentDevice: 'Current device',
    clearLocalData: 'Clear local data', profile: 'Profile', securityPrivacy: 'Security & privacy', support: 'Support', about: 'About',
    dashboard: 'Dashboard', results: 'Results', market: 'Traders', portfolio: 'Portfolio', leaderboard: 'Leaderboard', traders: 'Traders', baskets: 'Baskets', squads: 'Squads',
    marketplaceDesc: 'Traders sell their signals · copy-trading', live: 'LIVE', searchPlaceholder: 'Search trader or strategy...',
    all: 'All', risk: 'Risk', riskAll: 'Risk: all', low: 'Low', medium: 'Medium', high: 'High', sortRoi: 'ROI', sortFollowers: 'Followers', sortWinRate: 'Win %',
    tradersFound: 'traders found', notFound: 'Nothing found. Change filters.', back: 'Back', copyStart: 'Start copying', demo: 'Demo',
    notificationsTitle: 'Notifications', test: 'Test', markAll: 'Mark all read', unread: 'Unread',
  },
  tg: {
    menu: 'Меню', nastroyka: 'Танзимот', darkMode: 'Ҳолати торик', accountSecurity: 'Ҳисоб ва амният', notifications: 'Огоҳиномаҳо',
    basicInformation: 'Маълумоти асосӣ', externalAccounts: 'Ҳисобҳои беруна', googleAuthenticator: 'Google Authenticator', loggedInDevice: 'Дастгоҳҳои воридшуда',
    referralLink: 'Истиноди таклифнома', language: 'Забон', copy: 'Нусха', connect: 'Пайваст', share: 'Мубодила', currentDevice: 'Дастгоҳи ҷорӣ',
    clearLocalData: 'Тоза кардани маълумот', profile: 'Профил', securityPrivacy: 'Амният ва махфият', support: 'Дастгирӣ', about: 'Дар бораи барнома',
    dashboard: 'Панел', results: 'Натиҷаҳо', market: 'Трейдерҳо', portfolio: 'Портфел', leaderboard: 'Рейтинг', traders: 'Трейдерҳо', baskets: 'Сабадҳо', squads: 'Гурӯҳҳо',
    marketplaceDesc: 'Трейдерҳо сигналҳои худро мефурӯшанд', live: 'LIVE', searchPlaceholder: 'Ҷустуҷӯи трейдер...',
    all: 'Ҳама', risk: 'Хатар', riskAll: 'Хатар: ҳама', low: 'Кам', medium: 'Миёна', high: 'Баланд', sortRoi: 'ROI', sortFollowers: 'Обунашудагон', sortWinRate: 'Бурд %',
    tradersFound: 'трейдер ёфт шуд', notFound: 'Чизе ёфт нашуд.', back: 'Бозгашт', copyStart: 'Оғози нусхабардорӣ', demo: 'Демо',
    notificationsTitle: 'Огоҳиномаҳо', test: 'Санҷиш', markAll: 'Ҳама хондашуд', unread: 'Хонданашуда',
  },
  ky: {
    menu: 'Меню', nastroyka: 'Жөндөөлөр', darkMode: 'Кара тема', accountSecurity: 'Аккаунт жана коопсуздук', notifications: 'Эскертмелер',
    basicInformation: 'Негизги маалымат', externalAccounts: 'Тышкы аккаунттар', googleAuthenticator: 'Google Authenticator', loggedInDevice: 'Кирген түзмөктөр',
    referralLink: 'Рефералдык шилтеме', language: 'Тил', copy: 'Көчүрүү', connect: 'Туташтыруу', share: 'Бөлүшүү', currentDevice: 'Учурдагы түзмөк',
    clearLocalData: 'Жергиликтүү маалыматты тазалоо', profile: 'Профиль', securityPrivacy: 'Коопсуздук жана жашырындык', support: 'Колдоо', about: 'Колдонмо жөнүндө',
    dashboard: 'Башкаруу', results: 'Натыйжалар', market: 'Трейдерлер', portfolio: 'Портфел', leaderboard: 'Рейтинг', traders: 'Трейдерлер', baskets: 'Себеттер', squads: 'Топтор',
    marketplaceDesc: 'Трейдерлер сигналдарын сатышат', live: 'LIVE', searchPlaceholder: 'Трейдер издөө...',
    all: 'Баары', risk: 'Тобокелчилик', riskAll: 'Тобокелчилик: баары', low: 'Төмөн', medium: 'Орто', high: 'Жогорку', sortRoi: 'ROI', sortFollowers: 'Жазылуучулар', sortWinRate: 'Жеңүү %',
    tradersFound: 'трейдер табылды', notFound: 'Эч нерсе табылган жок.', back: 'Артка', copyStart: 'Көчүрүүнү баштоо', demo: 'Демо',
    notificationsTitle: 'Эскертмелер', test: 'Сыноо', markAll: 'Баарысы окулду', unread: 'Окула элек',
  },
} satisfies Record<LanguageId, Record<string, string>>

export type StringKey = keyof typeof STRINGS.uz

export function t(language: LanguageId, key: StringKey): string {
  return STRINGS[language]?.[key] ?? STRINGS.uz[key] ?? String(key)
}

export function isLanguageId(value: unknown): value is LanguageId {
  return typeof value === 'string' && LANGUAGE_OPTIONS.some((o) => o.id === value)
}

export const LanguageContext = createContext<LanguageId>('uz')

export function useT() {
  const language = useContext(LanguageContext)
  return (key: StringKey) => t(language, key)
}
