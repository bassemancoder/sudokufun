import { execSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const packageDirectory = join(root, 'packages', 'sudoku-core')
const outputDirectory = join(root, '.artifacts', 'core')
const { version } = JSON.parse(
  readFileSync(join(packageDirectory, 'package.json'), 'utf8'),
) as { version: string }
const tarball = join(outputDirectory, `sudokufun-core-${version}.tgz`)

function run(command: string, cwd: string): void {
  execSync(command, { cwd, stdio: 'inherit' })
}

rmSync(outputDirectory, { recursive: true, force: true })
mkdirSync(outputDirectory, { recursive: true })
run(`npm pack --workspace @sudokufun/core --pack-destination "${outputDirectory}"`, root)

// Uses the tarball as an outside project would, so a file missing from the package fails here.
const consumer = mkdtempSync(join(tmpdir(), 'sudokufun-core-'))
try {
  writeFileSync(join(consumer, 'package.json'), '{ "private": true, "type": "module" }')
  for (const file of ['smoke.mjs', 'smoke-types.ts']) {
    copyFileSync(join(packageDirectory, file), join(consumer, file))
  }
  run(`npm install --no-audit --no-fund "${tarball}"`, consumer)
  run('node smoke.mjs', consumer)
  const compiler = join(root, 'node_modules', 'typescript', 'bin', 'tsc')
  for (const [module, resolution] of [['nodenext', 'nodenext'], ['esnext', 'bundler']]) {
    writeFileSync(join(consumer, 'tsconfig.json'), JSON.stringify({
      compilerOptions: {
        lib: ['es2023'], module, moduleResolution: resolution, noEmit: true, strict: true, target: 'es2023', types: [],
      },
      files: ['smoke-types.ts'],
    }))
    run(`node "${compiler}" -p .`, consumer)
  }
} finally {
  rmSync(consumer, { recursive: true, force: true })
}
console.log(`Packed and verified ${tarball}`)
