// Node's own module resolution needs file extensions on relative imports, and tsc copies the source's
// extensionless ones into the declarations. Without this, consumers on "nodenext" silently get `any`.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dist = join(import.meta.dirname, 'dist')
for (const file of readdirSync(dist, { recursive: true, encoding: 'utf8' })) {
  if (!file.endsWith('.d.ts')) continue
  const path = join(dist, file)
  writeFileSync(path, readFileSync(path, 'utf8').replace(
    /(\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.{1,2}\/[^'"]+?)(?:\.js)?\2/g,
    '$1$2$3.js$2',
  ))
}
