import { describe, expect, it } from 'vitest'
import {
  COMPLETION_VARIANTS,
  createCompletionSelection,
  selectCompletionVariant,
} from './CompletionCelebration'

const SOLUTION = [...'534678912672195348198342567859761423426853791713924856961537284287419635345286179']
  .map(Number)

describe('completion celebration selection', () => {
  it('makes every celebration variant reachable', () => {
    const selected = [0, 0.25, 0.5, 0.75].map((value) =>
      selectCompletionVariant(null, () => value),
    )

    expect(selected).toEqual(COMPLETION_VARIANTS)
  })

  it('does not immediately repeat the previous celebration', () => {
    expect(selectCompletionVariant('confetti', () => 0)).toBe('ripple')
    expect(selectCompletionVariant('chain-reaction', () => 0.999)).toBe('box-cascade')
  })

  it('creates a valid chain with two digits fusing at the center', () => {
    const selection = createCompletionSelection(SOLUTION, null, () => 0.999)
    const chain = selection.chain!

    expect(selection.variant).toBe('chain-reaction')
    expect(chain.primary.cellIndices).toHaveLength(5)
    expect(chain.mutated.cellIndices[0]).toBe(chain.primary.cellIndices.at(-1))
    expect(chain.mutated.cellIndices.at(-1)).toBe(40)
    expect(chain.partner.cellIndices.at(-1)).toBe(40)
    expect(chain.fusion.cellIndices[0]).toBe(40)
    expect(chain.fusion.digit).not.toBe(chain.mutated.digit)
    expect(chain.fusion.digit).not.toBe(chain.partner.digit)
  })
})