import { z } from 'zod'
import { DIFFICULTIES, GENERATED } from '../constants'
import { TECHNIQUE_IDS } from '@sudokufun/core/logic'

const techniqueIdSchema = z.enum(Object.values(TECHNIQUE_IDS))

export const generatedPuzzleRecordSchema = z.object({
  code: z.string().min(1),
  seed: z.string().regex(/^\d+$/),
  difficulty: z.enum(DIFFICULTIES),
  givens: z.string().regex(/^\d{81}$/),
  solution: z.string().regex(/^\d{81}$/),
  effortScore: z.number().int().nonnegative(),
  hardestTechniqueId: techniqueIdSchema,
  maximumChainDepth: z.number().int().nonnegative(),
  techniqueHistogram: z.partialRecord(
    techniqueIdSchema,
    z.number().int().nonnegative(),
  ),
  techniqueVersion: z.number().int().positive(),
  generatorVersion: z.literal(GENERATED.generatorVersion),
  createdAt: z.number().int().nonnegative(),
})

export type GeneratedPuzzleRecord = z.infer<typeof generatedPuzzleRecordSchema>