import { QRCodeCanvas } from 'qrcode.react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'

/** QR code en image PNG (data URL), dessiné hors de la page pour être placé dans une diapositive. */
export function qrDataUrl(value: string, size = 600): string {
  const host = document.createElement('div')
  const root = createRoot(host)
  try {
    flushSync(() => root.render(<QRCodeCanvas value={value} size={size} marginSize={2} fgColor="#1b2a4a" bgColor="#ffffff" />))
    const canvas = host.querySelector('canvas')
    return canvas ? canvas.toDataURL('image/png') : ''
  } finally {
    root.unmount()
  }
}
