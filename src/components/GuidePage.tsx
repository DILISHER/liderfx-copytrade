// Ilovadan foydalanish qo'llanmasi (Menyu → Qo'llanma).

const SECTIONS: { title: string; items: string[] }[] = [
  { title: '1. Boshlash', items: [
    'Ilovani Telegram botdagi tugma orqali oching.',
    'Menyu yoki Portfeldan «Broker ulash» ni oching.',
    'Rolni tanlang: Follower (bitim nusxalanadi) yoki Treyder (bitimlaringiz signal bo‘ladi).',
    'MT5 login, server va parolni yozib, «Hisobni ulash» ni bosing. Avval demo hisobda sinang.',
  ] },
  { title: '2. Treyder uchun', items: [
    'MT5 da odatdagidek savdo qiling: ochish, yopish, SL va TP followerlarga o‘tadi.',
    'Portfeldagi SAVE hamma ochiq bitimni yopadi.',
    'XAVFSIZ Stop Lossni ochilish narxidan foyda tomonga suradi.',
  ] },
  { title: '3. Follower uchun', items: [
    'Portfeldagi sozlamada kuzatadigan treyderni belgilang. Hech birini belgilamasangiz, HAMMA treyder nusxalanadi.',
    'Hajm: proporsional (balansga qarab), fix lot yoki treyder lotining foizi. Maksimal lotni ham qo‘ying.',
    'Basket: ikki va undan ko‘p treyderni belgilab, har biriga ulush (%) bering. Jami 100% dan oshmaydi.',
    'Ulush bermasangiz, har treyder to‘liq balansingiz bo‘yicha nusxalanadi va risk ko‘payadi.',
    'Pauza: yangi bitim ochilmaydi. Treyder yopsa ham, sizdagi nusxa ochiq qoladi, uni o‘zingiz yoping.',
    'Nusxani o‘zingiz yopsangiz, u qayta ochilmaydi.',
  ] },
  { title: '4. Natijalarni ko‘rish', items: [
    'Pozitsiyalar va tarix: ochiq va yopilgan bitimlar.',
    'Jurnal: kunlar bo‘yicha bitimlar, har biriga izoh yozish mumkin.',
    'Statistika: jami natija, g‘alaba foizi, Profit Factor, eng katta pasayish, simvol va soat bo‘yicha.',
    'Kalendar: har kunlik foyda va zarar.',
    'Risk menejment: 10 bitimlik sinov, lot va narx kalkulyatori.',
  ] },
  { title: '5. Muhim ogohlantirishlar', items: [
    'Forex yuqori xavfli. Nusxa-savdo foyda kafolatlamaydi.',
    'Kichik balansda eng kichik lot (0.01) treydernikidan ko‘proq risk berishi mumkin.',
    'Treyderlar bo‘limidagi Basket va Squad kartalari hozircha namuna, haqiqiy hisobga ulanmagan.',
    'MT5 parolini faqat «Broker ulash» oynasiga yozing, chatga yubormang.',
  ] },
]

export function GuidePage() {
  return (
    <div className="screen">
      {SECTIONS.map((s, i) => (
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
