import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    // Serve index.html for all unmatched routes so React Router handles them
    historyApiFallback: true
  },
  preview: {
    historyApiFallback: true
  }
})
