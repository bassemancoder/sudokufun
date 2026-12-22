export class CombinationBuilder {
  public build<T>(values: readonly T[], size: number): readonly (readonly T[])[] {
    const combinations: T[][] = []
    this.collect(values, size, 0, [], combinations)
    return combinations
  }

  private collect<T>(
    values: readonly T[],
    size: number,
    startIndex: number,
    current: readonly T[],
    output: T[][],
  ): void {
    if (current.length === size) {
      output.push([...current])
      return
    }

    for (let index = startIndex; index <= values.length - (size - current.length); index += 1) {
      this.collect(values, size, index + 1, [...current, values[index]], output)
    }
  }
}