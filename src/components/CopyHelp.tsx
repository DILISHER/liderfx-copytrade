// Nusxa hajmi rejimlari tushuntirishi va nusxalash bo'yicha maslahatlar.
// Qoidalar vps/copy.mjs dagi copyLot bilan mos bo'lishi kerak.

export function CopyHelp() {
  return (
    <>
      <details className="cs2-details rg">
        <summary>
          <span>Nusxa hajmi qanday ishlaydi?</span>
          <small>Proporsional, belgilangan lot, foiz</small>
        </summary>
        <div className="cs2-body">
          <p className="cfx-hint">Misol: treyder balansi $10 000, sizniki $1 000. Treyder 1.00 lot ochdi.</p>
          <div className="rg-mode">
            <div><strong>Balansga mos (proporsional)</strong><b>0.10 lot</b></div>
            <p>Treyder loti × (sizning balans ÷ treyder balansi). Sizning balans 10 barobar kichik, lot ham 10 barobar kichik. Risk treydernikiga o‘xshash qoladi.</p>
          </div>
          <div className="rg-mode">
            <div><strong>Belgilangan lot (masalan 0.05)</strong><b>0.05 lot</b></div>
            <p>Treyder qancha ochsa ham sizda doim shu lot. Treyderning katta va kichik bitimlari sizda bir xil bo‘ladi.</p>
          </div>
          <div className="rg-mode">
            <div><strong>Treyder lotidan foiz (masalan 50%)</strong><b>0.50 lot</b></div>
            <p>Treyder lotining foizi. Balans hisobga olinmaydi: bu misolda proporsionaldan 5 barobar katta risk. 100% = treyder bilan teng lot.</p>
          </div>
          <ul className="rg-list">
            <li><b>Maksimal lot</b>: hisoblangan lot bundan oshsa, shu qiymatgacha kesiladi.</li>
            <li><b>Eng kichik lot 0.01</b> (ba’zi juftlikda broker kattaroq talab qiladi). Balans juda kichik bo‘lsa, lot 0.01 ga ko‘tariladi va risk treydernikidan katta bo‘lib ketadi.</li>
            <li><b>Treyderlarni tanlash</b>: hech biri belgilanmasa, hamma treyder nusxalanadi.</li>
            <li><b>Pauza</b>: yangi bitim ochilmaydi va SL/TP o‘zgarmaydi. Treyder yopsa, sizdagi nusxa ham yopiladi.</li>
            <li>Treyderning Stop Loss va Take Profit’i ham ko‘chiriladi. Nusxani o‘zingiz yopsangiz, u qayta ochilmaydi.</li>
          </ul>
        </div>
      </details>

      <details className="cs2-details rg">
        <summary>
          <span>Yaxshiroq nusxalash</span>
          <small>Foyda ehtimolini oshiradigan qoidalar</small>
        </summary>
        <div className="cs2-body">
          <ul className="rg-list">
            <li>Treyderni bir necha haftalik emas, bir necha oylik natijasi va <b>eng katta pasayishi</b> bo‘yicha tanlang.</li>
            <li>G‘alaba foiziga aldanmang: kichik foydalar va bitta juda katta zarar ham yuqori foiz ko‘rsatadi.</li>
            <li>Stop Loss qo‘ymaydigan va zarardagi bitimga lot qo‘shib boradigan (martingeyl) treyderdan saqlaning.</li>
            <li>Proporsional rejimdan boshlang va Maksimal lot qo‘ying.</li>
            <li>Balans treyder lotiga mos bo‘lsin, aks holda 0.01 lot ham sizga katta bo‘ladi.</li>
            <li>Bir xil broker va hisob turi narx farqi va kechikishni kamaytiradi.</li>
            <li>Nusxalarni qo‘lda yopib yurmang: natijangiz treydernikidan uzoqlashadi.</li>
            <li>Avval demo hisobda sinang. Yo‘qotsangiz ham bardosh bera oladigan pulni ishlating.</li>
          </ul>
          <p className="cfx-hint">Bu qoidalar xavfni kamaytiradi, lekin foydani kafolatlamaydi.</p>
        </div>
      </details>
    </>
  )
}
