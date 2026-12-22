import type { LogicalBoard } from './LogicalBoard'
import type { LogicalStep } from './LogicalStep'

export abstract class LogicalStrategy {
  public abstract find(board: LogicalBoard): LogicalStep | null
}