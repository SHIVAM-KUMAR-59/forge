import { readFile, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { getCurrentRepositoryRoot } from '../repository/context.js'

export const SKILLS = ['code-review', 'debugging', 'test-writing', 'security-audit'] as const
export type SkillName = typeof SKILLS[number]
const builtins: Record<SkillName, string> = {
  'code-review': 'Review changed code for correctness, regressions, and maintainability. Report findings by severity with file and line references.',
  debugging: 'Reproduce the failure, inspect relevant code and error output, identify the root cause, make a focused fix, and verify it.',
  'test-writing': 'Add focused repeatable tests for expected behavior and important failure cases. Preserve existing tests.',
  'security-audit': 'Look for trust-boundary, path, injection, secret-handling, and permission flaws. Explain impact and concrete remediation.',
}
const skillsDir = (): string | null => {
  const root = getCurrentRepositoryRoot()
  return root ? resolve(root, '.forge/skills') : null
}
const bundledSkillPath = (name: string): string => resolve(fileURLToPath(new URL('.', import.meta.url)), '../../skills', `${name}.md`)
export const discoverSkills = async (): Promise<string[]> => {
  const dir = skillsDir()
  let custom: string[] = []
  if (dir) try { custom = (await readdir(dir)).filter((name) => name.endsWith('.md')).map((name) => name.slice(0, -3)) } catch { /* Optional skills directory. */ }
  return [...SKILLS, ...custom]
}
export const activateSkills = async (task: string): Promise<string[]> => {
  const text = task.toLowerCase()
  const selected: SkillName[] = []
  if (/review|audit|inspect changes/.test(text)) selected.push('code-review')
  if (/debug|bug|error|fail|broken/.test(text)) selected.push('debugging')
  if (/test|spec|coverage/.test(text)) selected.push('test-writing')
  if (/security|vulnerab|secret|permission/.test(text)) selected.push('security-audit')
  const available = await discoverSkills()
  const normalized = text.replace(/_/g, '-')
  const custom = available.filter(name => !(SKILLS as readonly string[]).includes(name) && normalized.includes(name.toLowerCase()))
  return [...selected, ...custom]
}
export const loadSkillInstructions = async (names: string[]): Promise<string> => {
  const dir = skillsDir()
  const loaded = await Promise.all(names.map(async (name) => {
    if ((SKILLS as readonly string[]).includes(name)) {
      try { return `## ${name}\n${await readFile(bundledSkillPath(name), 'utf8')}` } catch { return `## ${name}\n${builtins[name as SkillName]}` }
    }
    if (!dir) return ''
    try { return `## ${name}\n${await readFile(resolve(dir, `${name}.md`), 'utf8')}` } catch { return '' }
  }))
  return loaded.filter(Boolean).join('\n\n')
}
