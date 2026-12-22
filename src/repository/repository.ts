import { exec } from 'node:child_process'
import { promisify } from 'node:util'

const execAsync = promisify(exec)

export const getRepositoryRoot = async (): Promise<string | null> => {
  const cwd = process.cwd()

  try {
    const { stdout } = await execAsync('git rev-parse --show-toplevel', { cwd })
    return stdout.trim()
  } catch (error) {
    return null
  }
}
