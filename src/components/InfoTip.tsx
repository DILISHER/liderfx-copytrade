import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

// CopyFX: atamalar yonidagi kichik "!" belgisi. Bossa pastdan oddiy tilda izoh chiqadi.
// Matnlar faqat izoh; hech qanday raqam yoki va'da yo'q.
export const GLOSSARY = {
  equity: {
    title: 'Umumiy kapital',
    text: 'Hisobdagi balans bilan ochiq pozitsiyalarning joriy foyda yoki zarari yig‘indisi (equity). Pozitsiyalar ochiq ekan, bu raqam o‘zgarib turadi.',
  },
  openpl: {
    title: 'Ochiq P&L',
    text: 'Hozir ochiq turgan pozitsiyalarning joriy foyda yoki zarari. Pozitsiya yopilgunicha u haqiqiy natija bo‘lmaydi.',
  },
  freemargin: {
    title: 'Bo‘sh marja',
    text: 'Yangi pozitsiya ochish uchun hisobda qolgan erkin mablag‘. U kamayib ketsa, brokerning o‘zi pozitsiyalarni yopishi mumkin.',
  },
  win: {
    title: 'G‘alaba ulushi (win rate)',
    text: 'Foyda bilan yopilgan bitimlarning barcha bitimlarga nisbati. Yuqori ulush har doim yaxshi degani emas: ko‘p kichik foyda bitta katta zararga yetmasligi mumkin.',
  },
  roi: {
    title: 'ROI (daromadlilik)',
    text: 'Qo‘yilgan mablag‘ga nisbatan foyda foizi. Masalan, +100% bo‘lsa, $100 mablag‘ $200 ga aylangan. O‘tgan natija kelajakni kafolatlamaydi.',
  },
  drawdown: {
    title: 'Drawdown (maksimal pasayish)',
    text: 'Hisob eng yuqori nuqtadan eng ko‘pi bilan necha foizga tushgani. Qancha kichik bo‘lsa, shuncha barqaror. Bu raqam sizning ehtimoliy zararingiz haqida tasavvur beradi.',
  },
  risk: {
    title: 'Risk darajasi',
    text: 'Treyder natijalarining tebranish darajasi: past, o‘rtacha yoki yuqori. Yuqori daraja katta foyda ham, katta zarar ham bo‘lishi mumkinligini bildiradi.',
  },
  dna: {
    title: 'DNA (savdo uslubi)',
    text: 'Treyderning savdo xarakterini 5 ta xususiyat bilan ko‘rsatadi: barqarorlik, xavf nazorati, faollik, daromad kuchi va kenglik. Diagramma qanchalik katta va tekis bo‘lsa, uslub shunchalik muvozanatli.',
  },
  curve: {
    title: 'Daromad egri chizig‘i',
    text: 'Hisob qiymatining vaqt bo‘yicha o‘zgarishi. Tekis va yuqoriga ketgan chiziq barqaror natijani, keskin sakrashlar yuqori xavfni ko‘rsatadi.',
  },
  whatif: {
    title: 'What-if simulyatsiyasi',
    text: 'Treyderning o‘tgan natijalari bo‘yicha hisoblangan taxminiy o‘yin: agar o‘sha paytda shu summani nusxalaganingizda nima bo‘lardi. Bu kelajak uchun kafolat emas.',
  },
  journal: {
    title: 'Bitim izohi',
    text: 'Har bir bitimga o‘z fikringizni yozing: nega kirdingiz, nima bo‘ldi, nimani o‘zgartirasiz. Izohlar faqat sizga ko‘rinadi va keyingi bitimlarda xatoni takrorlamaslikka yordam beradi.',
  },
  pf: {
    title: 'Profit Factor',
    text: 'Jami foydaning jami zararga nisbati. 1 dan katta bo‘lsa foyda zarardan ko‘p. Masalan, 2.0 degani har $1 zararga $2 foyda to‘g‘ri kelgan.',
  },
  avgtrade: {
    title: 'O‘rtacha bitim',
    text: 'Bitta bitimdan o‘rtacha qancha foyda yoki zarar chiqqani (jami natija / bitimlar soni).',
  },
  aum: {
    title: 'Boshqaruvdagi aktiv (AUM)',
    text: 'Nusxalovchilar shu treyderga ishonib ajratgan jami mablag‘.',
  },
  mincopy: {
    title: 'Minimal summa',
    text: 'Shu treyderni nusxalashni boshlash uchun kerak bo‘ladigan eng kam mablag‘.',
  },
  fee: {
    title: 'Performance fee',
    text: 'Nusxalovchi foydasidan treyderga beriladigan ulush foizi.',
  },
} as const

export type Term = keyof typeof GLOSSARY

export function InfoTip({ term }: { term: Term }) {
  const [open, setOpen] = useState(false)
  const g = GLOSSARY[term]

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      <button
        type="button"
        className="info-btn"
        aria-label={`${g.title}: izoh`}
        onClick={(e) => { e.stopPropagation(); setOpen(true) }}
      >
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true">
          <circle cx="8" cy="8" r="6.8" />
          <path d="M8 7.2v4" />
          <circle cx="8" cy="4.9" r=".55" fill="currentColor" stroke="none" />
        </svg>
      </button>
      {open && createPortal(
        <div onClick={(e) => e.stopPropagation()}>
          <div className="sheet-backdrop" onClick={() => setOpen(false)} />
          <div className="info-sheet" role="dialog" aria-modal="true" aria-label={g.title}>
            <div className="sheet-grab" />
            <strong>{g.title}</strong>
            <p>{g.text}</p>
            <button type="button" className="btn-primary block" onClick={() => setOpen(false)}>Tushunarli</button>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
