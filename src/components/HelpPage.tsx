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

// Nusxalash qoidalari: nega narx va vaqt har doim ham bir xil bo'lmaydi.
const COPY_HELP: { title: string; items: string[] }[] = [
  { title: 'Eng muhim tavsiya', items: [
    'Treyder ishlatadigan brokerda hisob oching. Shunda narx va spred deyarli bir xil bo‘ladi, bitim ham bir xil ochiladi va yopiladi.',
    'Boshqa brokerda ham ishlaydi, lekin quyidagi farqlar bo‘lishi mumkin.',
  ] },
  { title: 'Nega bir xil vaqtda ochilmaydi?', items: [
    'Treyder bitim ochgach, dastur uni ko‘rib, sizning hisobingizga buyruq beradi. Odatda 1–2 soniya ketadi, broker sekin bo‘lsa ko‘proq.',
    'Brokeringizda narx treydernikidan yomon bo‘lsa, bitim darhol ochilmaydi. Chegara taxminan 0,067%: oltinda treyder 3000 da xarid qilsa, sizda narx 3002 dan yuqori bo‘lsa ochilmaydi.',
    'Kriptoda (BTC, ETH) brokerlar narxi ko‘proq farq qiladi, shuning uchun chegara 0,2%.',
    'Shunda 1 daqiqa kutiladi. Narx treyder narxiga (3000) qaytsa, bitim ochiladi va botda necha soniya kechikkani yoziladi.',
    'Narx 1 daqiqada qaytmasa, treyder SL ni o‘zgartirsa yoki bitimni yopsa, sizda ochilmaydi. Botga xabar keladi.',
    'Sotishda qoida teskari: treyder 3000 da sotsa, sizda narx 2998 dan past bo‘lsa kutiladi.',
  ] },
  { title: 'Nega bir xil yopilmaydi?', items: [
    'SL va TP treyder qo‘ygan narxga qo‘yiladi. Lekin har brokerda narx va spred biroz boshqacha.',
    'Shuning uchun sizning SL yoki TP ingiz treydernikidan oldin yoki keyin ishlashi mumkin. Bu brokerlar orasidagi farq.',
    'Sizniki oldin yopilsa, xabar ostida «Treyder bitimi hali ochiq» deb yoziladi. Bu bitim qayta ochilmaydi.',
    'Treyder bitimni o‘zi yopsa, sizniki ham shu zahoti yopiladi (SL/TP ni o‘zingiz o‘zgartirmagan bo‘lsangiz). Narx brokeringizdagi narx bo‘ladi.',
  ] },
  { title: 'SL va TP ni o‘zim o‘zgartirsam?', items: [
    'MT5 ilovasida o‘zgartirishingiz mumkin, dastur uni qaytarmaydi.',
    'O‘zgartirgan qiymatingiz sizniki bo‘lib qoladi: treyder shu qiymatni sursa ham sizda o‘zgarmaydi. Boshqasi (SL yoki TP) treyderga ergashadi.',
    'SL yoki TP ni treydernikidan boshqa qiymatga qo‘ysangiz yoki olib tashlasangiz, treyder bitimni yopganda sizniki yopilmaydi. U SL/TP ga tegguncha yoki o‘zingiz yopguncha ochiq turadi.',
    'SL ni olib tashlasangiz, zarar cheklanmaydi. Ehtiyot bo‘ling.',
    'Bu natijangizni treydernikidan farqli qiladi va statistikangizga ta’sir qiladi.',
  ] },
  { title: 'Server yoki internet qotsa?', items: [
    'Nusxalash LiderFX agenti ishlayotgan kompyuterda bajariladi. Server (ilova va bot) sekinlashsa, bitimlar baribir ochilib yopiladi, faqat xabarlar kechikadi.',
    'Agent kompyuteri o‘chsa yoki interneti uzilsa, yangi bitim ochilmaydi va treyder yopganda sizniki yopilmaydi. SL va TP brokerda turgani uchun ishlayveradi.',
    'Agent qaytgach, treyder hali ochiq bitimlari narx mos bo‘lsa ochiladi (muddat cheklanmagan). Narx yomon bo‘lsa, yuqoridagi 1 daqiqalik qoida ishlaydi.',
    'Treyder shu orada yopgan bitimlar sizda ham yopiladi (o‘z SL/TP ingiz bo‘lganlardan tashqari).',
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

      <h3 className="cfx-h">Nusxalash qanday ishlaydi</h3>
      {COPY_HELP.map((s) => (
        <details className="cs2-details rg" key={s.title}>
          <summary><span>{s.title}</span></summary>
          <div className="cs2-body">
            <ul className="rg-list">{s.items.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        </details>
      ))}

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
