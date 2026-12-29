import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { defineConfig, type Plugin } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

const scalarStandalonePath = fileURLToPath(
  new URL(
    "./node_modules/@scalar/api-reference/dist/browser/standalone.js",
    import.meta.url,
  ),
)
const scalarStandaloneSource = readFileSync(scalarStandalonePath)
const scalarAssetName = `assets/scalar-${createHash("sha256")
  .update(scalarStandaloneSource)
  .digest("hex")
  .slice(0, 10)}.js`

function scalarStandalone(): Plugin {
  return {
    name: "scalar-standalone-local",
    resolveId(id) {
      if (id === "virtual:scalar-url") return "\0virtual:scalar-url"
      return null
    },
    load(id) {
      if (id === "\0virtual:scalar-url") {
        return `export const scalarStandaloneUrl = ${JSON.stringify(`/${scalarAssetName}`)}`
      }
      return null
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split("?")[0]
        if (path !== `/${scalarAssetName}`) {
          next()
          return
        }
        res.setHeader("Content-Type", "text/javascript; charset=utf-8")
        res.end(scalarStandaloneSource)
      })
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: scalarAssetName,
        source: scalarStandaloneSource,
      })
    },
  }
}

export default defineConfig({
  plugins: [scalarStandalone(), react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:9031",
        changeOrigin: true,
      },
    },
  },
})
