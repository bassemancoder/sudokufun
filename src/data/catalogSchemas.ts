import { z } from 'zod'
import { CATALOG, DIFFICULTIES } from '../constants'
import { TECHNIQUE_IDS } from '@sudokufun/core/logic'

const difficultySchema = z.enum(DIFFICULTIES)
const techniqueIdSchema = z.enum(Object.values(TECHNIQUE_IDS))
const techniqueHistogramSchema = z.partialRecord(
  techniqueIdSchema,
  z.number().int().nonnegative(),
)
const puzzleCodeSchema = z.string().regex(/^[NEMHXRI]-\d{5}$/)
const countHistogramSchema = z.record(
  z.string().regex(/^\d+$/),
  z.number().int().nonnegative(),
)

export const catalogManifestSchema = z.object({
  catalogId: z.enum([CATALOG.id, ...CATALOG.retiredIds]),
  pageSize: z.literal(CATALOG.puzzlesPerShard),
  techniqueVersion: z.number().int().positive(),
  counts: z.record(difficultySchema, z.number().int().nonnegative()),
  hardestTechniqueHistograms: z.record(difficultySchema, techniqueHistogramSchema),
  stepTechniqueHistograms: z.record(difficultySchema, techniqueHistogramSchema),
  featuredTechniqueHistograms: z.record(difficultySchema, techniqueHistogramSchema).optional(),
  featuredFamilyHistograms: z.record(
    difficultySchema,
    z.record(z.string(), z.number().int().nonnegative()),
  ).optional(),
  difficultyProfileSummaries: z.record(difficultySchema, z.object({
    minimumTierSteps: z.number().int().nonnegative(),
    minimumDistinctTierTechniques: z.number().int().nonnegative(),
    tierStepHistogram: countHistogramSchema,
    distinctTierTechniqueHistogram: countHistogramSchema,
  })).optional(),
}).transform((manifest) => ({ ...manifest, catalogId: CATALOG.id }))

export const catalogPuzzleSchema = z.object({
  givens: z.string().regex(/^\d{81}$/),
  solution: z.string().regex(/^\d{81}$/),
  effortScore: z.number().int().nonnegative(),
  hardestTechniqueId: techniqueIdSchema,
  maximumChainDepth: z.number().int().nonnegative(),
  techniqueHistogram: techniqueHistogramSchema,
  featuredTechniqueId: techniqueIdSchema.optional(),
  seed: z.string().regex(/^\d+$/),
})

export const catalogShardSchema = z.object({
  difficulty: difficultySchema,
  page: z.number().int().positive(),
  puzzles: z.array(catalogPuzzleSchema).max(CATALOG.puzzlesPerShard),
})

export const practiceIndexSchema = z.object({
  catalogId: z.literal(CATALOG.id),
  techniqueVersion: z.number().int().positive(),
  puzzlesByTechnique: z.partialRecord(
    techniqueIdSchema,
    z.array(puzzleCodeSchema),
  ),
})

export type CatalogManifest = z.infer<typeof catalogManifestSchema>
export type CatalogPuzzle = z.infer<typeof catalogPuzzleSchema>
export type CatalogShard = z.infer<typeof catalogShardSchema>
export type PracticeIndex = z.infer<typeof practiceIndexSchema>