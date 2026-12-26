// Nusxa hajmi rejimlari tushuntirishi va nusxalash bo'yicha maslahatlar.
// Qoidalar vps/copy.mjs dagi copyLot bilan mos bo'lishi kerak.

export function CopyHelp() {
  return (
    <>
      <details className="cs2-details rg">
        <summary>
          <span>Nusxa hajmi qanday ishlaydi?</span>
          <small>Fix lot va O‘suvchi lot</small>
        </summary>
        <div className="cs2-body">
          <p className="cfx-hint"><b>Fix lot</b>: treyder qancha lot ochsa ham, sizda har bir bitim siz belgilagan lot bilan ochiladi.</p>
          <p className="cfx-hint"><b>O‘suvchi lot</b>: lot balansingizga qarab o‘zi o‘zgaradi. Har $500 ga 0.01 qo‘yilsa: $1 000 da 0.02, $2 000 da 0.04. Balans tushsa lot ham kamayadi.</p>
          <ul className="rg-list">
            <li><b>Eng kichik lot 0.01</b> (ba’zi juftlikda broker kattaroq talab qiladi).</li>
            <li><b>Treyder</b> Treyderlar bo‘limida tanlanadi. Tanlanmasa, hech kim nusxalanmaydi.</li>
            <li><b>Pauza</b>: yangi bitim ochilmaydi va SL/TP o‘zgarmaydi. Treyder yopsa, sizdagi nusxa ham yopiladi (SL/TP ni o‘zingiz o‘zgartirmagan bo‘lsangiz).</li>
            <li>Treyderning Stop Loss va Take Profit’i ham ko‘chiriladi. Nusxani o‘zingiz yopsangiz, u qayta ochilmaydi. SL/TP ni o‘zingiz o‘zgartirsangiz, u saqlanadi va statistikangizga ta’sir qiladi.</li>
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
            <li>0.01 lotdan boshlang, natijani ko‘rib oshiring.</li>
            <li>Lot balansingizga mos bo‘lsin, kichik balansda 0.01 ham katta risk bo‘lishi mumkin.</li>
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
