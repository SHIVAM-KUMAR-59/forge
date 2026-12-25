import { describe, expect, it } from 'vitest'
import { createPlan, finishPlan, updatePlanFromToolResult } from '../../agents/planner.js'
import { activateSkills, loadSkillInstructions } from '../../agents/skills.js'

describe('planning and skills', () => {
  it('skips plans for simple prompts and splits larger prompts', () => {
    expect(createPlan('What is this?')).toBeNull()
    expect(createPlan('Implement a small helper that adds two numbers')).toBeNull()
    const plan = createPlan('Implement authentication, and add comprehensive tests, then update docs across the project')
    expect(plan?.tasks.length).toBeGreaterThan(1)
    expect(plan?.tasks[1]?.dependsOn).toEqual(['task-1'])
  })

  it('activates relevant skills without loading unrelated skills', async () => {
    expect(await activateSkills('Debug this failing test')).toContain('debugging')
    expect(await activateSkills('Hello')).toEqual([])
    expect(await loadSkillInstructions(['security-audit'])).toContain('trust boundaries')
  })

  it('updates failed work with a recovery task and does not complete pending work implicitly', () => {
    const plan = createPlan('Implement changes across several modules and add tests')!
    plan.tasks[0]!.status = 'running'
    updatePlanFromToolResult(plan, 'run_command', JSON.stringify({ exitCode: 2 }))
    expect(plan.tasks[0]?.status).toBe('failed')
    expect(plan.tasks.find(task => task.id === 'task-1-recovery')?.status).toBe('running')
    finishPlan(plan)
    expect(plan.tasks.find(task => task.id === 'task-1-recovery')?.status).toBe('completed')
    expect(plan.tasks.find(task => task.id === 'task-2')?.status).toBe('pending')
  })
})
