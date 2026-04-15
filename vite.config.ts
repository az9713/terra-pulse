import { defineConfig } from 'vite';

export default defineConfig({
  resolve: {
    alias: {
      '@': '/src',
    },
    // Dedupe three — forces single instance even when globe.gl nests its own copy
    dedupe: ['three'],
  },
  server: {
    proxy: {
      '/proxy/firms': {
        target: 'https://firms.modaps.eosdis.nasa.gov',
        changeOrigin: true,
        rewrite: (path) => path.replace('/proxy/firms', ''),
      },
      '/proxy/lightning': {
        target: 'https://www.lightningmaps.org',
        changeOrigin: true,
        rewrite: (path) => path.replace('/proxy/lightning', ''),
      },
      '/proxy/volcano': {
        target: 'https://volcano.si.edu',
        changeOrigin: true,
        rewrite: (path) => path.replace('/proxy/volcano', ''),
      },
      '/proxy/nhc': {
        target: 'https://www.nhc.noaa.gov',
        changeOrigin: true,
        rewrite: (path) => path.replace('/proxy/nhc', ''),
      },
      '/proxy/jpl': {
        target: 'https://ssd-api.jpl.nasa.gov',
        changeOrigin: true,
        rewrite: (path) => path.replace('/proxy/jpl', ''),
      },
    },
  },
  build: {
    target: 'esnext',
  },
  optimizeDeps: {
    esbuildOptions: {
      target: 'esnext',
    },
  },
});
