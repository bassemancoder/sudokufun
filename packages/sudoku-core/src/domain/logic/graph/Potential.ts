import { CandidateNode } from './CandidateNode'

export class Potential {
  public readonly node: CandidateNode
  public readonly isTrue: boolean
  public readonly key: string

  public constructor(node: CandidateNode, isTrue: boolean) {
    this.node = node
    this.isTrue = isTrue
    this.key = `${node.key}:${isTrue ? 'on' : 'off'}`
  }

  public opposite(): Potential {
    return new Potential(this.node, !this.isTrue)
  }
}