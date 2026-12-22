import { readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import {
  DIFFICULTIES,
  DIFFICULTY_PREFIX,
  type Difficulty,
} from '../src/constants.js'
import {
  catalogManifestSchema,
  catalogShardSchema,
} from '../src/data/catalogSchemas.js'
import type { TechniqueId } from '@sudokufun/core/logic'

const argumentsList = process.argv.slice(2)
const inputIndex = argumentsList.indexOf('--input')
const root = resolve(inputIndex < 0 ? join('public', 'catalog') : argumentsList[inputIndex + 1] ?? '')
const manifest = catalogManifestSchema.parse(
  JSON.parse(await readFile(join(root, 'manifest.json'), 'utf8')),
)
const puzzlesByTechnique: Partial<Record<TechniqueId, string[]>> = {}

for (const difficulty of DIFFICULTIES) {
  await addDifficulty(difficulty)
}

await writeFile(join(root, 'practice-index.json'), `${JSON.stringify({
  catalogId: manifest.catalogId,
  techniqueVersion: manifest.techniqueVersion,
  puzzlesByTechnique,
}, null, 2)}\n`, 'utf8')

const total = Object.values(puzzlesByTechnique).reduce(
  (sum, codes) => sum + codes.length,
  0,
)
console.log(`Indexed ${total} featured puzzles in ${join(root, 'practice-index.json')}.`)

async function addDifficulty(difficulty: Difficulty): Promise<void> {
  let puzzleIndex = 0
  const pageCount = Math.ceil(manifest.counts[difficulty] / manifest.pageSize)
  for (let page = 1; page <= pageCount; page += 1) {
    const shard = catalogShardSchema.parse(
      JSON.parse(await readFile(join(root, difficulty, `page-${page}.json`), 'utf8')),
    )
    for (const puzzle of shard.puzzles) {
      puzzleIndex += 1
      if (puzzle.featuredTechniqueId === undefined) continue
      const codes = puzzlesByTechnique[puzzle.featuredTechniqueId] ?? []
      codes.push(
        `${DIFFICULTY_PREFIX[difficulty]}-${String(puzzleIndex).padStart(5, '0')}`,
      )
      puzzlesByTechnique[puzzle.featuredTechniqueId] = codes
    }
  }
}
