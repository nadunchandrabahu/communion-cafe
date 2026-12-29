import { defineConfig } from 'vite'
import { cloudflare } from '@cloudflare/vite-plugin'

// "static" builds the pitch copy: a single classic script with relative paths, so
// dist/index.html opens by double-clicking. The normal build is the real site with its server.
const classicScript = () => ({
  name: 'classic-script',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html) =>
      html
        .replace(/<script type="module" crossorigin/g, '<script defer')
        .replace(/<link rel="stylesheet" crossorigin/g, '<link rel="stylesheet"'),
  },
})

// The double-click copy needs the photo for the coffee effect packed into the script. Hosted sites load it as a separate file.
const separateTextures = () => ({
  name: 'separate-textures',
  enforce: 'pre',
  transform: (code, id) => (/src[\\/]coffee\.js$/.test(id) ? { code: code.replaceAll('.webp?inline', '.webp'), map: null } : null),
})

export default defineConfig(({ mode }) =>
  mode === 'netlify'
    ? { base: './', plugins: [separateTextures()], build: { outDir: 'dist-netlify', chunkSizeWarningLimit: 1500 } }
    : mode === 'static'
    ? {
        base: './',
        plugins: [classicScript()],
        build: {
          modulePreload: false,
          cssCodeSplit: false, // keep one real .css file instead of folding it into the script
          chunkSizeWarningLimit: 2500,
          rolldownOptions: { output: { format: 'iife' } },
        },
      }
    : { plugins: [separateTextures(), cloudflare(mode === 'test' ? { persistState: false } : {})], build: { chunkSizeWarningLimit: 2500 } })
