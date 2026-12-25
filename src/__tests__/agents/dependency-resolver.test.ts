import { describe, expect, it } from 'vitest'

import { resolveDependencies } from '../../agents/dependency-resolver.js'

describe('resolveDependencies', () => {
  const candidatePaths = [
    'src/agents/agent.ts',
    'src/agents/context.ts',
    'src/agents/conversation.ts',
    'src/tools/executor.ts',
    'src/tools/registry.ts',
    'src/config/env.ts',
  ]

  it('resolves relative imports', () => {
    const content = `
      import { buildContext } from './context.js'
      import { addMessage } from './conversation.js'
    `

    expect(
      resolveDependencies(
        'src/agents/agent.ts',
        content,
        candidatePaths,
      ),
    ).toEqual([
      'src/agents/context.ts',
      'src/agents/conversation.ts',
    ])
  })

  it('resolves parent directory imports', () => {
    const content = `
      import { executeToolCall } from '../tools/executor.js'
    `

    expect(
      resolveDependencies(
        'src/agents/agent.ts',
        content,
        candidatePaths,
      ),
    ).toEqual(['src/tools/executor.ts'])
  })

  it('ignores external package imports', () => {
    const content = `
      import path from 'node:path'
      import { z } from 'zod'
    `

    expect(
      resolveDependencies(
        'src/agents/agent.ts',
        content,
        candidatePaths,
      ),
    ).toEqual([])
  })

  it('ignores imports that do not exist in the repository', () => {
    const content = `
      import { something } from './missing.js'
    `

    expect(
      resolveDependencies(
        'src/agents/agent.ts',
        content,
        candidatePaths,
      ),
    ).toEqual([])
  })

  it('removes duplicate dependencies', () => {
    const content = `
      import { buildContext } from './context.js'
      export { buildContext } from './context.js'
    `

    expect(
      resolveDependencies(
        'src/agents/agent.ts',
        content,
        candidatePaths,
      ),
    ).toEqual(['src/agents/context.ts'])
  })
})
