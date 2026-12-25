import * as readline from 'node:readline/promises'
import { stdin as input, stdout as output } from 'node:process'

export class ReadInput {
  constructor(
    private readonly rl = readline.createInterface({ input, output }),
  ) {}

  readInput = async (): Promise<string | null> => {
    try {
      const answer = await this.rl.question('> ')

      return answer.trim()
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'ABORT_ERR'
      ) {
        return null
      }

      throw error
    }
  }

  confirm = async (question: string): Promise<boolean> => {
    const answer = await this.rl.question(`${question} [y/N] `)
    return /^y(es)?$/i.test(answer.trim())
  }

  closeInput = () => {
    this.rl.close()
  }
}
