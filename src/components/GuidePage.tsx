// Ilovadan foydalanish qo'llanmasi (Menyu → Qo'llanma).

const SECTIONS: { title: string; items: string[] }[] = [
  { title: '1. Boshlash', items: [
    'Ilovani Telegram botdagi tugma orqali oching.',
    'Pastdagi «Profil» bo‘limidan «Broker ulash» ni oching.',
    'Rolni tanlang: Treyder (bitimlaringiz signal bo‘ladi) yoki Nusxalovchi (bitim nusxalanadi).',
    'Server, MT5 login va parolni yozib, «Hisobni ulash» ni bosing. Avval demo hisobda sinang.',
  ] },
  { title: '2. Treyder uchun', items: [
    'MT5 da odatdagidek savdo qiling: ochish, yopish, SL va TP followerlarga o‘tadi.',
    'Portfeldagi SAVE hamma ochiq bitimni yopadi.',
    'XAVFSIZ Stop Lossni ochilish narxidan foyda tomonga suradi.',
  ] },
  { title: '3. Nusxalovchi uchun', items: [
    'Treyderlar bo‘limida treyder profilini ochib, «Nusxalashni boshlash» ni bosing. Pullik treyderga avval obuna bo‘ling.',
    'Tanlangan treyder keyin o‘zgartirilmaydi. Tanlamaguningizcha hech kim nusxalanmaydi. O‘z treyder hisobingiz ham Treyderlar bo‘limidan tanlanadi.',
    'Hajm: fix lot (doim bir xil) yoki o‘suvchi lot (balans o‘ssa lot ham o‘sadi).',
    'Pauza: yangi bitim ochilmaydi va SL/TP o‘zgarmaydi. Treyder yopsa, sizdagi nusxa ham yopiladi (SL/TP ni o‘zingiz o‘zgartirmagan bo‘lsangiz).',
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
