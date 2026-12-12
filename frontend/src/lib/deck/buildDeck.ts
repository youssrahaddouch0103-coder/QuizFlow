import PptxGenJS from 'pptxgenjs'
import type { Activity, Question } from '../../api/types'
import { kindLabel, usesChoices } from '../format'
import { getLang, t } from '../i18n'
import { qrDataUrl } from './qr'

/**
 * Présentation PowerPoint générée à partir d'une activité : titre, « Rejoindre », une diapositive
 * par question (énoncé, image, réponses en couleur), résultats et fin. Les bonnes réponses vont
 * dans les notes du présentateur. Tout est construit dans le navigateur (pptxgenjs).
 */

export interface DeckOptions {
  titleSlide: boolean
  joinSlide: boolean
  /** Une diapositive fixe par question (support, impression). */
  questionSlides: boolean
  /** Diapositive podium / résultats (fixe). */
  resultsSlide: boolean
  /** Diapositive « Merci ». */
  endSlide: boolean
  speakerNotes: boolean
  /** Diapositive avec le complément QuizFlow déjà relié à l'activité (résultats en direct dans PowerPoint). */
  liveSlide: boolean
  /** Code de la session si elle a été préparée : affiché sur les diapositives. */
  sessionCode?: string
}

// Palette QuizFlow (sans #, format attendu par PowerPoint).
const NAVY = '1B2A4A'
const NAVY_SOFT = '2A3D66'
const GREEN = 'B5D38A'
const GREEN_DARK = '5E7F2E'
const PAPER = 'F4F5F0'
const MUTED = '5B6478'
const CHOICES = ['2F5D9E', '5E7F2E', '8C3B4F', '7A5A10', '1F6E6B', '4E5A70']
const FONT = 'Segoe UI'

const W = 13.333
const H = 7.5

const LETTERS = 'ABCDEFGH'

/** Le texte saisi par l'enseignant garde son propre sens d'écriture (un énoncé français reste LTR en interface arabe). */
const rtlText = (text: string) => /[\u0590-\u08FF]/.test(text)

/** Image du serveur convertie en PNG (PowerPoint ne lit pas toujours le WebP), avec ses dimensions. */
async function loadImage(id: string): Promise<{ data: string; w: number; h: number } | null> {
  try {
    const res = await fetch(`/api/public/images/${encodeURIComponent(id)}`)
    if (!res.ok) return null
    const url = URL.createObjectURL(await res.blob())
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image()
        el.onload = () => resolve(el)
        el.onerror = reject
        el.src = url
      })
      const canvas = document.createElement('canvas')
      const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight))
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
      canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height)
      return { data: canvas.toDataURL('image/png'), w: canvas.width, h: canvas.height }
    } finally {
      URL.revokeObjectURL(url)
    }
  } catch {
    return null
  }
}

/** Place une image dans un cadre en gardant ses proportions, centrée. */
function fit(img: { w: number; h: number }, box: { x: number; y: number; w: number; h: number }) {
  const ratio = Math.min(box.w / img.w, box.h / img.h)
  const w = img.w * ratio
  const h = img.h * ratio
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h }
}

function joinUrl(code?: string) {
  return `${window.location.origin}/join${code ? `/${code}` : ''}`
}

function hostLabel() {
  return `${window.location.host}/join`
}

/** Petit logo QuizFlow (carré arrondi + Q) et nom, en bas de diapositive. */
function brand(pptx: PptxGenJS, slide: PptxGenJS.Slide, dark: boolean, rtl: boolean) {
  const x = rtl ? W - 0.5 - 1.75 : 0.5
  slide.addText('Q', {
    shape: pptx.ShapeType.roundRect,
    rectRadius: 0.25,
    x,
    y: H - 0.72,
    w: 0.38,
    h: 0.38,
    fill: { color: dark ? GREEN : NAVY },
    color: dark ? NAVY : 'FFFFFF',
    fontFace: FONT,
    fontSize: 14,
    bold: true,
    align: 'center',
    valign: 'middle',
  })
  slide.addText('QuizFlow', {
    x: x + 0.45,
    y: H - 0.74,
    w: 1.4,
    h: 0.42,
    color: dark ? 'FFFFFF' : NAVY,
    fontFace: FONT,
    fontSize: 14,
    bold: true,
    valign: 'middle',
  })
}

