import type { TechniqueId } from '@sudokufun/core/logic'
import {
  CATALOG_FAMILY_REPEAT_WINDOW,
  CATALOG_TECHNIQUE_REPEAT_WINDOW,
  getCatalogTechniqueFamilies,
  getEligibleCatalogTechniques,
  type BalancedCatalogDifficulty,
  type CatalogTechniqueFamily,
  type CatalogTechniqueFamilyId,
} from './catalog-technique-families.js'

export interface FairCatalogCandidate {
  readonly sourceKey: string
  readonly lineageKey?: string
  readonly techniqueHistogram: Readonly<Partial<Record<TechniqueId, number>>>
}

export interface FairCatalogSelection<Candidate extends FairCatalogCandidate> {
  readonly candidate: Candidate
  readonly featuredFamilyId: CatalogTechniqueFamilyId
  readonly featuredTechniqueId: TechniqueId
}

interface CandidateInfo<Candidate extends FairCatalogCandidate> {
  readonly candidate: Candidate
  readonly eligibleTechniques: readonly TechniqueId[]
  readonly eligibleFamilies: readonly CatalogTechniqueFamily[]
  selected: boolean
}

interface SelectionState {
  readonly familyCounts: Map<CatalogTechniqueFamilyId, number>
  readonly techniqueCounts: Map<TechniqueId, number>
  readonly lineageCounts: Map<string, number>
  readonly availableCounts: Map<CatalogTechniqueFamilyId, number>
  readonly recentFamilies: CatalogTechniqueFamilyId[]
  readonly recentTechniques: TechniqueId[]
  previousHistogram: Readonly<Partial<Record<TechniqueId, number>>> | null
}

export function selectFairCatalogCandidates<Candidate extends FairCatalogCandidate>(
  difficulty: BalancedCatalogDifficulty,
  candidates: readonly Candidate[],
  targetCount: number,
): readonly FairCatalogSelection<Candidate>[] {
  validateTargetCount(targetCount)
  const candidateInfos = createCandidateInfos(difficulty, candidates)
  if (candidateInfos.length < targetCount) {
    throw new Error(
      `Cannot select ${targetCount} ${difficulty} puzzles from ` +
      `${candidateInfos.length} candidates with eligible techniques.`,
    )
  }

  const families = getCatalogTechniqueFamilies(difficulty)
  const buckets = createFamilyBuckets(families, candidateInfos)
  const state: SelectionState = {
    familyCounts: new Map(),
    techniqueCounts: new Map(),
    lineageCounts: new Map(),
    availableCounts: new Map(
      families.map((family) => [family.id, buckets.get(family.id)?.length ?? 0]),
    ),
    recentFamilies: [],
    recentTechniques: [],
    previousHistogram: null,
  }
  const familyWindow = CATALOG_FAMILY_REPEAT_WINDOW[difficulty]
  const techniqueWindow = CATALOG_TECHNIQUE_REPEAT_WINDOW[difficulty]

  const selections: FairCatalogSelection<Candidate>[] = []
  while (selections.length < targetCount) {
    const family = chooseFamily(difficulty, families, state)
    const candidateInfo = chooseCandidate(family, buckets.get(family.id) ?? [], state)
    const techniqueId = chooseTechnique(family, candidateInfo, state)
    candidateInfo.selected = true
    increment(state.familyCounts, family.id)
    increment(state.techniqueCounts, techniqueId)
    increment(state.lineageCounts, getLineageKey(candidateInfo.candidate))
    for (const eligible of candidateInfo.eligibleFamilies) {
      state.availableCounts.set(eligible.id, (state.availableCounts.get(eligible.id) ?? 1) - 1)
    }
    pushWindow(state.recentFamilies, family.id, familyWindow)
    pushWindow(state.recentTechniques, techniqueId, techniqueWindow)
    state.previousHistogram = candidateInfo.candidate.techniqueHistogram
    selections.push({
      candidate: candidateInfo.candidate,
      featuredFamilyId: family.id,
      featuredTechniqueId: techniqueId,
    })
  }
  return selections
}

