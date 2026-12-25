import { mkdir, readFile, realpath, rename, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import type { ExecutionPlan } from './planner.js'
import { getCurrentRepositoryRoot } from '../repository/context.js'
const checkpointLocation = async (createDirectory: boolean): Promise<{ root: string; directory: string; file: string }> => {
  const configuredRoot = getCurrentRepositoryRoot()
  if (!configuredRoot) throw new Error('Repository root is not configured.')
  const root = await realpath(configuredRoot)
  const requestedDirectory = resolve(root, '.forge')
  if (createDirectory) {
    try { await mkdir(requestedDirectory, { mode: 0o700 }) }
    catch (error) { if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error }
  }
  const directory = await realpath(requestedDirectory)
  const relativeDirectory = relative(root, directory)
  if (isAbsolute(relativeDirectory) || relativeDirectory === '..' || relativeDirectory.startsWith(`..${sep}`)) throw new Error('Access denied: checkpoint directory escapes the repository.')
  return { root, directory, file: resolve(directory, 'checkpoint.json') }
}
export type Checkpoint = { version: 2; updatedAt: string; plan: ExecutionPlan; completedOperations: string[]; failedOperations: string[] }
export const saveCheckpoint = async (plan: ExecutionPlan, completedOperations: string[] = [], failedOperations: string[] = []): Promise<void> => {
  const location = await checkpointLocation(true)
  const tempFile = resolve(location.directory, `.checkpoint-${randomUUID()}.tmp`)
  await writeFile(tempFile, JSON.stringify({ version: 2, updatedAt: new Date().toISOString(), plan, completedOperations, failedOperations } satisfies Checkpoint, null, 2), { encoding: 'utf8', mode: 0o600, flag: 'wx' })
  await rename(tempFile, location.file)
}
export const loadCheckpoint = async (): Promise<Checkpoint | null> => {
  try {
    const location = await checkpointLocation(false)
    const actualFile = await realpath(location.file)
    const relativeFile = relative(location.root, actualFile)
    if (isAbsolute(relativeFile) || relativeFile === '..' || relativeFile.startsWith(`..${sep}`)) throw new Error('Access denied: checkpoint file escapes the repository.')
    const value: unknown = JSON.parse(await readFile(actualFile, 'utf8'))
    if (!value || typeof value !== 'object' || !('version' in value) || value.version !== 2 || !('plan' in value) || !('updatedAt' in value) || typeof value.updatedAt !== 'string' || !('completedOperations' in value) || !Array.isArray(value.completedOperations) || !value.completedOperations.every(operation => typeof operation === 'string') || !('failedOperations' in value) || !Array.isArray(value.failedOperations) || !value.failedOperations.every(operation => typeof operation === 'string')) throw new Error('Checkpoint has an unsupported or invalid format.')
    const plan = value.plan
    if (!plan || typeof plan !== 'object' || !('goal' in plan) || typeof plan.goal !== 'string' || !('tasks' in plan) || !Array.isArray(plan.tasks) || !plan.tasks.every(task => task && typeof task === 'object' && 'id' in task && typeof task.id === 'string' && 'description' in task && typeof task.description === 'string' && 'status' in task && ['pending', 'running', 'completed', 'failed'].includes(String(task.status)) && 'dependsOn' in task && Array.isArray(task.dependsOn))) throw new Error('Checkpoint has an unsupported or invalid format.')
    return value as Checkpoint
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return null
    throw error
  }
}
