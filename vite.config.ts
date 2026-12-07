import { defineConfig, loadEnv } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'


function figmaAssetResolver() {
  return {
    name: 'figma-asset-resolver',
    resolveId(id) {
      if (id.startsWith('figma:asset/')) {
        const filename = id.replace('figma:asset/', '')
        return path.resolve(__dirname, 'src/assets', filename)
      }
    },
  }
}

// Keeps the Cloudflare Web Analytics tag in index.html only for the published
// build and only when a token is set. Locally (pnpm local / pnpm dev) and with an
// empty token the tag is removed entirely, so nothing is loaded or counted.
function cloudflareAnalytics(token: string) {
  return {
    name: 'cloudflare-analytics',
    transformIndexHtml: {
      order: 'pre' as const,
      handler(html: string) {
        if (!token) {
          return html
            .split(/\r?\n/)
            .filter(line => !line.includes('cloudflareinsights'))
            .join('\n');
        }
        return html.replace('%VITE_CF_ANALYTICS_TOKEN%', token);
      },
    },
  }
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const token = command === 'build' ? (env.VITE_CF_ANALYTICS_TOKEN ?? '').trim() : ''
  return {
  plugins: [
    cloudflareAnalytics(token),
    figmaAssetResolver(),
    // The React and Tailwind plugins are both required for Make, even if
    // Tailwind is not being actively used – do not remove them
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src/app'),
    },
  },
}
})
