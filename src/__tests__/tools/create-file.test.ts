
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setRepositoryRoot } from '../../repository/context.js'
import { createFileTool } from '../../tools/create-file.js'

describe('createFileTool', () => {
  let testDirectory: string

  beforeEach(async () => {
    testDirectory = await mkdtemp(join(tmpdir(), 'forge-create-test-'))

    setRepositoryRoot(testDirectory)

    await mkdir(join(testDirectory, 'src'), { recursive: true })
  })

  afterEach(async () => {
    setRepositoryRoot(null)
    await rm(testDirectory, { recursive: true, force: true })
  })

  it('should create a new file successfully', async () => {
    const result = await createFileTool(
      'src/example.ts',
      'export const example = 100;',
    )

    const content = await readFile(
      join(testDirectory, 'src', 'example.ts'),
      'utf-8',
    )

    expect(content).toBe('export const example = 100;')
    expect(result).toBeTruthy()
  })

  it('should create an empty file', async () => {
    await createFileTool('src/empty.ts', '')

    const content = await readFile(
      join(testDirectory, 'src', 'empty.ts'),
      'utf-8',
    )

    expect(content).toBe('')
  })

  it('should not overwrite an existing file', async () => {
    await createFileTool('src/example.ts', 'original content')

    await expect(
      createFileTool('src/example.ts', 'modified content'),
    ).rejects.toThrow()

    const content = await readFile(
      join(testDirectory, 'src', 'example.ts'),
      'utf-8',
    )

    expect(content).toBe('original content')
  })

  it('should reject paths outside the repository', async () => {
    await expect(
      createFileTool('../outside.ts', 'content'),
    ).rejects.toThrow()
  })

  it('should reject creation when the parent directory does not exist', async () => {
    await expect(
      createFileTool('missing/example.ts', 'content'),
    ).rejects.toThrow()
  })
})
