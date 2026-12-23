
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setRepositoryRoot } from '../../repository/context.js'
import { editFileTool } from '../../tools/edit-file.js'

describe('editFileTool', () => {
  let testDirectory: string
  let testFile: string

  beforeEach(async () => {
    testDirectory = await mkdtemp(join(tmpdir(), 'forge-edit-test-'))

    setRepositoryRoot(testDirectory)

    await mkdir(join(testDirectory, 'src'), { recursive: true })

    testFile = join(testDirectory, 'src', 'example.ts')

    await writeFile(
      testFile,
      'export const example = 100;',
      'utf-8',
    )
  })

  afterEach(async () => {
    setRepositoryRoot(null)
    await rm(testDirectory, { recursive: true, force: true })
  })

  it('should replace existing text successfully', async () => {
    await editFileTool(
      'src/example.ts',
      'example = 100',
      'example = 200',
    )

    const content = await readFile(testFile, 'utf-8')

    expect(content).toBe('export const example = 200;')
  })

  it('should reject when old text does not exist', async () => {
    await expect(
      editFileTool(
        'src/example.ts',
        'example = 300',
        'example = 400',
      ),
    ).rejects.toThrow()
  })

  it('should reject ambiguous replacements by default', async () => {
    await writeFile(
      testFile,
      'const value = 100;\nconst value = 100;',
      'utf-8',
    )

    await expect(
      editFileTool(
        'src/example.ts',
        'value = 100',
        'value = 200',
      ),
    ).rejects.toThrow()
  })

  it('should replace all occurrences when replaceAll is true', async () => {
    await writeFile(
      testFile,
      'const value = 100;\nconst value = 100;',
      'utf-8',
    )

    await editFileTool(
      'src/example.ts',
      'value = 100',
      'value = 200',
      true,
    )

    const content = await readFile(testFile, 'utf-8')

    expect(content).toBe(
      'const value = 200;\nconst value = 200;',
    )
  })

  it('should reject paths outside the repository', async () => {
    await expect(
      editFileTool(
        '../outside.ts',
        'old',
        'new',
      ),
    ).rejects.toThrow()
  })

  it('should reject an empty oldText', async () => {
    await expect(
      editFileTool('src/example.ts', '', 'new'),
    ).rejects.toThrow()
  })
})
