import type { CSSProperties } from 'react'
import { SUDOKU } from '../../constants'
import type { ChainPath, CompletionSelection, CompletionVariant } from './CompletionCelebration'
import styles from './GamePage.module.css'

interface CompletionCelebrationViewProps {
  readonly selection: CompletionSelection
}

type CelebrationStyle = CSSProperties & Record<`--${string}`, string | number>

const CONFETTI_COUNT = 18
const CONFETTI_POSITION_STEP = 37
const CONFETTI_DELAY_STEP_MS = 173
const CONFETTI_DELAY_RANGE_MS = 2400
const CONFETTI_BASE_DURATION_MS = 2200
const CONFETTI_DURATION_STEP_MS = 140
const CONFETTI_DURATION_VARIANTS = 5
const PERCENT_RANGE = 100
const RIPPLE_DELAY_STEP_MS = 420
const BOX_CASCADE_DELAY_STEP_MS = 520
const BOX_CASCADE_FINE_DELAY_MS = 70
const PRIMARY_REPLACEMENT_START_MS = 1080
const MUTATED_REPLACEMENT_START_MS = 4050
const PARTNER_REPLACEMENT_START_MS = 4230
const FUSION_REPLACEMENT_START_MS = 6120
const PRIMARY_REPLACEMENT_STEP_MS = 540
const PARTNER_REPLACEMENT_STEP_MS = 450
const FUSION_REPLACEMENT_STEP_MS = 630
const PRIMARY_REPLACEMENT_DELAYS_MS = replacementDelays(4, PRIMARY_REPLACEMENT_START_MS, PRIMARY_REPLACEMENT_STEP_MS)
const MUTATED_REPLACEMENT_DELAYS_MS = replacementDelays(3, MUTATED_REPLACEMENT_START_MS, PRIMARY_REPLACEMENT_STEP_MS)
const PARTNER_REPLACEMENT_DELAYS_MS = replacementDelays(3, PARTNER_REPLACEMENT_START_MS, PARTNER_REPLACEMENT_STEP_MS)
const FUSION_REPLACEMENT_DELAYS_MS = replacementDelays(4, FUSION_REPLACEMENT_START_MS, FUSION_REPLACEMENT_STEP_MS)

const EFFECT_CLASSES: Record<CompletionVariant, string> = {
  confetti: styles.completionConfetti,
  ripple: styles.completionRipple,
  'box-cascade': styles.completionBoxCascade,
  'chain-reaction': styles.completionChain,
}

export function CompletionCelebrationView({ selection }: CompletionCelebrationViewProps) {
  return <div
    aria-hidden="true"
    className={`${styles.completionEffect} ${EFFECT_CLASSES[selection.variant]}`}
    data-completion-celebration={selection.variant}
    data-completion-confetti={selection.variant === 'confetti' ? true : undefined}
  >
    {selection.variant === 'confetti' && renderConfetti()}
    {selection.variant === 'ripple' && renderRipple()}
    {selection.variant === 'box-cascade' && renderBoxCascade()}
    {selection.variant === 'chain-reaction' && selection.chain !== null && renderChain(selection.chain)}
  </div>
}

function renderConfetti() {
  return Array.from({ length: CONFETTI_COUNT }, (_, index) =>
    <span
      className={styles.confettiPiece}
      data-confetti-piece
      key={index}
      style={{
        animationDelay: `${-((index * CONFETTI_DELAY_STEP_MS) % CONFETTI_DELAY_RANGE_MS)}ms`,
        animationDuration: `${CONFETTI_BASE_DURATION_MS + (index % CONFETTI_DURATION_VARIANTS) * CONFETTI_DURATION_STEP_MS}ms`,
        left: `${(index * CONFETTI_POSITION_STEP) % PERCENT_RANGE}%`,
      }}
    />,
  )
}

function renderRipple() {
  return Array.from({ length: 4 }, (_, index) =>
    <span
      className={styles.rippleRing}
      data-ripple-ring
      key={index}
      style={{ animationDelay: `${index * RIPPLE_DELAY_STEP_MS}ms` }}
    />,
  )
}

