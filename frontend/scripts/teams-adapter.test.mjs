import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

function compile(file) {
  return ts.transpileModule(readFileSync(new URL(file, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText
}

function moduleUrl(source) {
  return 'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
}

const paths = moduleUrl(compile('../src/integrations/teams/teamsRoutes.ts'))
const { publicJoinUrl, teamsStageUrl, isTeamsStageRoute } = await import(paths)
const adapterSource = compile('../src/integrations/teams/teamsAdapter.ts').replace("'./teamsRoutes'", JSON.stringify(paths))
const { createTeamsAdapter, teamsContext } = await import(moduleUrl(adapterSource))

function fakeTeams({ host = 'Teams', frame = 'sidePanel', allowShare = true, accepted = true } = {}) {
  const calls = { initialize: 0, shares: [] }
  const sdk = {
    app: {
      async initialize() { calls.initialize++ },
      async getContext() { return { app: { host: { name: host } }, page: { frameContext: frame } } },
      async notifySuccess() {},
    },
    meeting: {
      isSupported() { return true },
      getAppContentStageSharingCapabilities(cb) { cb(null, { doesAppHaveSharePermission: allowShare }) },
      shareAppContentToStage(cb, url) { calls.shares.push(url); cb(null, accepted) },
    },
    pages: { config: {
      isSupported() { return true },
      registerOnSaveHandler(handler) { calls.saveHandler = handler },
      async setConfig(value) { calls.config = value },
      setValidityState(value) { calls.valid = value },
    } },
  }
  return { adapter: createTeamsAdapter(async () => sdk, () => 'https://quizflow.example.org'), calls }
}

test('une réunion Teams est détectée par le SDK, avec une initialisation partagée', async () => {
  const { adapter, calls } = fakeTeams()
  assert.equal(calls.initialize, 0)
  const values = await Promise.all([adapter.initialize(), adapter.initialize()])
  assert.deepEqual(values, [{ surface: 'host', meeting: true }, { surface: 'host', meeting: true }])
  assert.equal(calls.initialize, 1)
  assert.equal(teamsContext({ name: 'Outlook' }, 'sidePanel').surface, 'unsupported')
})

test('la scène reste côté participant et ne peut ni connecter un animateur ni partager', async () => {
  const { adapter, calls } = fakeTeams({ frame: 'meetingStage' })
  assert.equal((await adapter.initialize()).surface, 'participant')
  await assert.rejects(adapter.authenticate(() => assert.fail('connexion animateur')), /panneau/)
  await assert.rejects(adapter.shareSession({ code: 'ABCD12' }), /n’autorise/)
  assert.deepEqual(calls.shares, [])
})

test('un droit de partage refusé bloque l’appel, y compris depuis le panneau', async () => {
  const { adapter, calls } = fakeTeams({ allowShare: false })
  assert.deepEqual(await adapter.getCapabilities(), { shareToStage: false })
  await assert.rejects(adapter.shareSession({ code: 'ABCD12' }))
  assert.deepEqual(calls.shares, [])
})

test('le partage autorisé envoie une route participant et traite un refus du SDK', async () => {
  const { adapter, calls } = fakeTeams()
  await adapter.shareSession({ code: 'ABCD12' })
  assert.deepEqual(calls.shares, ['https://quizflow.example.org/teams/stage/join/ABCD12'])
  const failed = fakeTeams({ accepted: false })
  await assert.rejects(failed.adapter.shareSession({ code: 'ABCD12' }), /refusé/)
})

test('la configuration annonce une seule URL de panneau à Teams', async () => {
  const { adapter, calls } = fakeTeams({ frame: 'settings' })
  let saved = 0
  await adapter.configureMeeting(() => saved++)
  let notified = false
  calls.saveHandler({ notifySuccess: () => { notified = true }, notifyFailure: assert.fail })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls.valid, true)
  assert.equal(calls.config.contentUrl, 'https://quizflow.example.org/teams')
  assert.equal(notified, true)
  assert.equal(saved, 1)
})

test('les URL conservent la scène et le QR externe ne contient que le code', () => {
  assert.equal(isTeamsStageRoute('/teams/stage/play/ABCD12'), true)
  assert.equal(isTeamsStageRoute('/teams/stage-invalid'), false)
  assert.throws(() => teamsStageUrl('https://quizflow.example.org', '../host'))
  assert.equal(publicJoinUrl('javascript:alert(1)', 'https://quizflow.example.org', 'ABCD12'), 'https://quizflow.example.org/join/ABCD12')
  assert.equal(publicJoinUrl('https://quiz.example.org/exemple', 'https://quizflow.example.org', 'ABCD12'), 'https://quiz.example.org/join/ABCD12')
})
