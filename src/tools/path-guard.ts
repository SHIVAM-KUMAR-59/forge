import { realpath } from 'node:fs/promises'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import { getCurrentRepositoryRoot } from '../repository/context.js'
const SENSITIVE_PATH = /(^|[\\/])(?:\.env(?:\.[^\\/]*)?|\.aws|\.ssh|\.npmrc|\.pypirc|credentials?(?:\.[^\\/]*)?|secrets?(?:\.[^\\/]*)?|token\.json|service-account\.json|id_(?:rsa|ed25519)|[^\\/]*\.(?:pem|key|p12|pfx))(?:[\\/]|$)/i
export const isSensitiveRepositoryPath = (path: string): boolean => SENSITIVE_PATH.test(path)
export const resolveRepositoryPath = async (path: string, allowMissing = false, configuredRoot?: string): Promise<string> => {
  const rootValue = configuredRoot ?? getCurrentRepositoryRoot()
  if (!rootValue) throw new Error('Repository root is not configured.')
  const root = await realpath(rootValue)
  if (isSensitiveRepositoryPath(path)) throw new Error('Access denied: sensitive files are protected from agent access.')
  const target = resolve(root, path)
  const rel = relative(root, target)
  if (!isAbsolute(path) && (isAbsolute(rel) || rel === '..' || rel.startsWith(`..${sep}`))) throw new Error('Access denied: path is outside the repository.')
  try {
    const actual = await realpath(target)
    const actualRel = relative(root, actual)
    if (isAbsolute(actualRel) || actualRel === '..' || actualRel.startsWith(`..${sep}`)) throw new Error('Access denied: symlink escapes the repository.')
    return actual
  } catch (error) {
    if (!allowMissing || !(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error
    const parent = await realpath(resolve(target, '..'))
    const parentRel = relative(root, parent)
    if (isAbsolute(parentRel) || parentRel === '..' || parentRel.startsWith(`..${sep}`)) throw new Error('Access denied: path is outside the repository.')
    return target
  }
}
