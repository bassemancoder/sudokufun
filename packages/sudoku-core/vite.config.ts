import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    lib: {
      entry: {
        index: resolve(import.meta.dirname, 'src/index.ts'),
        model: resolve(import.meta.dirname, 'src/model.ts'),
        solver: resolve(import.meta.dirname, 'src/solver.ts'),
        logic: resolve(import.meta.dirname, 'src/logic.ts'),
        strategies: resolve(import.meta.dirname, 'src/strategies.ts'),
        generator: resolve(import.meta.dirname, 'src/generator.ts'),
        hints: resolve(import.meta.dirname, 'src/hints.ts'),
      },
      formats: ['es'],
    },
    rollupOptions: {
      output: {
        entryFileNames: '[name].js',
      },
    },
  },
})