/** Rappel « Rejoindre » discret en bas des diapositives de questions. */
function joinFooter(slide: PptxGenJS.Slide, code: string | undefined, rtl: boolean) {
  const text = code ? `${hostLabel()}  ·  ${t('Code')} ${code}` : hostLabel()
  slide.addText(text, {
    x: rtl ? 0.5 : W - 5.5,
    y: H - 0.72,
    w: 5,
    h: 0.4,
    align: rtl ? 'left' : 'right',
    color: MUTED,
    fontFace: FONT,
    fontSize: 12,
  })
}

function notesFor(q: Question, index: number): string {
  const lines = [t('Question {n}', { n: index + 1 }) + ' — ' + kindLabel[q.kind ?? 'CHOIX']]
  const good = q.choices.filter((c) => c.correct).map((c) => c.label.trim()).filter(Boolean)
  if ((q.kind ?? 'CHOIX') === 'CHOIX' && good.length) lines.push(t('Bonne réponse : {answer}', { answer: good.join(' / ') }))
  if (q.kind === 'CLASSEMENT') lines.push(t('Ordre attendu : {answer}', { answer: q.choices.map((c) => c.label).join(' → ') }))
  if (q.kind === 'COURTE' && q.expectedAnswer?.trim()) lines.push(t('Réponse attendue : {answer}', { answer: q.expectedAnswer.trim() }))
  if (q.explanation?.trim()) lines.push(t('Explication : {text}', { text: q.explanation.trim() }))
  return lines.join('\n')
}

/** Ce que voit le public pour les questions sans liste de réponses. */
function openPrompt(q: Question): { icon: string; text: string } {
  switch (q.kind) {
    case 'NUAGE':
      return { icon: '☁', text: t('Envoyez un ou deux mots : ils forment un nuage en direct.') }
    case 'NOTE':
      return { icon: '★★★★★', text: t('Donnez une note de 1 à 5 étoiles.') }
    case 'QR':
      return { icon: '?', text: t('Posez vos questions et votez pour celles des autres.') }
    case 'IDEES':
      return { icon: '💡', text: t('Proposez vos idées : l’IA les regroupe, puis tout le monde vote.') }
    case 'COURTE':
      return { icon: '✎', text: t('Écrivez votre réponse : elle est corrigée par l’IA.') }
    default:
      return { icon: '✎', text: t('Répondez sur votre téléphone.') }
  }
}

