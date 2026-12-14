import type { AppId } from '../components/AppLogo'
import { saveBlob } from '../api/client'

/** Même validation d’origine que les outils de préparation Microsoft et Google du dépôt. */
export function installationOrigin(raw: string, app: AppId): URL {
  const url = new URL(raw.trim())
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new Error('origin')
  if (app !== 'powerpoint' && (!/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(url.hostname) || /\.(localhost|local)$/i.test(url.hostname) || url.port)) throw new Error('origin')
  return url
}

async function template(name: string, url: URL) {
  const response = await fetch(`/install/${name}`)
  if (!response.ok) throw new Error('template')
  const raw = await response.text()
  if (!raw.includes('{{ORIGIN}}')) throw new Error('template')
  const filled = raw.split('{{ORIGIN}}').join(url.origin).split('{{HOST}}').join(url.host)
  if (filled.includes('{{')) throw new Error('template')
  return filled
}

export async function downloadInstallation(app: AppId, rawOrigin: string) {
  const url = installationOrigin(rawOrigin, app)
  if (app === 'meet') {
    const manifest = { addOns: { common: { name: 'QuizFlow', logoUrl: url.origin + '/office/icon-64.png' }, meet: { web: { sidePanelUrl: url.origin + '/meet/panel', supportsScreenSharing: false, addOnOrigins: [url.origin] } } } }
    saveBlob(new Blob([JSON.stringify(manifest, null, 2) + '\n'], { type: 'application/json' }), 'quizflow-meet-deployment.json')
    return
  }
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  if (app === 'powerpoint') {
    const [frame, pane] = await Promise.all([template('powerpoint-frame.xml', url), template('powerpoint-pane.xml', url)])
    zip.file('powerpoint-manifest.xml', frame)
    zip.file('powerpoint-pane-manifest.xml', pane)
  } else {
    zip.file('manifest.json', await template('teams-manifest.json', url))
    for (const name of ['color', 'outline']) {
      const response = await fetch(`/install/teams-${name}.png`)
      if (!response.ok) throw new Error('icon')
      const bytes = await response.arrayBuffer()
      const sig = new Uint8Array(bytes)
      if (sig[0] !== 137 || sig[1] !== 80 || sig[2] !== 78 || sig[3] !== 71) throw new Error('icon')
      zip.file(`${name}.png`, bytes)
    }
  }
  saveBlob(await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }), `quizflow-${app}-installation.zip`)
}
