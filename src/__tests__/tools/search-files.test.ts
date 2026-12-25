
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setRepositoryRoot } from '../../repository/context.js'
import { searchFilesTool } from '../../tools/search-files.js'

describe('searchFilesTool', () => {
  let testDirectory: string

  beforeEach(async () => {
    testDirectory = await mkdtemp(join(tmpdir(), 'forge-search-test-'))

    setRepositoryRoot(testDirectory)

    await mkdir(join(testDirectory, 'src'), { recursive: true })

    await writeFile(
      join(testDirectory, 'src', 'example.ts'),
      [
        'export const example = 100;',
        'export const another = 200;',
        'const message = "Hello Forge";',
      ].join('\n'),
    )

    await writeFile(
      join(testDirectory, 'src', 'helper.js'),
      'export const helper = "Hello Forge";',
    )

    await writeFile(
      join(testDirectory, 'README.md'),
      '# Forge\nA coding agent.',
    )
  })

  afterEach(async () => {
    setRepositoryRoot(null)
    await rm(testDirectory, { recursive: true, force: true })
  })

  it('should find matching text', async () => {
    const result = await searchFilesTool('example')

    expect(result).toContain('src/example.ts')
    expect(result).toContain('example')
  })

  it('should search case-insensitively by default', async () => {
    const result = await searchFilesTool('hello forge')

    expect(result).toContain('example.ts')
    expect(result).toContain('helper.js')
  })

  it('should support case-sensitive searching', async () => {
    const result = await searchFilesTool(
      'Hello Forge',
      '',
      undefined,
      true,
    )

    expect(result).toContain('example.ts')
    expect(result).toContain('helper.js')

    const lowercaseResult = await searchFilesTool(
      'hello forge',
      '',
      undefined,
      true,
    )

    expect(lowercaseResult).not.toContain('example.ts')
    expect(lowercaseResult).not.toContain('helper.js')
  })

  it('should filter files using a file pattern', async () => {
    const result = await searchFilesTool(
      'Hello Forge',
      '',
      '*.ts',
    )

    expect(result).toContain('example.ts')
    expect(result).not.toContain('helper.js')
  })

  it('should return no matches when text is not found', async () => {
    const result = await searchFilesTool('nonexistent-value')

    expect(result).toContain('No matches')
  })

  it('does not search credential files during recursive traversal', async () => {
    await writeFile(join(testDirectory, '.env'), 'UNIQUE_SECRET_MARKER')
    const result = await searchFilesTool('UNIQUE_SECRET_MARKER')
    expect(result).toContain('No matches')
  })

  it('should reject paths outside the repository', async () => {
    await expect(
      searchFilesTool('anything', '../outside'),
    ).rejects.toThrow()
  })
})
