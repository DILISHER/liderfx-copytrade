import { useState } from 'react'
import { DnaRadar } from './DnaRadar'
import { DNA_QUESTIONS, followerAxes, loadAnswers, matchScore, saveAnswers, traderAxes } from '../utils/dna'
import type { Trader } from '../types'

export function DnaMatch({ trader }: { trader: Trader }) {
  const [answers, setAnswers] = useState(loadAnswers)
  const [editing, setEditing] = useState(false)
  const axes = traderAxes(trader)
  const you = followerAxes(answers)

  if (!axes) return <p className="dna-empty">Treyderning savdo tarixi hali yetarli emas, moslik hisoblanmaydi.</p>

  const score = you ? matchScore(axes, you) : null
  const answer = (i: number, level: number) => {
    const next = DNA_QUESTIONS.map((_, k) => (k === i ? level : answers[k] ?? null)) as number[]
    setAnswers(next)
    saveAnswers(next)
    if (followerAxes(next) && !you) setEditing(false)
  }

  return (
    <div className="dna-match">
      {score != null && (
        <div className="dna-match-head">
          <div><small>SIZGA MOSLIK</small><strong>{score}%</strong></div>
          <span className={score >= 80 ? 'good' : score >= 60 ? 'mid' : 'low'}>{score >= 80 ? 'Juda mos' : score >= 60 ? 'Mos' : 'Kam mos'}</span>
        </div>
      )}
      <DnaRadar trader={axes} you={you ?? undefined} color={trader.color} />
      <div className="dna-legend">
        <span><i style={{ background: trader.color }} />Treyder</span>
        {you && <span>- - - Siz</span>}
      </div>
      {!editing ? (
        <button type="button" className="btn-outline dna-ask" onClick={() => setEditing(true)}>{you ? 'Javoblarimni o‘zgartirish' : 'Menga mos keladimi?'}</button>
      ) : (
        <div className="dna-quiz">
          <p>Moslikni ko‘rish uchun 6 ta savolga javob bering.</p>
          {DNA_QUESTIONS.map((item, i) => (
            <fieldset key={item.q}>
              <legend>{item.q}</legend>
              {item.options.map((label, level) => (
                <button type="button" key={label} aria-pressed={answers[i] === level} className={answers[i] === level ? 'active' : ''} onClick={() => answer(i, level)}>{label}</button>
              ))}
            </fieldset>
          ))}
          <button type="button" className="dna-edit" onClick={() => setEditing(false)}>{you ? 'Tayyor' : 'Yopish'}</button>
        </div>
      )}
    </div>
  )
}
