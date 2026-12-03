import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const AZURE_API_ORIGIN = 'https://movie-storm-function-eedbach7daeqd2h4.centralus-01.azurewebsites.net'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: '/',
  server: {
    proxy: {
      '/api': {
        target: AZURE_API_ORIGIN,
        changeOrigin: true,
      },
    },
  },
  preview: {
    proxy: {
      '/api': {
        target: AZURE_API_ORIGIN,
        changeOrigin: true,
      },
    },
  },
})
