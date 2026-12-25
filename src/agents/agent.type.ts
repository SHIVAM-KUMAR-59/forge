export type AgentExecutionStatus =
  | 'idle'
  | 'running'
  | 'completed'
  | 'failed'

export type AgentExecutionState = {
  status: AgentExecutionStatus
  totalToolCallRounds: number
  totalToolCalls: number
  totalLLMRequests: number
  estimatedTokens: number
  providerTokens: number | null
  errors: string[]
  duration: number
}

export type AgentExecutionResult = {
  response: string
  state: AgentExecutionState
}