function validateTargetCount(targetCount: number): void {
  if (!Number.isInteger(targetCount) || targetCount < 0) {
    throw new Error('Catalog selection target must be a non-negative integer.')
  }
}

function createCandidateInfos<Candidate extends FairCatalogCandidate>(
  difficulty: BalancedCatalogDifficulty,
  candidates: readonly Candidate[],
): CandidateInfo<Candidate>[] {
  const sourceKeys = new Set<string>()
  return [...candidates]
    .sort((first, second) => first.sourceKey.localeCompare(second.sourceKey))
    .map((candidate) => {
      if (sourceKeys.has(candidate.sourceKey)) {
        throw new Error(`Duplicate catalog candidate source key: ${candidate.sourceKey}.`)
      }
      sourceKeys.add(candidate.sourceKey)
      const eligibleTechniques = getEligibleCatalogTechniques(
        difficulty,
        candidate.techniqueHistogram,
      )
      const eligibleFamilies = getCatalogTechniqueFamilies(difficulty).filter((family) =>
        family.techniques.some((techniqueId) => eligibleTechniques.includes(techniqueId)),
      )
      return { candidate, eligibleTechniques, eligibleFamilies, selected: false }
    })
    .filter((item) => item.eligibleTechniques.length > 0)
}

function createFamilyBuckets<Candidate extends FairCatalogCandidate>(
  families: readonly CatalogTechniqueFamily[],
  candidateInfos: readonly CandidateInfo<Candidate>[],
): Map<CatalogTechniqueFamilyId, CandidateInfo<Candidate>[]> {
  const buckets = new Map<CatalogTechniqueFamilyId, CandidateInfo<Candidate>[]>(
    families.map((family) => [family.id, []]),
  )
  for (const candidateInfo of candidateInfos) {
    for (const family of candidateInfo.eligibleFamilies) {
      buckets.get(family.id)?.push(candidateInfo)
    }
  }
  return buckets
}

function chooseFamily(
  difficulty: BalancedCatalogDifficulty,
  families: readonly CatalogTechniqueFamily[],
  state: SelectionState,
): CatalogTechniqueFamily {
  for (let window = state.recentFamilies.length; window >= 0; window -= 1) {
    let best: CatalogTechniqueFamily | null = null
    for (const family of families) {
      const available = state.availableCounts.get(family.id) ?? 0
      if (available === 0) continue
      if (isWithinWindow(state.recentFamilies, family.id, window)) continue
      if (best === null || compareFamilies(family, best, state) < 0) best = family
    }
    if (best !== null) return best
  }
  throw new Error(`No eligible ${difficulty} catalog candidates remain.`)
}

function compareFamilies(
  first: CatalogTechniqueFamily,
  second: CatalogTechniqueFamily,
  state: SelectionState,
): number {
  return (
    (state.familyCounts.get(first.id) ?? 0) - (state.familyCounts.get(second.id) ?? 0) ||
    (state.availableCounts.get(first.id) ?? 0) - (state.availableCounts.get(second.id) ?? 0)
  )
}

function chooseCandidate<Candidate extends FairCatalogCandidate>(
  family: CatalogTechniqueFamily,
  bucket: CandidateInfo<Candidate>[],
  state: SelectionState,
): CandidateInfo<Candidate> {
  compact(bucket)
  let best: CandidateInfo<Candidate> | null = null
  for (const candidateInfo of bucket) {
    if (candidateInfo.selected) continue
    if (best === null || compareCandidates(family, candidateInfo, best, state) < 0) {
      best = candidateInfo
    }
  }
  if (best === null) throw new Error(`No candidate remains for family ${family.id}.`)
  return best
}

