export type AgentExecutionStatus =
  | 'idle'
  | 'running'
  | 'completed'
  | 'failed'

export type AgentExecutionState = {
  status: AgentExecutionStatus
  totalToolCallRounds: number
  totalToolCalls: number
  errors: string[]
  duration: number
}

export type AgentExecutionResult = {
  response: string
  state: AgentExecutionState
}