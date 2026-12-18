import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base: './' لأن الموقع يستخدم HashRouter، فيعمل من أي مسار (مثل GitHub Pages)
export default defineConfig({
  base: './',
  plugins: [react()],
})
