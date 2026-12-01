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
    menu: 'Menyu', nastroyka: 'Nastroyka', darkMode: 'Dark mode', accountSecurity: 'Account and security',
    notifications: 'Notifications', basicInformation: 'Basic information', externalAccounts: 'External accounts',
    googleAuthenticator: 'Google authenticator', loggedInDevice: 'Logged in device', referralLink: 'Referral link',
    language: 'Language', copy: 'Copy', connect: 'Connect', share: 'Share', currentDevice: 'Current device',
    clearLocalData: 'Clear local data', profile: 'Profile', securityPrivacy: 'Security & privacy', support: 'Support', about: 'About',
  },
  ru: {
    menu: 'Меню', nastroyka: 'Настройки', darkMode: 'Тёмная тема', accountSecurity: 'Аккаунт и безопасность',
    notifications: 'Уведомления', basicInformation: 'Основная информация', externalAccounts: 'Внешние аккаунты',
    googleAuthenticator: 'Google Authenticator', loggedInDevice: 'Входы с устройств', referralLink: 'Реферальная ссылка',
    language: 'Язык', copy: 'Копировать', connect: 'Подключить', share: 'Поделиться', currentDevice: 'Текущее устройство',
    clearLocalData: 'Очистить локальные данные', profile: 'Профиль', securityPrivacy: 'Безопасность', support: 'Поддержка', about: 'О приложении',
  },
  en: {
    menu: 'Menu', nastroyka: 'Nastroyka', darkMode: 'Dark mode', accountSecurity: 'Account and security',
    notifications: 'Notifications', basicInformation: 'Basic information', externalAccounts: 'External accounts',
    googleAuthenticator: 'Google authenticator', loggedInDevice: 'Logged in device', referralLink: 'Referral link',
    language: 'Language', copy: 'Copy', connect: 'Connect', share: 'Share', currentDevice: 'Current device',
    clearLocalData: 'Clear local data', profile: 'Profile', securityPrivacy: 'Security & privacy', support: 'Support', about: 'About',
  },
  tg: {
    menu: 'Меню', nastroyka: 'Танзимот', darkMode: 'Ҳолати торик', accountSecurity: 'Ҳисоб ва амният',
    notifications: 'Огоҳиномаҳо', basicInformation: 'Маълумоти асосӣ', externalAccounts: 'Ҳисобҳои беруна',
    googleAuthenticator: 'Google Authenticator', loggedInDevice: 'Дастгоҳҳои воридшуда', referralLink: 'Истиноди таклифнома',
    language: 'Забон', copy: 'Нусха', connect: 'Пайваст', share: 'Мубодила', currentDevice: 'Дастгоҳи ҷорӣ',
    clearLocalData: 'Тоза кардани маълумот', profile: 'Профил', securityPrivacy: 'Амният', support: 'Дастгирӣ', about: 'Дар бораи барнома',
  },
  ky: {
    menu: 'Меню', nastroyka: 'Жөндөөлөр', darkMode: 'Кара тема', accountSecurity: 'Аккаунт жана коопсуздук',
    notifications: 'Эскертмелер', basicInformation: 'Негизги маалымат', externalAccounts: 'Тышкы аккаунттар',
    googleAuthenticator: 'Google Authenticator', loggedInDevice: 'Кирген түзмөктөр', referralLink: 'Рефералдык шилтеме',
    language: 'Тил', copy: 'Көчүрүү', connect: 'Туташтыруу', share: 'Бөлүшүү', currentDevice: 'Учурдагы түзмөк',
    clearLocalData: 'Жергиликтүү дайынды тазалоо', profile: 'Профиль', securityPrivacy: 'Коопсуздук', support: 'Колдоо', about: 'Колдонмо жөнүндө',
  },
} satisfies Record<LanguageId, Record<string, string>>

export type StringKey = keyof typeof STRINGS.uz

export function t(language: LanguageId, key: StringKey): string {
  return STRINGS[language]?.[key] ?? STRINGS.uz[key]
}

export function isLanguageId(value: unknown): value is LanguageId {
  return typeof value === 'string' && LANGUAGE_OPTIONS.some((o) => o.id === value)
}
