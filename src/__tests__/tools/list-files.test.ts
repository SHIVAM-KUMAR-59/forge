import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setRepositoryRoot } from '../../repository/context.js'
import { listFilesTool } from '../../tools/list-files.js'

describe('listFilesTool', () => {
  let testDirectory: string

  beforeEach(async () => {
    testDirectory = await mkdtemp(join(tmpdir(), 'forge-list-test-'))

    setRepositoryRoot(testDirectory)

    await mkdir(join(testDirectory, 'src', 'utils'), {
      recursive: true,
    })

    await writeFile(join(testDirectory, 'package.json'), '{}')
    await writeFile(join(testDirectory, 'src', 'index.ts'), 'export {}')
    await writeFile(
      join(testDirectory, 'src', 'utils', 'helper.ts'),
      'export {}',
    )
  })

  afterEach(async () => {
    setRepositoryRoot(null)
    await rm(testDirectory, { recursive: true, force: true })
  })

  it('should list top-level files and directories', async () => {
    const result = await listFilesTool('', false)

    expect(result).toContain('package.json')
    expect(result).toContain('src')
    expect(result).not.toContain('src/utils/helper.ts')
  })

  it('should list files recursively', async () => {
    const result = await listFilesTool('', true)

    expect(result).toContain('package.json')
    expect(result).toContain('src/index.ts')
    expect(result).toContain('src/utils/helper.ts')
  })

  it('should list files from a specified directory', async () => {
    const result = await listFilesTool('src', true)

    expect(result).toContain('index.ts')
    expect(result).toContain('utils/helper.ts')
    expect(result).not.toContain('package.json')
  })

  it('should reject paths outside the repository', async () => {
    await expect(listFilesTool('../outside', true)).rejects.toThrow()
  })
})
