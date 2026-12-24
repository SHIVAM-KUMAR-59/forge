import { describe, it, expect } from 'vitest'
import { selectFiles } from '../../agents/file-selector.js'
import type { SelectedFile } from '../../agents/context.type.js'

describe('selectFiles', () => {
  const candidates = [
    {
      path: 'src/auth.service.ts',
      content: 'export const authenticate = () => true',
    },
    {
      path: 'src/auth.controller.ts',
      content: 'export const login = () => true',
    },
    {
      path: 'src/database.ts',
      content: 'export const connect = () => true',
    },
    {
      path: 'src/utils.ts',
      content: 'export const helper = () => true',
    },
  ]

  it('should assign priority 1 to explicitly mentioned files', () => {
    const result = selectFiles('Fix the bug in src/auth.service.ts', candidates)

    expect(result[0]).toMatchObject({
      path: 'src/auth.service.ts',
      priority: 1,
    })
  })

  it('should assign priority 2 to keyword-matching files', () => {
    const result = selectFiles('Fix the authentication bug', candidates)

    const authFiles = result.filter((file) => file.priority === 2)

    expect(authFiles.length).toBeGreaterThan(0)
    expect(authFiles.every((file) => file.path.includes('auth'))).toBe(true)
  })

  it('should assign priority 5 to unrelated files', () => {
    const result = selectFiles('Fix the authentication bug', candidates)

    const unrelatedFile = result.find((file) => file.path === 'src/utils.ts')

    expect(unrelatedFile?.priority).toBe(5)
  })

  it('should select higher-priority files first', () => {
    const result = selectFiles(
      'Fix the bug in src/utils.ts authentication',
      candidates,
    )

    expect(result).toHaveLength(4)

    for (let i = 1; i < result.length; i++) {
      expect(result[i - 1]!.priority).toBeLessThanOrEqual(result[i]!.priority)
    }
  })

  it('should skip files that exceed the token budget', () => {
    const largeCandidates = [
      {
        path: 'src/auth.service.ts',
        content: 'a'.repeat(28_000),
      },
      {
        path: 'src/utils.ts',
        content: 'b'.repeat(4_000),
      },
    ]

    const result = selectFiles('Fix authentication', largeCandidates)

    expect(result.some((file) => file.path === 'src/auth.service.ts')).toBe(
      false,
    )
    expect(result.some((file) => file.path === 'src/utils.ts')).toBe(true)
  })

  it('should return estimated tokens and reasons', () => {
    const result = selectFiles('Fix authentication', candidates)

    expect(result[0]).toMatchObject({
      path: expect.any(String),
      priority: expect.any(Number),
      reason: expect.any(String),
      estimatedTokens: expect.any(Number),
      content: expect.any(String),
    } satisfies Partial<SelectedFile>)
  })
})
