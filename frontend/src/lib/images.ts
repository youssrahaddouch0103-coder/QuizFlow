/**
 * Images des questions : adresse publique et préparation avant l'envoi.
 * Avant l'envoi, la photo est réduite (1600 px au plus) et réencodée : elle reste légère pour
 * les téléphones des étudiants, et les métadonnées (lieu de la prise de vue…) disparaissent.
 */
import { api } from '../api/api'
import { t } from './i18n'
import { errorMessage } from './uiErrors'

export const MAX_SIDE = 1600
const MAX_UPLOAD = 3 * 1024 * 1024
const ACCEPTED = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']
export const IMAGE_ACCEPT = ACCEPTED.join(',')

export const imageUrl = (id: string) => `/api/public/images/${encodeURIComponent(id)}`

export class ImageError extends Error {}

/** Taille finale : le plus grand côté ne dépasse pas MAX_SIDE, sans jamais agrandir. */
export function fitSize(width: number, height: number, max = MAX_SIDE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height, 1))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/**
 * Prépare une image choisie par l'enseignant. Les GIF (souvent animés) sont gardés tels quels s'ils
 * sont assez légers ; les autres images passent par un canvas : WebP, ou JPEG si le navigateur ne
 * sait pas écrire le WebP. Le PNG est gardé pour les petites images (schémas nets, transparence).
 */
export async function prepareImage(file: File): Promise<{ blob: Blob; name: string }> {
  if (!ACCEPTED.includes(file.type)) {
    throw new ImageError('Format d’image non pris en charge : utilisez PNG, JPEG, GIF ou WebP.')
  }
  if (file.type === 'image/gif') {
    if (file.size > MAX_UPLOAD) throw new ImageError('Image trop lourde : 3 Mo maximum.')
    return { blob: file, name: file.name }
  }
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new ImageError('Impossible de lire cette image.')
  }
  const { width, height } = fitSize(bitmap.width, bitmap.height)
  const small = file.type === 'image/png' && file.size <= 400 * 1024 && width === bitmap.width
  if (small) {
    bitmap.close()
    return { blob: file, name: file.name }
  }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    bitmap.close()
    throw new ImageError('Impossible de lire cette image.')
  }
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  let blob = await toBlob(canvas, 'image/webp', 0.85)
  // Safari ancien : pas d'encodage WebP, le canvas renvoie alors du PNG.
  if (!blob || blob.type !== 'image/webp') {
    ctx.globalCompositeOperation = 'destination-over'
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    blob = await toBlob(canvas, 'image/jpeg', 0.85)
  }
  if (!blob) throw new ImageError('Impossible de lire cette image.')
  if (blob.size > MAX_UPLOAD) throw new ImageError('Image trop lourde : 3 Mo maximum.')
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg'
  return { blob, name: file.name.replace(/\.[^.]+$/, '') + '.' + ext }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

/** Première image d'un collage (Ctrl+V d'une capture d'écran), ou null. */
export function pastedImage(data: DataTransfer | null): File | null {
  if (!data) return null
  for (const item of Array.from(data.items)) {
    if (item.kind === 'file' && ACCEPTED.includes(item.type)) return item.getAsFile()
  }
  return null
}

/** Prépare puis envoie une image choisie (ou collée) ; renvoie son identifiant. */
export async function uploadQuestionImage(file: File): Promise<string> {
  const { blob, name } = await prepareImage(file)
  const { id } = await api.uploadImage(blob, name)
  return id
}

/** Message d'erreur lisible, dans la langue choisie. */
export function imageErrorText(e: unknown): string {
  return e instanceof ImageError ? t(e.message) : errorMessage(e)
}
