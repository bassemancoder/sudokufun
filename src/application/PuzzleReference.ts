import { GeneratedPuzzleCode } from './GeneratedPuzzleCode'
import { PuzzleCode } from './PuzzleCode'

export type PuzzleReference =
  | { readonly kind: 'official'; readonly code: PuzzleCode }
  | { readonly kind: 'generated'; readonly code: GeneratedPuzzleCode }

export function parsePuzzleReference(value: string): PuzzleReference {
  if (/^G\d-/i.test(value.trim())) {
    return { kind: 'generated', code: GeneratedPuzzleCode.parse(value) }
  }
  return { kind: 'official', code: PuzzleCode.parse(value) }
}