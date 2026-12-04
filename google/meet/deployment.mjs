import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export function meetDeployment(rawOrigin) {
  let url
  try {
    url = new URL(rawOrigin)
  } catch {
    throw new Error('Indiquez une origine HTTPS publique.')
  }
  const publicHost = /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(url.hostname)
    && !/\.(localhost|local)$/i.test(url.hostname)
  if (url.protocol !== 'https:' || !publicHost || url.port || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
    throw new Error('Indiquez une origine HTTPS publique sans chemin ni paramètres.')
  }

  return {
    addOns: {
      common: { name: 'QuizFlow', logoUrl: url.origin + '/office/icon-64.png' },
      meet: {
        web: {
          sidePanelUrl: url.origin + '/meet/panel',
          supportsScreenSharing: false,
          addOnOrigins: [url.origin],
        },
      },
    },
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    const json = JSON.stringify(meetDeployment(process.argv[2]), null, 2) + '\n'
    const output = process.argv[3]
    if (output) {
      mkdirSync(dirname(resolve(output)), { recursive: true })
      writeFileSync(output, json, { encoding: 'utf8', flag: 'wx' })
    } else process.stdout.write(json)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
