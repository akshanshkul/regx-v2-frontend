
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { createHash } from 'node:crypto'

// Apply the policy to static hosting too. Hash only inline scripts in the
// trusted build template, including Vite's development refresh bootstrap.
function contentPolicy(apiUrl) {
  return {
    name: 'regx-content-policy',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const hashes = Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))
          .filter(([, body]) => body.trim())
          .map(([, body]) => "'sha256-" + createHash('sha256').update(body.replace(/\r\n?/g, '\n')).digest('base64') + "'")
        const api = apiUrl?.startsWith('http') ? new URL(apiUrl).origin : ''
        const policy = [
          "default-src 'self'", "base-uri 'self'", "object-src 'none'", "form-action 'self'",
          "script-src 'self' https://www.googletagmanager.com https://apis.google.com https://challenges.cloudflare.com https://checkout.razorpay.com " + hashes.join(' '),
          "script-src-attr 'none'",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' data: https://fonts.gstatic.com",
          "img-src 'self' https: data: blob: " + api,
          "media-src 'self' https: blob:",
          "worker-src 'self' blob:",
          "frame-src 'self' blob: https://regx-bcebd.firebaseapp.com https://*.razorpay.com https://challenges.cloudflare.com https://www.youtube-nocookie.com https://www.google.com https://www.openstreetmap.org",
          "connect-src 'self' blob: data: https: " + api + (ctx.server ? ' ws://localhost:* ws://127.0.0.1:*' : ''),
        ].join('; ')
        return html.replace('<head>', '<head>\n  <meta http-equiv="Content-Security-Policy" content="' + policy + '">')
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())

  return {
    plugins: [react(), contentPolicy(env.VITE_API_URL)],
    optimizeDeps: {
      // Prebundle lazy export modules before the first fixture page loads.
      include: ['exceljs', 'jspdf', 'jspdf-autotable'],
    },

    base: env.VITE_BASE_PATH || '/',
  }
})
