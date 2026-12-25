export type LogFields = Record<string, string | number | boolean | null>

// Callers pass metadata only. Prompts, tool arguments, outputs, and errors are deliberately excluded.
export const logEvent = (event: string, fields: LogFields = {}): void => {
  console.log(JSON.stringify({ timestamp: new Date().toISOString(), level: 'info', event, ...fields }))
}