function renderBoxCascade() {
  const centerBox = Math.floor(SUDOKU.boxSize / 2)
  return Array.from({ length: SUDOKU.size }, (_, boxIndex) => {
    const boxRow = Math.floor(boxIndex / SUDOKU.boxSize)
    const boxColumn = boxIndex % SUDOKU.boxSize
    const distance = Math.abs(boxRow - centerBox) + Math.abs(boxColumn - centerBox)
    const delayMs = distance * BOX_CASCADE_DELAY_STEP_MS + boxIndex * BOX_CASCADE_FINE_DELAY_MS
    return <span
      className={styles.boxCascadeFrame}
      data-box-cascade={boxIndex}
      key={boxIndex}
      style={{
        '--box-x': boxColumn,
        '--box-y': boxRow,
        animationDelay: `${delayMs}ms`,
      } as CelebrationStyle}
    />
  })
}

function renderChain(chain: NonNullable<CompletionSelection['chain']>) {
  return <>
    {renderRunner('primary', chain.primary, styles.chainPrimary)}
    {renderRunner('mutated', chain.mutated, styles.chainMutated)}
    {renderRunner('partner', chain.partner, styles.chainPartner)}
    {renderRunner('fusion', chain.fusion, styles.chainFusion)}
    {renderReplacements('primary', chain.primary, PRIMARY_REPLACEMENT_DELAYS_MS)}
    {renderReplacements('mutated', chain.mutated, MUTATED_REPLACEMENT_DELAYS_MS)}
    {renderReplacements('partner', chain.partner, PARTNER_REPLACEMENT_DELAYS_MS)}
    {renderReplacements('fusion', chain.fusion, FUSION_REPLACEMENT_DELAYS_MS)}
  </>
}

function renderRunner(stage: string, path: ChainPath, className: string) {
  return <span
    className={`${styles.chainRunner} ${className}`}
    data-chain-runner={stage}
    style={pathStyle(path.cellIndices)}
  ><span className={styles.chainRunnerDigit}>{path.digit}</span></span>
}

function renderReplacements(stage: string, path: ChainPath, delays: readonly number[]) {
  return path.cellIndices.slice(1).flatMap((cellIndex, index) => {
    const style = cellStyle(cellIndex, delays[index])
    return [
      <span
        className={`${styles.chainCrater} ${craterClass(stage)}`}
        data-chain-crater={stage}
        key={`${stage}-${cellIndex}-crater`}
        style={style}
      />,
      <span
        className={`${styles.chainReplacement} ${replacementClass(stage)}`}
        data-chain-replacement={stage}
        key={`${stage}-${cellIndex}-replacement`}
        style={style}
      >{path.digit}</span>,
    ]
  })
}

function craterClass(stage: string): string {
  if (stage === 'mutated') return styles.chainMutatedCrater
  if (stage === 'partner') return styles.chainPartnerCrater
  if (stage === 'fusion') return styles.chainFusionCrater
  return styles.chainPrimaryCrater
}

function replacementClass(stage: string): string {
  if (stage === 'mutated') return styles.chainMutatedReplacement
  if (stage === 'partner') return styles.chainPartnerReplacement
  if (stage === 'fusion') return styles.chainFusionReplacement
  return styles.chainPrimaryReplacement
}

function pathStyle(cellIndices: readonly number[]): CelebrationStyle {
  const style = {} as CelebrationStyle
  cellIndices.forEach((cellIndex, index) => {
    style[`--x${index}`] = cellIndex % SUDOKU.size
    style[`--y${index}`] = Math.floor(cellIndex / SUDOKU.size)
  })
  return style
}

function cellStyle(cellIndex: number, delayMs: number): CelebrationStyle {
  return {
    '--cell-x': cellIndex % SUDOKU.size,
    '--cell-y': Math.floor(cellIndex / SUDOKU.size),
    animationDelay: `${delayMs}ms`,
  }
}

function replacementDelays(count: number, startMs: number, stepMs: number): readonly number[] {
  return Array.from({ length: count }, (_, index) => startMs + index * stepMs)
}