function compareCandidates<Candidate extends FairCatalogCandidate>(
  family: CatalogTechniqueFamily,
  first: CandidateInfo<Candidate>,
  second: CandidateInfo<Candidate>,
  state: SelectionState,
): number {
  return (
    hasWindowFreeTechnique(family, second, state) -
      hasWindowFreeTechnique(family, first, state) ||
    (state.lineageCounts.get(getLineageKey(first.candidate)) ?? 0) -
      (state.lineageCounts.get(getLineageKey(second.candidate)) ?? 0) ||
    first.eligibleFamilies.length - second.eligibleFamilies.length ||
    minimumTechniqueCount(family, first, state.techniqueCounts) -
      minimumTechniqueCount(family, second, state.techniqueCounts) ||
    countHistogramOverlap(first, state) - countHistogramOverlap(second, state) ||
    first.candidate.sourceKey.localeCompare(second.candidate.sourceKey)
  )
}

/** Capped so a candidate offering more unseen techniques never outranks lineage fairness. */
function hasWindowFreeTechnique<Candidate extends FairCatalogCandidate>(
  family: CatalogTechniqueFamily,
  candidateInfo: CandidateInfo<Candidate>,
  state: SelectionState,
): number {
  return family.techniques.some((techniqueId) =>
    candidateInfo.eligibleTechniques.includes(techniqueId) &&
    !state.recentTechniques.includes(techniqueId)) ? 1 : 0
}

function countHistogramOverlap<Candidate extends FairCatalogCandidate>(
  candidateInfo: CandidateInfo<Candidate>,
  state: SelectionState,
): number {
  const previous = state.previousHistogram
  if (previous === null) return 0
  return candidateInfo.eligibleTechniques
    .filter((techniqueId) => (previous[techniqueId] ?? 0) > 0).length
}

function getLineageKey(candidate: FairCatalogCandidate): string {
  return candidate.lineageKey ?? candidate.sourceKey
}

function chooseTechnique<Candidate extends FairCatalogCandidate>(
  family: CatalogTechniqueFamily,
  candidate: CandidateInfo<Candidate>,
  state: SelectionState,
): TechniqueId {
  const available = family.techniques
    .filter((item) => candidate.eligibleTechniques.includes(item))
  const preferred = available.filter((item) => !state.recentTechniques.includes(item))
  const techniqueId = (preferred.length > 0 ? preferred : available)
    .sort((first, second) =>
      (state.techniqueCounts.get(first) ?? 0) - (state.techniqueCounts.get(second) ?? 0),
    )[0]
  if (techniqueId === undefined) {
    throw new Error(`Candidate ${candidate.candidate.sourceKey} has no technique in ${family.id}.`)
  }
  return techniqueId
}

function minimumTechniqueCount<Candidate extends FairCatalogCandidate>(
  family: CatalogTechniqueFamily,
  candidate: CandidateInfo<Candidate>,
  techniqueCounts: ReadonlyMap<TechniqueId, number>,
): number {
  return Math.min(...family.techniques
    .filter((item) => candidate.eligibleTechniques.includes(item))
    .map((item) => techniqueCounts.get(item) ?? 0))
}

function isWithinWindow<Value>(
  recent: readonly Value[],
  value: Value,
  window: number,
): boolean {
  for (let index = recent.length - window; index < recent.length; index += 1) {
    if (index >= 0 && recent[index] === value) return true
  }
  return false
}

function pushWindow<Value>(recent: Value[], value: Value, window: number): void {
  recent.push(value)
  if (recent.length > window) recent.shift()
}

function compact<Candidate extends FairCatalogCandidate>(
  bucket: CandidateInfo<Candidate>[],
): void {
  let selectedCount = 0
  for (const candidateInfo of bucket) if (candidateInfo.selected) selectedCount += 1
  if (selectedCount * 2 <= bucket.length) return
  let writeIndex = 0
  for (const candidateInfo of bucket) {
    if (!candidateInfo.selected) bucket[writeIndex++] = candidateInfo
  }
  bucket.length = writeIndex
}

function increment<Key>(counts: Map<Key, number>, key: Key): void {
  counts.set(key, (counts.get(key) ?? 0) + 1)
}
