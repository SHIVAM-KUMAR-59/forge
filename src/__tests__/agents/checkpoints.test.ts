import { describe, expect, it } from 'vitest'
import { mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { setRepositoryRoot } from '../../repository/context.js'
import { loadCheckpoint, saveCheckpoint } from '../../agents/checkpoints.js'
import { createPlan } from '../../agents/planner.js'

describe('execution checkpoints', () => {
  it('persists a plan and rejects incompatible data', async () => {
    const root = await mkdtemp(join(tmpdir(), 'forge-checkpoint-'))
    try {
      setRepositoryRoot(root)
      const plan = createPlan('Implement several changes across the project and add tests')!
      await saveCheckpoint(plan, ['read_file:call-1'])
      expect((await loadCheckpoint())?.completedOperations).toEqual(['read_file:call-1'])
      await writeFile(join(root, '.forge/checkpoint.json'), '{"version":1}')
      await expect(loadCheckpoint()).rejects.toThrow('unsupported or invalid format')
      await writeFile(join(root, '.forge/checkpoint.json'), '{"version":9}')
      await expect(loadCheckpoint()).rejects.toThrow('unsupported or invalid format')
      await writeFile(join(root, '.forge/checkpoint.json'), '{')
      await expect(loadCheckpoint()).rejects.toThrow()
    } finally {
      setRepositoryRoot(null)
      await rm(root, { recursive: true, force: true })
    }
  })

  it('rejects a checkpoint directory symlink that escapes the repository', async () => {
    const root = await mkdtemp(join(tmpdir(), 'forge-checkpoint-root-'))
    const outside = await mkdtemp(join(tmpdir(), 'forge-checkpoint-outside-'))
    try {
      setRepositoryRoot(root)
      await symlink(outside, join(root, '.forge'))
      await expect(saveCheckpoint({ goal: 'x', tasks: [] })).rejects.toThrow('checkpoint directory escapes')
      await expect(loadCheckpoint()).rejects.toThrow('checkpoint directory escapes')
    } finally {
      setRepositoryRoot(null)
      await rm(root, { recursive: true, force: true })
      await rm(outside, { recursive: true, force: true })
    }
  })
})
