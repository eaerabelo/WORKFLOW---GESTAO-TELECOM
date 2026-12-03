import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'

const BUILD_ID = `${(process.env.GITHUB_SHA || 'build').slice(0, 7)}-${Date.now()}`

function workflowLiveVersionPlugin() {
  let outDir = 'dist'
  return {
    name: 'workflow-live-version',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      try {
        fs.mkdirSync(outDir, { recursive: true })
        fs.writeFileSync(
          path.join(outDir, 'version.json'),
          JSON.stringify({ buildId: BUILD_ID, builtAt: new Date().toISOString() })
        )
        const swPath = path.join(outDir, 'sw.js')
        if (fs.existsSync(swPath)) {
          fs.appendFileSync(swPath, `\n// workflow-build-id: ${BUILD_ID}\n`)
        }
      } catch (err) {
        console.warn('[workflow-live-version] Falha ao gerar version.json:', err)
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  define: {
    __APP_BUILD_ID__: JSON.stringify(BUILD_ID),
  },
  plugins: [react(), workflowLiveVersionPlugin()],
})
