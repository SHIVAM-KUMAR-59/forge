
import { describe, it, expect, vi, afterEach } from 'vitest'
import { setRepositoryRoot } from '../../repository/context.js'
import { runCommandTool } from '../../tools/run-command.js'

describe('runCommandTool', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should execute a command successfully', async () => {
    setRepositoryRoot(process.cwd())

    const result = JSON.parse(
      await runCommandTool('node', ['--version']),
    )

    expect(result.exitCode).toBe(0)
    expect(result.stdout).toContain('v')
    expect(result.stderr).toBe('')
    expect(result.stdoutTruncated).toBe(false)
    expect(result.stderrTruncated).toBe(false)
  })

  it('should return a non-zero exit code for a failed command', async () => {
    setRepositoryRoot(process.cwd())

    const result = JSON.parse(
      await runCommandTool('node', [
        '-e',
        'process.stderr.write("Command failed"); process.exit(2)',
      ]),
    )

    expect(result.exitCode).toBe(2)
    expect(result.stderr).toContain('Command failed')
  })

  it('should reject an empty command', async () => {
    setRepositoryRoot(process.cwd())

    await expect(runCommandTool('   ', [])).rejects.toThrow(
      'Command cannot be empty.',
    )
  })

  it('should reject an absolute command path', async () => {
    setRepositoryRoot(process.cwd())

    await expect(
      runCommandTool('/usr/bin/node', ['--version']),
    ).rejects.toThrow('Command must be an executable name, not a file path.')
  })

  it('should truncate large stdout output', async () => {
    setRepositoryRoot(process.cwd())

    const result = JSON.parse(
      await runCommandTool('node', [
        '-e',
        "process.stdout.write('A'.repeat(100000))",
      ]),
    )

    expect(result.exitCode).toBe(0)
    expect(result.stdoutTruncated).toBe(true)
    expect(result.stdout).toContain('[Output truncated]')
    expect(result.stdout.length).toBeLessThan(11 * 1024)
  })

  it('should truncate large stderr output', async () => {
    setRepositoryRoot(process.cwd())

    const result = JSON.parse(
      await runCommandTool('node', [
        '-e',
        "process.stderr.write('E'.repeat(100000))",
      ]),
    )

    expect(result.exitCode).toBe(0)
    expect(result.stderrTruncated).toBe(true)
    expect(result.stderr).toContain('[Output truncated]')
    expect(result.stderr.length).toBeLessThan(6 * 1024)
  })
})
