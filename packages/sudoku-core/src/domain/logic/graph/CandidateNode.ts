export class CandidateNode {
  public readonly cellIndex: number
  public readonly digit: number
  public readonly key: number

  public constructor(cellIndex: number, digit: number) {
    this.cellIndex = cellIndex
    this.digit = digit
    this.key = cellIndex * 10 + digit
  }

  public static fromKey(key: number): CandidateNode {
    return new CandidateNode(Math.floor(key / 10), key % 10)
  }
}