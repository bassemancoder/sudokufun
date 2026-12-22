export { LogicalBoard } from './domain/logic/LogicalBoard'
export { LogicalDifficultyClassifier } from './domain/logic/LogicalDifficultyClassifier'
export {
	createLastResortStrategies,
	DEFAULT_LOGICAL_TECHNIQUE_IDS,
	LAST_RESORT_LOGICAL_TECHNIQUE_IDS,
	LogicalSolver,
} from './domain/logic/LogicalSolver'
export type {
	CandidateChange,
	LogicalBranch,
	LogicalSolveResult,
	LogicalStep,
} from './domain/logic/LogicalStep'
export { LogicalStepVerifier } from './domain/logic/LogicalStepVerifier'
export { LogicalStrategy } from './domain/logic/LogicalStrategy'
export {
	TECHNIQUE_IDS,
	TechniqueRegistry,
} from './domain/logic/TechniqueRegistry'
export type {
	LessonSection,
	TechniqueDefinition,
	TechniqueId,
} from './domain/logic/TechniqueRegistry'
export type { Difficulty } from './constants'
export { DIFFICULTIES, DIFFICULTY_RANK } from './constants'