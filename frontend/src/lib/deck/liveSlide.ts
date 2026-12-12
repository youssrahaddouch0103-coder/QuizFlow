import JSZip from 'jszip'
import { INSTANCE_LINK_SETTING } from '../slideLinks'
import { t } from '../i18n'

/**
 * Diapositive « QuizFlow en direct » : le complément de contenu QuizFlow est placé sur la diapositive,
 * déjà relié à l'activité (même réglage que lorsque l'enseignant choisit l'activité dans le complément).
 * Pendant le diaporama, le complément affiche « Lancer la session » et pilote toute l'activité.
 * Si le complément n'est pas installé, PowerPoint affiche l'image de secours.
 */

/** Identifiant du complément de contenu (microsoft/powerpoint/manifest.template.xml). */
export const CONTENT_ADDIN_ID = 'e2c9a6c3-6e6f-4bfb-bfc9-26dd0ff15752'
const ADDIN_VERSION = '1.0.0.0'

// Diapositive 16:9 de pptxgenjs (LAYOUT_WIDE) en EMU.
const SLIDE_CX = 12192000
const SLIDE_CY = 6858000

const PCA_NS = 'http://schemas.microsoft.com/office/powerpoint/2013/contentapp'
const WE_NS = 'http://schemas.microsoft.com/office/webextensions/webextension/2010/11'
const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const REL_WEBEXT = 'http://schemas.microsoft.com/office/2011/relationships/webextension'
const REL_IMAGE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image'

