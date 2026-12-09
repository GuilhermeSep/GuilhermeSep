import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    {
      name: 'demo-meta',
      transformIndexHtml: (html) =>
        mode === 'demo'
          ? html
              .replace('<title>Felipex</title>', '<title>Felipex — prévia</title>\n    <meta name="claude:search" content="Prévia interativa de um app de agendamento para barbearia, em português. Dá para escolher serviço, dia e horário como cliente e confirmar pedidos, mudar preços e fechar mais cedo como barbeiro. Visual escuro com vermelho e vidro." />')
              .replace(/\s*<link rel="manifest"[^>]*>/, '')
          : html,
    },
  ],
  resolve: {
    alias: {
      '@backend-demo': fileURLToPath(new URL(mode === 'demo' ? './src/demo/client.ts' : './src/demo/stub.ts', import.meta.url)),
    },
  },
  build: { target: 'es2022', sourcemap: false },
}))
