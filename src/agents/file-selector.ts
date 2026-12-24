import type { FilePriority, SelectedFile } from './context.type.js'
import { CONTEXT_TOKEN_BUDGET } from './context.type.js'
import { estimateTokens } from './token-counter.js'

interface FileCandidate {
  path: string
  content: string
}

const TASK_KEYWORDS: Record<string, string[]> = {
  authentication: [
    'auth',
    'authentication',
    'login',
    'logout',
    'session',
    'jwt',
    'token',
    'oauth',
    'permission',
  ],
  database: [
    'database',
    'db',
    'prisma',
    'query',
    'migration',
    'schema',
    'model',
  ],
  api: [
    'api',
    'route',
    'endpoint',
    'controller',
    'request',
    'response',
  ],
  testing: ['test', 'testing', 'spec', 'vitest', 'jest'],
  frontend: [
    'frontend',
    'ui',
    'component',
    'page',
    'react',
    'next',
    'style',
  ],
  backend: [
    'backend',
    'server',
    'middleware',
    'service',
    'handler',
  ],
}

const normalize = (value: string): string =>
  value.toLowerCase().replace(/\\/g, '/')

export const extractExplicitPaths = (
  task: string,
  candidatePaths: string[],
): string[] => {
  const normalizedTask = normalize(task)

  return candidatePaths.filter((path) =>
    normalizedTask.includes(normalize(path)),
  )
}

const getTaskKeywords = (task: string): string[] => {
  const normalizedTask = normalize(task)

  return Object.values(TASK_KEYWORDS)
    .filter((keywords) =>
      keywords.some((keyword) => normalizedTask.includes(keyword)),
    )
    .flat()
}

const getFilePriority = (
  task: string,
  path: string,
  explicitPaths: string[],
): { priority: FilePriority; reason: string } => {
  if (explicitPaths.includes(path)) {
    return {
      priority: 1,
      reason: 'Explicitly mentioned in the user task',
    }
  }

  const matchingKeywords = getTaskKeywords(task).filter((keyword) =>
    normalize(path).includes(keyword),
  )

  if (matchingKeywords.length > 0) {
    return {
      priority: 2,
      reason: `Matches task keywords: ${matchingKeywords.join(', ')}`,
    }
  }

  return {
    priority: 5,
    reason: 'No direct task relevance detected',
  }
}

export const getRelevantPaths = (
  task: string,
  candidatePaths: string[],
): string[] => {
  const explicitPaths = extractExplicitPaths(task, candidatePaths)

  return candidatePaths.filter((path) => {
    const { priority } = getFilePriority(task, path, explicitPaths)

    return priority <= 2
  })
}

export const selectFiles = (
  task: string,
  candidates: FileCandidate[],
): SelectedFile[] => {
  const explicitPaths = extractExplicitPaths(
    task,
    candidates.map((candidate) => candidate.path),
  )

  const rankedFiles = candidates.map((candidate) => {
    const { priority, reason } = getFilePriority(
      task,
      candidate.path,
      explicitPaths,
    )

    return {
      ...candidate,
      priority,
      reason,
      estimatedTokens: estimateTokens(candidate.content),
    }
  })

  rankedFiles.sort((a, b) => a.priority - b.priority)

  const selectedFiles: SelectedFile[] = []
  let usedTokens = 0

  for (const file of rankedFiles) {
    if (usedTokens + file.estimatedTokens > CONTEXT_TOKEN_BUDGET.files) {
      continue
    }

    selectedFiles.push(file)
    usedTokens += file.estimatedTokens
  }

  return selectedFiles
}