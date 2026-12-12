import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import type { ResultsView } from '../../api/types'
import { t } from '../i18n'
import ResultsReport from './ResultsReport'
import './ResultsReport.css'

/** Largeur de rendu du rapport (A4 à 96 ppp). */
const PAGE_PX = 794

/** Attend que les images du rapport soient chargées (ou en erreur) avant la capture. */
async function imagesReady(root: HTMLElement) {
  await Promise.all(
    Array.from(root.querySelectorAll('img')).map((img) =>
      img.complete ? Promise.resolve() : new Promise<void>((resolve) => {
        img.onload = () => resolve()
        img.onerror = () => resolve()
      }),
    ),
  )
}

/**
 * Construit le PDF des résultats : le rapport est rendu hors écran, chaque bloc est photographié
 * puis placé sur des pages A4, avec un pied de page (titre, numéro de page).
 */
export async function buildResultsPdf(results: ResultsView): Promise<Blob> {
  const host = document.createElement('div')
  host.setAttribute('aria-hidden', 'true')
  host.dir = document.documentElement.dir || 'ltr'
  Object.assign(host.style, { position: 'fixed', left: '-10000px', top: '0', width: `${PAGE_PX}px`, zIndex: '-1' })
  document.body.appendChild(host)
  const root = createRoot(host)
  try {
    flushSync(() => root.render(<ResultsReport results={results} />))
    await document.fonts?.ready
    await imagesReady(host)

    const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
    const pageW = pdf.internal.pageSize.getWidth()
    const pageH = pdf.internal.pageSize.getHeight()
    const margin = 12
    const footer = 10
    const usableW = pageW - 2 * margin
    const usableH = pageH - 2 * margin - footer
    const gap = 4
    let y = margin

    const blocks = Array.from(host.querySelectorAll<HTMLElement>('[data-block]'))
    for (const block of blocks) {
      const canvas = await html2canvas(block, { scale: 2, backgroundColor: null, useCORS: true, logging: false })
      let w = usableW
      let h = (canvas.height / canvas.width) * w
      if (h > usableH) {
        // Bloc plus haut qu'une page : réduit pour tenir sur une page entière.
        w = (usableH / h) * w
        h = usableH
      }
      if (y + h > margin + usableH) {
        pdf.addPage()
        y = margin
      }
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', margin + (usableW - w) / 2, y, w, h, undefined, 'FAST')
      y += h + gap
    }

    // Pied de page : nom de l'activité et numérotation.
    const pages = pdf.getNumberOfPages()
    for (let i = 1; i <= pages; i++) {
      pdf.setPage(i)
      pdf.setFontSize(8)
      pdf.setTextColor(120, 128, 145)
      pdf.text(`QuizFlow · ${results.session.code}`, margin, pageH - margin / 2)
      pdf.text(`${i} / ${pages}`, pageW - margin, pageH - margin / 2, { align: 'right' })
    }
    pdf.setProperties({ title: `${results.session.activityTitle} — ${t('Résultats')}`, creator: 'QuizFlow' })
    return pdf.output('blob')
  } finally {
    root.unmount()
    host.remove()
  }
}

export function resultsPdfName(results: ResultsView): string {
  const base = results.session.activityTitle.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)
  return `${base || 'QuizFlow'} - ${t('Résultats')}.pdf`
}
