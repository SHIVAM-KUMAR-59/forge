export type PlanTask = { id: string; description: string; status: 'pending' | 'running' | 'completed' | 'failed'; dependsOn: string[]; error?: string }
export type ExecutionPlan = { goal: string; tasks: PlanTask[] }
export const createPlan = (goal: string): ExecutionPlan | null => {
  const parts = goal.split(/(?:,|\band\b|\bthen\b|\balso\b)/i).map(x => x.trim()).filter(x => x.length > 8)
  const wordCount = goal.trim().split(/\s+/).length
  const signalsMultiArea = /\b(multiple|several|across|throughout|entire project|end-to-end)\b/i.test(goal)
  if (wordCount < 24 && !signalsMultiArea && !(wordCount >= 10 && parts.length >= 2)) return null
  const descriptions = parts.length > 1 ? parts : ['Inspect the repository and identify required changes', 'Implement the requested changes', 'Run relevant checks and summarize results']
  return { goal, tasks: descriptions.map((description, i) => ({ id: `task-${i + 1}`, description, status: 'pending', dependsOn: i ? [`task-${i}`] : [] })) }
}

export const toolResultFailed = (toolName: string, result: string): boolean => {
  let commandFailed = false
  if (toolName === 'run_command') {
    try {
      const parsed: unknown = JSON.parse(result)
      commandFailed = typeof parsed === 'object' && parsed !== null && 'exitCode' in parsed && typeof parsed.exitCode === 'number' && parsed.exitCode !== 0
    } catch { /* Non-JSON command output is treated as a normal result. */ }
  }
  return result.startsWith('Tool execution failed:') || result === 'Repeated identical tool call skipped.' || commandFailed
}

export const updatePlanFromToolResult = (plan: ExecutionPlan, toolName: string, result: string): void => {
  const active = plan.tasks.find(task => task.status === 'running')
  if (!active) return
  const failed = toolResultFailed(toolName, result)
  active.status = failed ? 'failed' : 'completed'
  if (!failed && active.id.endsWith('-recovery')) {
    const recovered = plan.tasks.find(task => task.id === active.id.slice(0, -'-recovery'.length))
    if (recovered?.status === 'failed') recovered.status = 'completed'
  }
  if (failed) {
    active.error = 'Tool operation failed; inspect the conversation before resuming.'
    const recoveryId = `${active.id}-recovery`
    if (!plan.tasks.some(task => task.id === recoveryId)) {
      plan.tasks.push({ id: recoveryId, description: `Recover from the failed operation in: ${active.description}`, status: 'pending', dependsOn: [active.id] })
    }
  }
  const next = plan.tasks.find(task => task.status === 'pending' && task.id.endsWith('-recovery'))
    ?? plan.tasks.find(task => task.status === 'pending' && task.dependsOn.every(id => plan.tasks.some(dep => dep.id === id && dep.status === 'completed')))
  if (next) next.status = 'running'
}

export const finishPlan = (plan: ExecutionPlan): void => {
  for (const task of plan.tasks) {
    if (task.status === 'running') task.status = 'completed'
  }
}

export const markPlanInterrupted = (plan: ExecutionPlan, errorType: string): void => {
  const active = plan.tasks.find(task => task.status === 'running')
  if (!active) return
  active.status = 'failed'
  active.error = `Execution interrupted (${errorType}). Inspect the checkpoint before resuming.`
  const recoveryId = `${active.id}-recovery`
  if (!plan.tasks.some(task => task.id === recoveryId)) {
    plan.tasks.push({ id: recoveryId, description: `Recover from interrupted work in: ${active.description}`, status: 'pending', dependsOn: [active.id] })
  }
}
