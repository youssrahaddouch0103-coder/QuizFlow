import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'
import { meetDeployment } from '../../google/meet/deployment.mjs'

function compile(file) {
  return ts.transpileModule(readFileSync(new URL(file, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText
}

function moduleUrl(source) {
  return 'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
}

const routes = moduleUrl(compile('../src/integrations/meet/meetRoutes.ts'))
const { readMeetEntry, meetStageUrl, isMeetRoute } = await import(routes)
const adapterCode = compile('../src/integrations/meet/meetAdapter.ts').replace("'./meetRoutes'", JSON.stringify(routes))
const { createMeetAdapter } = await import(moduleUrl(adapterCode))
const origin = 'https://quizflow.example.org'
const project = '123456789012'

function adapterFor({ frame = 'SIDE_PANEL', refuse = false, failFirst = false } = {}) {
  const calls = { loads: 0, panels: 0, stages: 0, sessions: [], shares: [] }
  const sdk = {
    getFrameType() { return frame },
    async createAddonSession(options) {
      calls.sessions.push(options)
      return {
        async createSidePanelClient() {
          calls.panels++
          return { async startActivity(state) {
            if (refuse) throw new Error('ERROR_NOT_ALLOWED')
            calls.shares.push(state)
          } }
        },
        async createMainStageClient() { calls.stages++ },
      }
    },
  }
  return {
    calls,
    adapter: createMeetAdapter(project, async () => {
      calls.loads++
      if (failFirst && calls.loads === 1) throw new Error('temporaire')
      return sdk
    }, () => origin),
  }
}

test('initialise uniquement le client du panneau et partage l’initialisation', async () => {
  const { adapter, calls } = adapterFor()
  assert.equal(calls.loads, 0)
  const [context, caps] = await Promise.all([adapter.initialize(), adapter.getCapabilities()])
  assert.deepEqual(context, { surface: 'host', meeting: true })
  assert.deepEqual(caps, { shareToStage: true })
  assert.deepEqual(calls.sessions, [{ cloudProjectNumber: project }])
  assert.equal(calls.panels, 1)
  assert.equal(calls.stages, 0)
})

test('ouvre la scène participant avec un code public et exige HTTPS', async () => {
  const { adapter, calls } = adapterFor()
  await adapter.shareSession({ code: 'MET123' })
  assert.deepEqual(calls.shares, [{ mainStageUrl: origin + '/meet/stage/join/MET123' }])
  await assert.rejects(adapter.shareSession({ code: '../admin' }), /invalide/)
  assert.throws(() => meetStageUrl('http://localhost', 'MET123'), /HTTPS/)
})

test('la scène ne peut ni connecter un animateur ni démarrer une autre activité', async () => {
  const { adapter, calls } = adapterFor({ frame: 'MAIN_STAGE' })
  assert.deepEqual(await adapter.initialize(), { surface: 'participant', meeting: true })
  assert.deepEqual(await adapter.getCapabilities(), { shareToStage: false })
  await assert.rejects(adapter.authenticate(() => assert.fail('accès animateur')))
  await assert.rejects(adapter.shareSession({ code: 'MET123' }))
  assert.equal(calls.panels, 0)
  assert.equal(calls.stages, 1)
})

test('affiche une erreur de partage exploitable et autorise un retry du SDK', async () => {
  const { adapter } = adapterFor({ refuse: true, failFirst: true })
  await assert.rejects(adapter.initialize(), /temporaire/)
  assert.equal((await adapter.initialize()).surface, 'host')
  await assert.rejects(adapter.shareSession({ code: 'MET123' }), /refusé le partage/)
})

test('détecte une configuration manquante avant de charger le SDK', async () => {
  const adapter = createMeetAdapter(undefined, () => assert.fail('SDK chargé sans configuration'))
  await assert.rejects(adapter.initialize(), /numéro du projet/)
})

test('ouvre seulement les points d’entrée attendus et conserve leur rôle', () => {
  assert.deepEqual(readMeetEntry('/meet/panel'), { surface: 'host' })
  assert.deepEqual(readMeetEntry('/meet/stage/join/MET123'), { surface: 'participant', code: 'MET123' })
  assert.equal(readMeetEntry('/meet/stage/join/MET123/edit'), null)
  assert.equal(isMeetRoute('/meeting'), false)
})

test('génère un manifeste Meet limité à l’origine du serveur', () => {
  const { addOns } = meetDeployment(origin)
  assert.deepEqual(addOns.meet.web.addOnOrigins, [origin])
  assert.equal(addOns.meet.web.sidePanelUrl, origin + '/meet/panel')
  assert.equal(addOns.common.logoUrl, origin + '/office/icon-64.png')
  assert.throws(() => meetDeployment('https://localhost:8443'))
  assert.throws(() => meetDeployment(origin + '/autre'))
})
