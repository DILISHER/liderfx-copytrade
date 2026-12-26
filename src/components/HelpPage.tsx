import { Icon } from './Icons'

// «Broker ulash» tushuntirishi (avval o'sha ekranning tepasida turar edi).
const BROKER_HELP: { title: string; items: string[] }[] = [
  { title: 'Bu nima?', items: [
    'MT5 (MetaTrader 5) hisobingizni CopyLider ga ulaysiz. Terminal LiderFX agenti ishlayotgan kompyuterda avtomatik ochiladi, telefoningizda hech narsa o‘rnatmaysiz.',
    'Pulingiz brokerda qoladi. Depozit va yechish faqat broker kabinetida.',
  ] },
  { title: 'Qanday ulanadi?', items: [
    'Profil → «Broker hisobi» ni oching.',
    'Hisob rolini tanlang: Treyder yoki Nusxalovchi.',
    'Server nomini broker yuborgan xatdagidek aynan yozing. Demo va Real serverlar har xil.',
    'MT5 login (raqam) va parolni yozib, «Hisobni ulash» ni bosing.',
    'Ilova Portfelga o‘tadi. Holat avval «Kutilmoqda», tekshiruvdan keyin «Ishlayabdi» bo‘ladi. Odatda bir necha daqiqa ketadi.',
  ] },
  { title: 'Hisob rollari', items: [
    'Treyder: bu hisobdagi bitimlar signal manbasi bo‘ladi, nusxalovchilarga o‘tadi.',
    'Nusxalovchi: tanlangan treyderlarning bitimlari shu hisobda nusxalanadi.',
    'Rol hisob ulanayotganda tanlanadi. Ulangan hisobning roli o‘zgarmaydi.',
  ] },
  { title: 'Saqlangan hisoblar', items: [
    'Ulangan hisob «Broker ulash» oynasida kichik panel bo‘lib eslab qolinadi.',
    '«Nom berish» orqali o‘zingizga qulay nom qo‘ying. Panelda nom va server ko‘rinadi.',
    'Panelni bossangiz, server va login to‘ldiriladi. Parol ham eslab qolinadi: maydonni bo‘sh qoldirib «Hisobni ulash» ni bosing.',
    'Hisobni uzish Portfelda qilinadi. Uzilgan hisobni «×» bilan olib tashlasangiz, saqlangan parol ham o‘chadi.',
  ] },
  { title: 'Xavfsizlik', items: [
    'Pul ilovada saqlanmaydi, u brokerdagi hisobingizda turadi. Depozit va yechishni broker kabinetida qiling. CopyLider pul yechish huquqini hech qachon so‘ramaydi.',
    'Parol serverda AES-256-GCM bilan shifrlanadi va telefonga qaytmaydi. MT5 ga kirish uchun faqat LiderFX agenti ishlatadi.',
    'MT5 asosiy paroli to‘liq savdo huquqini beradi, shuning uchun faqat o‘z hisobingizni ulang.',
    'Parolni chatga yoki hech kimga yubormang.',
  ] },
  { title: 'Ulanmasa nima qilish kerak?', items: [
    '«Kutilmoqda» uzoq tursa: agent kompyuteri o‘chiq yoki band bo‘lishi mumkin. Biroz kuting.',
    '«Broker rad etdi»: login, parol va serverni (Demo yoki Real) tekshirib, hisobni qayta ulang.',
    'Server topilmasa: nomini broker xatidan aynan ko‘chiring. Takrorlansa, botimizga yozing.',
  ] },
]

export function HelpPage() {
  return (
    <div className="screen">
      <section className="panel">
        <h3 className="st-title"><Icon name="support" size={16} /> Yordam va aloqa</h3>
        <p className="st-text">Savol yoki muammo bo‘lsa, botimizga yozing. MT5 parolingizni hech kimga yubormang.</p>
        <a className="btn-primary block st-link" href="https://t.me/LiderFX_bot" target="_blank" rel="noreferrer">@LiderFX_bot</a>
      </section>

      <h3 className="cfx-h">Broker ulash qanday ishlaydi</h3>
      {BROKER_HELP.map((s, i) => (
        <details className="cs2-details rg" key={s.title} open={i === 0}>
          <summary><span>{s.title}</span></summary>
          <div className="cs2-body">
            <ul className="rg-list">{s.items.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        </details>
      ))}
    </div>
  )
}
