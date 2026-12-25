import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../agents/checkpoints.js', () => ({ loadCheckpoint: vi.fn() }))
import { loadCheckpoint } from '../../agents/checkpoints.js'
import { handleCommands } from '../../cli/commands.js'

describe('checkpoint CLI recovery', () => {
  afterEach(() => vi.restoreAllMocks())

  it('shows recovery state without replaying recorded operations', async () => {
    vi.mocked(loadCheckpoint).mockResolvedValue({
      version: 2,
      updatedAt: '2026-01-01T00:00:00.000Z',
      plan: { goal: 'Continue work', tasks: [{ id: 'task-1', description: 'Inspect files', status: 'pending', dependsOn: [] }] },
      completedOperations: ['read_file:one'],
      failedOperations: [],
    })
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    expect(await handleCommands('/resume')).toBe('continue')
    expect([...log.mock.calls, ...warn.mock.calls].flat().join(' ')).toContain('read_file:one')
    expect([...log.mock.calls, ...warn.mock.calls].flat().join(' ')).toContain('will not replay')
  })

  it('reports invalid checkpoint data and keeps the CLI active', async () => {
    vi.mocked(loadCheckpoint).mockRejectedValue(new Error('unsupported checkpoint format'))
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    expect(await handleCommands('/checkpoint')).toBe('continue')
  })
})
