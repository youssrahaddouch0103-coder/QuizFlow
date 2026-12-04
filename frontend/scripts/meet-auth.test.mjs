import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

function compile(path) {
  return ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText
}

function moduleUrl(source) {
  return 'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
}

const clientSource = compile('../src/api/client.ts')
  .replace("'../lib/officeRoutes'", JSON.stringify(moduleUrl(compile('../src/lib/officeRoutes.ts'))))
  .replace("'../integrations/teams/teamsRoutes'", JSON.stringify(moduleUrl(compile('../src/integrations/teams/teamsRoutes.ts'))))
  .replace("'../integrations/meet/meetRoutes'", JSON.stringify(moduleUrl(compile('../src/integrations/meet/meetRoutes.ts'))))

async function loadClient(pathname) {
  globalThis.window = { location: { pathname } }
  const persisted = new Map([['quizflow.token', 'session-web-existante']])
  globalThis.localStorage = {
    getItem: key => persisted.get(key) ?? null,
    setItem: (key, value) => persisted.set(key, value),
    removeItem: key => persisted.delete(key),
  }
  const { tokenStore } = await import(moduleUrl(clientSource + '\n// ' + pathname))
  return { tokenStore, persisted }
}

test('Meet garde le jeton en mémoire et ne touche pas à la connexion du site', async () => {
  const { tokenStore, persisted } = await loadClient('/meet/panel')
  assert.equal(tokenStore.get(), null)
  tokenStore.set('session-meet')
  assert.equal(tokenStore.get(), 'session-meet')
  assert.equal(persisted.get('quizflow.token'), 'session-web-existante')
  window.location.pathname = '/panel'
  assert.equal(tokenStore.get(), 'session-meet')
  tokenStore.set(null)
  assert.equal(tokenStore.get(), null)
  assert.equal(persisted.get('quizflow.token'), 'session-web-existante')
})

test('une scène Meet ne réutilise pas la connexion du site', async () => {
  const { tokenStore } = await loadClient('/meet/stage/join/MET123')
  assert.equal(tokenStore.get(), null)
})

test('la session du site reste persistante dans son parcours habituel', async () => {
  const { tokenStore, persisted } = await loadClient('/dashboard')
  assert.equal(tokenStore.get(), 'session-web-existante')
  tokenStore.set('session-web-actualisée')
  assert.equal(persisted.get('quizflow.token'), 'session-web-actualisée')
})
