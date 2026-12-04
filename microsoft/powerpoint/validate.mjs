import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const cwd = fileURLToPath(new URL('../..', import.meta.url))
const manifests = ['powerpoint-manifest.xml', 'powerpoint-pane-manifest.xml']

for (const manifest of manifests) {
  const result = spawnSync('npx', ['--yes', 'office-addin-manifest', 'validate', 'microsoft/out/' + manifest], {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