const xml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function guid() {
  const hex = crypto.getRandomValues(new Uint8Array(16))
  hex[6] = (hex[6] & 0x0f) | 0x40
  hex[8] = (hex[8] & 0x3f) | 0x80
  const h = Array.from(hex, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()
  return `{${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}}`
}

/** Image affichée tant que le complément n'est pas chargé (et dans les aperçus). */
export function liveSnapshot(title: string): Uint8Array {
  const canvas = document.createElement('canvas')
  canvas.width = 1600
  canvas.height = 900
  const g = canvas.getContext('2d')!
  g.fillStyle = '#1b2a4a'
  g.fillRect(0, 0, 1600, 900)
  g.fillStyle = '#2a3d66'
  g.beginPath()
  g.arc(1420, 120, 380, 0, Math.PI * 2)
  g.fill()
  // Logo
  g.fillStyle = '#b5d38a'
  g.beginPath()
  g.roundRect(700, 230, 200, 200, 44)
  g.fill()
  g.fillStyle = '#1b2a4a'
  g.font = '800 130px "Segoe UI", Arial, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('Q', 800, 336)
  g.fillStyle = '#ffffff'
  g.font = '800 64px "Segoe UI", Arial, sans-serif'
  g.fillText(title.length > 48 ? title.slice(0, 47) + '…' : title, 800, 540)
  g.fillStyle = '#b5d38a'
  g.font = '600 36px "Segoe UI", Arial, sans-serif'
  g.fillText(t('QuizFlow en direct'), 800, 615)
  g.fillStyle = '#c9d3e3'
  g.font = '400 30px "Segoe UI", Arial, sans-serif'
  g.fillText(t('Lancez le diaporama puis cliquez sur « Lancer la session ».'), 800, 700)
  const data = atob(canvas.toDataURL('image/png').split(',')[1])
  return Uint8Array.from(data, (c) => c.charCodeAt(0))
}

/**
 * Place le complément sur la diapositive n° {@code slideNumber} (1 = première) de la présentation.
 * La diapositive doit déjà exister (pptxgenjs) : on y ajoute le cadre du complément.
 */
export async function addLiveSlide(deck: Blob, slideNumber: number, activity: { id: string; title: string }): Promise<Blob> {
  const zip = await JSZip.loadAsync(deck)
  // Pas d'entrées « dossier » dans le paquet : PowerPoint n'attend que des fichiers.
  const put = (name: string, data: string | Uint8Array) => zip.file(name, data, { createFolders: false })
  const slidePath = `ppt/slides/slide${slideNumber}.xml`
  const relsPath = `ppt/slides/_rels/slide${slideNumber}.xml.rels`
  const slide = await zip.file(slidePath)?.async('string')
  const rels = await zip.file(relsPath)?.async('string')
  const presentation = await zip.file('ppt/presentation.xml')?.async('string')
  const presRels = await zip.file('ppt/_rels/presentation.xml.rels')?.async('string')
  const types = await zip.file('[Content_Types].xml')?.async('string')
  if (!slide || !rels || !presentation || !presRels || !types) return deck

  // Même structure que le modèle de Microsoft (office-addin-dev-settings, PowerPointPresentationWithContent.pptx).
  // Identifiant Office.js de la diapositive : « sldId#creationId ».
  const presRelId = new RegExp(`Id="(rId\\d+)"[^>]*Target="slides/slide${slideNumber}\\.xml"`).exec(presRels)?.[1]
    ?? new RegExp(`Target="slides/slide${slideNumber}\\.xml"[^>]*Id="(rId\\d+)"`).exec(presRels)?.[1]
  const sldId = presRelId ? new RegExp(`<p:sldId id="(\\d+)" r:id="${presRelId}"`).exec(presentation)?.[1] : undefined
  const creationId = String(1_000_000_000 + Math.floor(Math.random() * 2_000_000_000))
  const slideId = sldId ? `${sldId}#${creationId}` : creationId

  const link = { version: 1, slideId, activityId: activity.id, title: activity.title }
  const n = 1 + Object.keys(zip.files).filter((f) => /^ppt\/webextensions\/webextension\d+\.xml$/.test(f)).length
  const media = `quizflow-live-${n}.png`
  put(`ppt/media/${media}`, liveSnapshot(activity.title))

  put(`ppt/webextensions/webextension${n}.xml`,
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<we:webextension xmlns:we="${WE_NS}" xmlns:r="${REL_NS}" id="${guid()}">` +
      `<we:reference id="${CONTENT_ADDIN_ID}" version="${ADDIN_VERSION}" store="developer" storeType="Registry"/>` +
      `<we:alternateReferences/>` +
      `<we:properties><we:property name="${INSTANCE_LINK_SETTING}" value="${xml(JSON.stringify(link))}"/></we:properties>` +
      `<we:bindings/>` +
      `<we:snapshot r:embed="rId1"/>` +
      `</we:webextension>`,
  )
  put(`ppt/webextensions/_rels/webextension${n}.xml.rels`,
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL_IMAGE}" Target="../media/${media}"/></Relationships>`,
  )

  const weRel = 'rIdQfWe'
  const imgRel = 'rIdQfImg'
  put(relsPath,
    rels.replace(
      '</Relationships>',
      `<Relationship Id="${weRel}" Type="${REL_WEBEXT}" Target="../webextensions/webextension${n}.xml"/>` +
        `<Relationship Id="${imgRel}" Type="${REL_IMAGE}" Target="../media/${media}"/></Relationships>`,
    ),
  )

  const frame =
    `<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">` +
    `<mc:Choice xmlns:we="${WE_NS}" xmlns:pca="${PCA_NS}" Requires="we pca">` +
    `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="900" name="QuizFlow"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>` +
    `<p:xfrm><a:off x="0" y="0"/><a:ext cx="${SLIDE_CX}" cy="${SLIDE_CY}"/></p:xfrm>` +
    `<a:graphic><a:graphicData uri="${WE_NS}"><we:webextensionref xmlns:r="${REL_NS}" r:id="${weRel}"/></a:graphicData></a:graphic></p:graphicFrame>` +
    `</mc:Choice><mc:Fallback>` +
    `<p:pic><p:nvPicPr><p:cNvPr id="900" name="QuizFlow"/><p:cNvPicPr><a:picLocks noGrp="1" noRot="1" noChangeAspect="1" noMove="1" noResize="1" noEditPoints="1" noAdjustHandles="1" noChangeArrowheads="1" noChangeShapeType="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>` +
    `<p:blipFill><a:blip r:embed="${imgRel}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>` +
    `<p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${SLIDE_CX}" cy="${SLIDE_CY}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>` +
    `</mc:Fallback></mc:AlternateContent>`
  const ext =
    `<p:extLst><p:ext uri="{BB962C8B-B14F-4D97-AF65-F5344CB8AC3E}">` +
    `<p14:creationId xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" val="${creationId}"/></p:ext></p:extLst>`
  // Le creationId se place dans <p:cSld>, juste après l'arbre des formes.
  put(slidePath, slide.replace('</p:spTree>', frame + '</p:spTree>' + ext))

  put('[Content_Types].xml',
    types.replace(
      '</Types>',
      `<Override PartName="/ppt/webextensions/webextension${n}.xml" ContentType="application/vnd.ms-office.webextension+xml"/></Types>`,
    ),
  )

  return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' })
}
