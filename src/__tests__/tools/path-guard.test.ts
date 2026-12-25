import { describe, expect, it } from 'vitest'
import { mkdtemp, symlink, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { setRepositoryRoot } from '../../repository/context.js'
import { readFileTool } from '../../tools/read-file.js'
import { createFileTool } from '../../tools/create-file.js'
import { editFileTool } from '../../tools/edit-file.js'

describe('repository path guard', () => {
  it('rejects symlink escapes and sensitive paths', async () => {
    const root = await mkdtemp(join(tmpdir(), 'forge-guard-'))
    const outside = await mkdtemp(join(tmpdir(), 'forge-outside-'))
    try {
      setRepositoryRoot(root)
      await writeFile(join(outside, 'private.txt'), 'secret')
      await symlink(outside, join(root, 'escape'))
      await expect(readFileTool('escape/private.txt')).rejects.toThrow('symlink escapes')
      await expect(createFileTool('escape/new.txt', 'outside write')).rejects.toThrow('outside the repository')
      await expect(editFileTool('escape/private.txt', 'secret', 'modified')).rejects.toThrow('symlink escapes')
      await expect(readFileTool('.env')).rejects.toThrow('sensitive files')
    } finally {
      setRepositoryRoot(null)
      await rm(root, { recursive: true, force: true })
      await rm(outside, { recursive: true, force: true })
    }
  })
})
