import { tools } from '../tools/registry.js'
import { executeToolCall } from '../tools/executor.js'
import { generateResponse } from '../services/llm.service.js'
import { LLMError } from '../errors/llm.errors.js'

import type {
  AgentExecutionResult,
  AgentExecutionState,
} from './agent.type.js'

import { addMessage } from './conversation.js'
import { buildContext } from './context.js'
import { createPlan, finishPlan, markPlanInterrupted, toolResultFailed, updatePlanFromToolResult } from './planner.js'
import { saveCheckpoint } from './checkpoints.js'
import { estimateMessageTokens, estimateToolTokens } from './token-counter.js'
import { displayMutedMessage } from '../cli/ui.js'
import { getProviderTokenUsage } from '../services/llm.service.js'
import { logEvent } from './logger.js'

const MAX_TOOL_CALL_ROUNDS = 10

export const runAgent = async (
  userPrompt: string,
): Promise<AgentExecutionResult> => {
  const startedAt = Date.now()

  const agentExecutionState: AgentExecutionState = {
    status: 'running',
    totalToolCallRounds: 0,
    totalToolCalls: 0,
    totalLLMRequests: 0,
    estimatedTokens: 0,
    providerTokens: null,
    errors: [],
    duration: 0,
  }
  const plan = createPlan(userPrompt)
  const completedOperations: string[] = []
  const failedOperations: string[] = []
  let exactProviderTokens = 0
  let hasProviderUsage = false

  try {
    if (plan) {
      plan.tasks[0]!.status = 'running'
      await saveCheckpoint(plan)
    }
    const messages = await buildContext(userPrompt)
    const seenCalls = new Set<string>()

    while (true) {
      agentExecutionState.totalLLMRequests++
      agentExecutionState.estimatedTokens += estimateMessageTokens(messages) + estimateToolTokens(tools)
      const message = await generateResponse(messages, tools)
      const providerUsage = getProviderTokenUsage(message)
      if (providerUsage !== null) {
        exactProviderTokens += providerUsage
        hasProviderUsage = true
      }
      agentExecutionState.providerTokens = hasProviderUsage ? exactProviderTokens : null

      const toolCalls = message.tool_calls

      // No tool calls: the assistant has produced its final response.
      if (!toolCalls?.length) {
        addMessage(message)

        if (!message.content) {
          throw new LLMError(
            'EMPTY_RESPONSE',
            'The model returned an empty response.',
          )
        }

        agentExecutionState.status = 'completed'
        agentExecutionState.duration = Date.now() - startedAt
        if (plan) {
          finishPlan(plan)
          await saveCheckpoint(plan, completedOperations, failedOperations)
        }
        logEvent('agent.completed', { durationMs: agentExecutionState.duration, llmRequests: agentExecutionState.totalLLMRequests, toolCalls: agentExecutionState.totalToolCalls, providerTokens: agentExecutionState.providerTokens, estimatedTokens: agentExecutionState.estimatedTokens, toolFailures: agentExecutionState.errors.length })

        return {
          response: message.content,
          state: agentExecutionState,
        }
      }

      // Prevent unlimited tool-call rounds.
      if (
        agentExecutionState.totalToolCallRounds >=
        MAX_TOOL_CALL_ROUNDS
      ) {
        throw new Error(
          'Maximum tool-call rounds reached. Stopping further tool execution.',
        )
      }

      agentExecutionState.totalToolCallRounds++

      // Preserve assistant tool-call request in both histories.
      addMessage(message)
      messages.push(message)

      // Execute requested tools and append their results.
      for (const toolCall of toolCalls) {
        agentExecutionState.totalToolCalls++
        displayMutedMessage(`Tool: ${toolCall.function.name}`)
        logEvent('agent.tool_started', { tool: toolCall.function.name })
        const fingerprint = `${toolCall.function.name}:${toolCall.function.arguments}`
        if (seenCalls.has(fingerprint)) {
          const toolMessage = { role: 'tool' as const, tool_call_id: toolCall.id, content: 'Repeated identical tool call skipped.' }
          agentExecutionState.errors.push(toolMessage.content)
          addMessage(toolMessage); messages.push(toolMessage)
          failedOperations.push(`${toolCall.function.name}:${toolCall.id}`)
          if (plan) {
            updatePlanFromToolResult(plan, toolCall.function.name, toolMessage.content)
            await saveCheckpoint(plan, completedOperations, failedOperations)
          }
          continue
        }
        seenCalls.add(fingerprint)

        let toolCallResult: string

        try {
          toolCallResult = await executeToolCall(toolCall)
        } catch (error) {
          toolCallResult =
            error instanceof Error
              ? `Tool execution failed: ${error.message}`
              : 'Tool execution failed due to an unknown error.'

          agentExecutionState.errors.push(toolCallResult)
        }

        const toolMessage = {
          role: 'tool' as const,
          tool_call_id: toolCall.id,
          content: toolCallResult,
        }

        addMessage(toolMessage)
        messages.push(toolMessage)
        const operationId = `${toolCall.function.name}:${toolCall.id}`
        if (toolResultFailed(toolCall.function.name, toolCallResult)) failedOperations.push(operationId)
        else completedOperations.push(operationId)
        if (plan) {
          updatePlanFromToolResult(plan, toolCall.function.name, toolCallResult)
          await saveCheckpoint(plan, completedOperations, failedOperations)
        }
        logEvent(toolResultFailed(toolCall.function.name, toolCallResult) ? 'agent.tool_failed' : 'agent.tool_completed', { tool: toolCall.function.name })
      }
    }
  } catch (error) {
    agentExecutionState.status = 'failed'
    agentExecutionState.duration = Date.now() - startedAt
    logEvent('agent.failed', { durationMs: agentExecutionState.duration, llmRequests: agentExecutionState.totalLLMRequests, toolCalls: agentExecutionState.totalToolCalls, errorType: error instanceof Error ? error.name : 'UnknownError' })
    if (plan) {
      markPlanInterrupted(plan, error instanceof Error ? error.name : 'UnknownError')
      await saveCheckpoint(plan, completedOperations, failedOperations).catch(() => undefined)
    }

    throw error
  }
}