export async function buildDeck(activity: Activity, options: DeckOptions): Promise<Blob> {
  const rtl = getLang() === 'ar'
  const align = rtl ? 'right' : 'left'
  const pptx = new PptxGenJS()
  pptx.layout = 'LAYOUT_WIDE'
  pptx.rtlMode = rtl
  pptx.title = activity.title || t('Sans titre')
  pptx.company = 'QuizFlow'

  const title = activity.title?.trim() || t('Sans titre')
  const questions = activity.questions
  const isQuiz = activity.type === 'QUIZ'
  const code = options.sessionCode
  const joinSlide = options.joinSlide
  const qr = joinSlide ? qrDataUrl(joinUrl(code)) : ''

  // 1. Titre
  if (options.titleSlide) {
    const s = pptx.addSlide()
    s.background = { color: NAVY }
    s.addShape(pptx.ShapeType.ellipse, { x: W - 4.2, y: -1.6, w: 6, h: 6, fill: { color: NAVY_SOFT } })
    s.addShape(pptx.ShapeType.rect, { x: rtl ? W - 0.9 - 1.4 : 0.9, y: 2.35, w: 1.4, h: 0.12, fill: { color: GREEN } })
    s.addText(title, { x: 0.9, y: 2.6, w: W - 1.8, h: 1.9, color: 'FFFFFF', fontFace: FONT, fontSize: 48, bold: true, align, valign: 'top', rtlMode: rtlText(title), fit: 'shrink' })
    const subtitle = activity.description?.trim() ||
      `${isQuiz ? t('Quiz') : t('Sondage')} · ${questions.length > 1 ? t('{n} questions', { n: questions.length }) : t('{n} question', { n: questions.length })}`
    s.addText(subtitle, { x: 0.9, y: 4.55, w: W - 1.8, h: 0.9, color: 'C9D3E3', fontFace: FONT, fontSize: 22, align, valign: 'top', rtlMode: rtlText(subtitle) })
    brand(pptx, s, true, rtl)
  }

  // 2. Rejoindre
  if (joinSlide) {
    const s = pptx.addSlide()
    s.background = { color: PAPER }
    const textX = rtl ? 5.6 : 0.9
    s.addText(t('Rejoignez la session'), { x: textX, y: 0.9, w: 6.8, h: 1.1, color: NAVY, fontFace: FONT, fontSize: 40, bold: true, align, rtlMode: rtl })
    const steps = [t('Scannez le QR code avec votre téléphone'), t('ou ouvrez {url}', { url: hostLabel() }), code ? t('et entrez le code') : t('et entrez le code affiché au lancement')]
    steps.forEach((step, i) => {
      const y = 2.35 + i * 0.85
      s.addText(String(i + 1), { shape: pptx.ShapeType.ellipse, x: rtl ? textX + 6.8 - 0.55 : textX, y, w: 0.55, h: 0.55, fill: { color: GREEN }, color: NAVY, fontFace: FONT, fontSize: 16, bold: true, align: 'center', valign: 'middle' })
      s.addText(step, { x: rtl ? textX : textX + 0.75, y: y - 0.05, w: 6.05, h: 0.65, color: NAVY, fontFace: FONT, fontSize: 20, align, valign: 'middle', rtlMode: rtl })
    })
    if (code) {
      s.addText(code, { shape: pptx.ShapeType.roundRect, rectRadius: 0.2, x: rtl ? textX + 6.8 - 4.2 : textX, y: 5.0, w: 4.2, h: 1.1, fill: { color: NAVY }, color: GREEN, fontFace: FONT, fontSize: 44, bold: true, charSpacing: 8, align: 'center', valign: 'middle' })
    }
    const qrX = rtl ? 0.9 : W - 0.9 - 4.6
    s.addShape(pptx.ShapeType.roundRect, { x: qrX, y: 1.1, w: 4.6, h: 4.6, rectRadius: 0.08, fill: { color: 'FFFFFF' }, line: { color: 'DDE2EA', width: 1 } })
    if (qr) s.addImage({ data: qr, x: qrX + 0.3, y: 1.4, w: 4.0, h: 4.0 })
    brand(pptx, s, false, rtl)
  }

  // 2 bis. QuizFlow en direct : le complément est ajouté après la génération (voir liveSlide.ts).
  let liveSlideNumber = 0
  if (options.liveSlide) {
    const s = pptx.addSlide()
    s.background = { color: NAVY }
    liveSlideNumber = (options.titleSlide ? 1 : 0) + (joinSlide ? 1 : 0) + 1
    if (options.speakerNotes) {
      const intro = t('Diapositive QuizFlow en direct : pendant le diaporama, cliquez sur « Lancer la session » dans la diapositive. Les questions et les résultats s’affichent ici.')
      s.addNotes([intro, '', ...questions.map((q, i) => notesFor(q, i))].join('\n\n'))
    }
  }

  // 3. Questions
  for (const [qi, q] of (options.questionSlides ? questions : []).entries()) {
    const s = pptx.addSlide()
    s.background = { color: 'FFFFFF' }
    s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: W, h: 0.14, fill: { color: GREEN } })
    const kind = q.kind ?? 'CHOIX'
    const pill = t('Question {n} / {total}', { n: qi + 1, total: questions.length })
    s.addText(pill, { shape: pptx.ShapeType.roundRect, rectRadius: 0.5, x: rtl ? W - 0.6 - 2.6 : 0.6, y: 0.45, w: 2.6, h: 0.5, fill: { color: NAVY }, color: 'FFFFFF', fontFace: FONT, fontSize: 14, bold: true, align: 'center', valign: 'middle' })
    s.addText(kindLabel[kind], { x: rtl ? W - 0.6 - 2.6 - 3.2 : 3.4, y: 0.45, w: 3, h: 0.5, color: MUTED, fontFace: FONT, fontSize: 14, align, valign: 'middle', rtlMode: rtl })

    const image = q.imageId ? await loadImage(q.imageId) : null
    const textW = image ? 7.4 : W - 1.2
    const textX = rtl && image ? W - 0.6 - textW : 0.6
    s.addText(q.text.trim() || t('Sans titre'), { x: textX, y: 1.2, w: textW, h: 1.5, color: NAVY, fontFace: FONT, fontSize: 32, bold: true, align, valign: 'top', rtlMode: rtlText(q.text), fit: 'shrink' })
    if (image) {
      const box = { x: rtl ? 0.6 : W - 0.6 - 4.6, y: 1.2, w: 4.6, h: usesChoices(kind) ? 2.4 : 4.9 }
      s.addImage({ data: image.data, ...fit(image, box) })
    }

    if (usesChoices(kind) && q.choices.length) {
      const items = q.choices.slice(0, 8)
      const cols = items.length > 4 ? 2 : items.length > 2 ? 2 : 1
      const rows = Math.ceil(items.length / cols)
      const top = image ? 3.85 : 3.0
      const areaH = H - 1.0 - top
      const gap = 0.22
      const cellW = (W - 1.2 - gap * (cols - 1)) / cols
      const cellH = Math.min(1.05, (areaH - gap * (rows - 1)) / rows)
      items.forEach((c, i) => {
        const col = rtl ? cols - 1 - (i % cols) : i % cols
        const row = Math.floor(i / cols)
        const x = 0.6 + col * (cellW + gap)
        const y = top + row * (cellH + gap)
        const color = CHOICES[i % CHOICES.length]
        s.addShape(pptx.ShapeType.roundRect, { x, y, w: cellW, h: cellH, rectRadius: 0.15, fill: { color: 'F6F7F9' }, line: { color: 'E1E5EC', width: 1 } })
        const letterX = rtl ? x + cellW - 0.15 - (cellH - 0.3) : x + 0.15
        s.addText(kind === 'CLASSEMENT' ? String(i + 1) : LETTERS[i], { shape: pptx.ShapeType.roundRect, rectRadius: 0.2, x: letterX, y: y + 0.15, w: cellH - 0.3, h: cellH - 0.3, fill: { color }, color: 'FFFFFF', fontFace: FONT, fontSize: 20, bold: true, align: 'center', valign: 'middle' })
        s.addText(c.label.trim() || '—', { x: rtl ? x + 0.2 : x + cellH, y, w: cellW - cellH - 0.2, h: cellH, color: NAVY, fontFace: FONT, fontSize: 22, align, valign: 'middle', rtlMode: rtlText(c.label), fit: 'shrink' })
      })
    } else {
      const prompt = openPrompt(q)
      const boxW = image ? 7.4 : W - 1.2
      const boxX = rtl && image ? W - 0.6 - boxW : 0.6
      s.addShape(pptx.ShapeType.roundRect, { x: boxX, y: 3.3, w: boxW, h: 2.6, rectRadius: 0.08, fill: { color: 'EEF4E3' }, line: { color: GREEN, width: 1.5, dashType: 'dash' } })
      s.addText(prompt.icon, { x: boxX, y: 3.55, w: boxW, h: 1.1, color: GREEN_DARK, fontFace: FONT, fontSize: 44, bold: true, align: 'center', valign: 'middle' })
      s.addText(prompt.text, { x: boxX + 0.4, y: 4.65, w: boxW - 0.8, h: 1.0, color: NAVY, fontFace: FONT, fontSize: 20, align: 'center', valign: 'middle', rtlMode: rtl })
    }

    if (options.speakerNotes) s.addNotes(notesFor(q, qi))
    joinFooter(s, code, rtl)
    brand(pptx, s, false, rtl)
  }

  // 4. Résultats et fin
  if (options.resultsSlide) {
    const r = pptx.addSlide()
    r.background = { color: PAPER }
    r.addText(isQuiz ? t('Le podium') : t('Les résultats'), { x: 0.9, y: 0.7, w: W - 1.8, h: 1, color: NAVY, fontFace: FONT, fontSize: 40, bold: true, align: 'center' })
    if (isQuiz) {
      const podium: [number, number, string][] = [[2, 2.2, NAVY_SOFT], [1, 3.2, GREEN], [3, 1.5, MUTED]]
      podium.forEach(([rank, h, color], i) => {
        const x = W / 2 - 1.8 * 1.5 - 0.15 + i * (1.8 + 0.15)
        r.addText(String(rank), { shape: pptx.ShapeType.roundRect, rectRadius: 0.06, x, y: 6.3 - h, w: 1.8, h, fill: { color }, color: rank === 1 ? NAVY : 'FFFFFF', fontFace: FONT, fontSize: 44, bold: true, align: 'center', valign: 'top' })
      })
    } else {
      ;[0.82, 0.55, 0.3].forEach((v, i) => {
        r.addShape(pptx.ShapeType.roundRect, { x: 2.4, y: 2.4 + i * 1.1, w: 8.5 * v, h: 0.7, rectRadius: 0.2, fill: { color: CHOICES[i] } })
      })
    }
    r.addText(t('Les résultats s’affichent en direct dans QuizFlow.'), { x: 0.9, y: 6.45, w: W - 1.8, h: 0.5, color: MUTED, fontFace: FONT, fontSize: 16, align: 'center', rtlMode: rtl })
    if (options.speakerNotes) r.addNotes(t('Affichez les résultats depuis la page de la session en direct.'))
  }

  if (options.endSlide) {
    const end = pptx.addSlide()
    end.background = { color: NAVY }
    end.addShape(pptx.ShapeType.ellipse, { x: -1.8, y: 3.6, w: 6, h: 6, fill: { color: NAVY_SOFT } })
    end.addText(t('Merci pour votre participation !'), { x: 0.9, y: 2.5, w: W - 1.8, h: 1.6, color: 'FFFFFF', fontFace: FONT, fontSize: 48, bold: true, align: 'center', valign: 'middle', rtlMode: rtl })
    end.addText(title, { x: 0.9, y: 4.1, w: W - 1.8, h: 0.8, color: GREEN, fontFace: FONT, fontSize: 22, align: 'center', rtlMode: rtlText(title) })
    brand(pptx, end, true, rtl)
  }

  const deck = (await pptx.write({ outputType: 'blob' })) as Blob
  if (!liveSlideNumber) return deck
  const { addLiveSlide } = await import('./liveSlide')
  return addLiveSlide(deck, liveSlideNumber, { id: activity.id, title })
}

/** Nom de fichier lisible à partir du titre de l'activité. */
export function deckFileName(activity: Activity): string {
  const base = (activity.title || 'QuizFlow').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)
  return `${base || 'QuizFlow'}.pptx`
}
