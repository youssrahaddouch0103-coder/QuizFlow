import { useEffect, useState, type FormEvent } from 'react'
import type { ResultsView } from '../api/types'
import { request, saveBlob } from '../api/client'
import { errorMessage } from '../lib/uiErrors'
import { getLang } from '../lib/i18n'
import { ErrorAlert } from './ui'
import './DecisionPanel.css'

type Decision = { id: string; questionId: string; optionLabel: string; votes: number; decision: string; action?: string; responsible?: string; dueDate?: string; confirmedAt: string }
const copy = {
 fr: ['Décider ensemble', 'Transformez les votes en actions. Vous confirmez la décision ; le résultat du vote reste conservé.', 'Vote collectif', 'Proposition retenue', 'Décision à confirmer', 'Action à mener (facultatif)', 'Responsable (facultatif)', 'Échéance (facultative)', 'Confirmer et conserver', 'Décision confirmée', 'Télécharger le plan d’action', 'Terminez un sondage avec des votes pour confirmer une décision.', 'Une décision confirmée est conservée et ne peut pas être écrasée.', 'Enregistrement…'],
 en: ['Decide together', 'Turn votes into actions. You confirm the decision; voting results are preserved.', 'Collective vote', 'Selected proposal', 'Decision to confirm', 'Next action (optional)', 'Owner (optional)', 'Due date (optional)', 'Confirm and save', 'Confirmed decision', 'Download action plan', 'Complete a poll with votes to confirm a decision.', 'A confirmed decision is preserved and cannot be overwritten.', 'Saving…'],
 ar: ['اتخاذ القرار معاً', 'حوّلوا التصويت إلى إجراءات. يؤكد المنظم القرار مع الاحتفاظ بنتائج التصويت.', 'التصويت الجماعي', 'المقترح المختار', 'القرار المراد تأكيده', 'الإجراء التالي (اختياري)', 'المسؤول (اختياري)', 'الموعد النهائي (اختياري)', 'تأكيد وحفظ', 'قرار مؤكد', 'تنزيل خطة العمل', 'أكمل استطلاعاً يتضمن أصواتاً لتأكيد القرار.', 'يتم حفظ القرار المؤكد ولا يمكن استبداله.', 'جارٍ الحفظ…'],
}
export function DecisionPanel({ results }: { results: ResultsView }) {
 const c = copy[getLang()]
 const [items, setItems] = useState<Decision[]>([])
 const [loaded, setLoaded] = useState(false)
 const [error, setError] = useState<string | null>(null)
 const [busy, setBusy] = useState(false)
 const [qid, setQid] = useState('')
 const [oid, setOid] = useState('')
 const [decision, setDecision] = useState('')
 const [action, setAction] = useState('')
 const [responsible, setResponsible] = useState('')
 const [dueDate, setDueDate] = useState('')
 const path = `/api/sessions/${results.session.id}/decisions`
 useEffect(() => { let alive = true; setLoaded(false); request<Decision[]>(path).then(v => { if(alive) {setItems(v); setLoaded(true)} }).catch(e => {if(alive) setError(errorMessage(e))}); return () => {alive=false} }, [path])
 const eligible = results.questions.filter(q => (q.kind === 'CHOIX' || q.kind === 'IDEES') && !items.some(d => d.questionId === q.id))
 const question = eligible.find(q => q.id === qid) ?? eligible[0]
 const options = question?.kind === 'IDEES' ? (question.contributions ?? []).filter(i => !i.hidden && !i.mergedInto && i.votes > 0).map(i => ({id:i.id, label:i.text, votes:i.votes})) : (question?.choices ?? []).filter(i => i.count > 0).map(i => ({id:i.id, label:i.label, votes:i.count}))
 const selected = options.find(o => o.id === oid) ?? options[0]
 async function confirm(e: FormEvent) {
  e.preventDefault(); if(!question || !selected) return
  setBusy(true); setError(null)
  try { const item = await request<Decision>(path, {method:'POST', body:{questionId:question.id, optionId:selected.id, decision:decision.trim(), action, responsible, dueDate:dueDate || null}}); setItems(v => [...v,item]); setDecision(''); setAction(''); setResponsible(''); setDueDate(''); setQid(''); setOid('') }
  catch(e) {setError(errorMessage(e))} finally {setBusy(false)}
 }
 return <section className="card stack decision-panel" aria-labelledby="decision-title" dir={getLang()==='ar' ? 'rtl' : undefined}>
  <div><h2 id="decision-title">{c[0]}</h2><p className="muted">{c[1]}</p></div>
  <ErrorAlert message={error}/>
  {items.map(d => <article key={d.id} className="decision-panel__saved"><span className="badge badge-success">{c[9]}</span><h3>{d.decision}</h3><p>{d.optionLabel} · {d.votes} {getLang()==='fr'?'vote(s)':getLang()==='ar'?'صوت':'vote(s)'}</p>{d.action && <p>{d.action}</p>}<p className="muted small">{[d.responsible,d.dueDate, new Date(d.confirmedAt).toLocaleString()].filter(Boolean).join(' · ')}</p></article>)}
  {loaded && question ? <form className="stack" onSubmit={confirm}>
   <label>{c[2]}<select value={question.id} onChange={e=>{setQid(e.target.value);setOid('');setDecision('')}}>{eligible.map(q=><option key={q.id} value={q.id}>{q.text}</option>)}</select></label>
   <label>{c[3]}<select value={selected?.id ?? ''} onChange={e=>setOid(e.target.value)} required>{options.map(o=><option key={o.id} value={o.id}>{o.label} · {o.votes}</option>)}</select></label>
   <label>{c[4]}<textarea value={decision} onChange={e=>setDecision(e.target.value)} required maxLength={1000} rows={2}/></label>
   <label>{c[5]}<textarea value={action} onChange={e=>setAction(e.target.value)} maxLength={1000} rows={2}/></label>
   <div className="decision-panel__fields"><label>{c[6]}<input value={responsible} onChange={e=>setResponsible(e.target.value)} maxLength={120}/></label><label>{c[7]}<input type="date" value={dueDate} onChange={e=>setDueDate(e.target.value)}/></label></div>
   <p className="muted small">{c[12]}</p><button className="btn btn-primary" disabled={busy || !selected || !decision.trim()}>{busy?c[13]:c[8]}</button>
  </form> : loaded && items.length===0 ? <p className="muted">{c[11]}</p> : null}
  {items.length>0 && <button className="btn btn-outline" onClick={()=>saveBlob(new Blob([JSON.stringify({session:results.session,decisions:items},null,2)],{type:'application/json'}),`QuizFlow-actions-${results.session.code}.json`)}>{c[10]}</button>}
 </section>
}
