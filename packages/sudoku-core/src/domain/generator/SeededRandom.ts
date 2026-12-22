import { PRNG } from '../../constants'

export class SeededRandom {
  private state: bigint

  public constructor(seed: bigint) {
    this.state = seed & PRNG.mask64
  }

  public nextInt(maximumExclusive: number): number {
    if (!Number.isInteger(maximumExclusive) || maximumExclusive <= 0) {
      throw new Error('Random integer maximum must be a positive integer.')
    }
    return Number(this.nextUint64() % BigInt(maximumExclusive))
  }

  public shuffle<T>(values: readonly T[]): T[] {
    const shuffled = [...values]
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const swapIndex = this.nextInt(index + 1)
      const current = shuffled[index]
      shuffled[index] = shuffled[swapIndex]
      shuffled[swapIndex] = current
    }
    return shuffled
  }

  private nextUint64(): bigint {
    this.state = (this.state + PRNG.increment) & PRNG.mask64
    let value = this.state
    value = ((value ^ (value >> PRNG.shift1)) * PRNG.multiplier1) & PRNG.mask64
    value = ((value ^ (value >> PRNG.shift2)) * PRNG.multiplier2) & PRNG.mask64
    return (value ^ (value >> PRNG.shift3)) & PRNG.mask64
  }
}