
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readFileTool } from '../../tools/read-file.js'
import { setRepositoryRoot } from '../../repository/context.js'

describe('readFileTool', () => {
  let testDirectory: string
  let testFile: string

  beforeEach(async () => {
    testDirectory = await mkdtemp(join(tmpdir(), 'forge-read-test-'))
    testFile = join(testDirectory, 'example.ts')
    setRepositoryRoot(testDirectory)

    await writeFile(testFile, 'export const example = 100;', 'utf-8')
  })

  afterEach(async () => {
    await rm(testDirectory, { recursive: true, force: true })
    setRepositoryRoot(null)
  })

  it('should read file contents successfully', async () => {
    const result = await readFileTool(testFile)

    expect(result).toContain('export const example = 100;')
  })

  it('should read an empty file', async () => {
    await writeFile(testFile, '', 'utf-8')

    const result = await readFileTool(testFile)

    expect(result).toBe('')
  })

  it('should throw an error when the file does not exist', async () => {
    await expect(
      readFileTool(join(testDirectory, 'missing.ts')),
    ).rejects.toThrow()
  })
})
