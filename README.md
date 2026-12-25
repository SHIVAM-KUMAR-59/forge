# Forge

Forge is a local, terminal based coding agent for Git repositories. It uses Groq for conversational reasoning and controlled tools for repository reads, edits, and command execution. The model requests tool calls; only Forge's runtime executes them.

## Architecture

```text
CLI prompt -> agent runtime -> context manager -> Groq
                   |                |                 |
                   |                +-- history, selected files, dependency context, skills
                   +-- tool registry -> argument checks -> permission policy -> repository / process
                   +-- plan and local checkpoint
```

The CLI owns the repository session and approval prompts. The agent loop adds user, assistant, tool-call, and tool-result messages to in-memory conversation history. The context manager selects explicit and task-relevant files, follows relative imports, estimates tokens, and compacts old conversation history while retaining system instructions and recent messages. The executor validates tool inputs before dispatch. File tools resolve paths against the active repository and reject symlink escapes. Command tools use `execFile` with no shell, a timeout, and output limits.

## Stack and prerequisites

- Node.js (current LTS recommended)
- pnpm
- Git repository
- Groq API key and model name
- TypeScript, ESM, Groq SDK, Vitest

## Install and configure

```sh
pnpm install
cp .env.example .env
```

Set `GROQ_AI_API_KEY` and `GROQ_AI_MODEL_NAME` in `.env`. Keep `.env` private; Forge blocks agent file tools from reading or writing environment files, credentials, and private keys. Forge must be launched from inside a Git worktree.

## Development

```sh
pnpm dev
pnpm typecheck
pnpm test
pnpm build
```

`pnpm start` starts the built application. No lint script is currently configured.

## CLI commands

- `/help` — list commands
- `/version` — show the app version
- `/reset` — clear conversation history
- `/skills` — list built in and discovered skills
- `/checkpoint` — inspect the saved plan
- `/resume` — inspect pending checkpoint tasks
- `/exit` — quit

Natural language prompts are sent to Forge. Conversation history lasts for the current CLI process and is reset with `/reset` or process exit.

## Tools

- `list_files` — list repository paths, recursively when requested
- `read_file` — read a repository file
- `search_files` — search repository text
- `create_file` — create a new file without overwriting
- `edit_file` — replace an exact, unique text region
- `run_command` — execute an executable with argument separation, timeout, and bounded output

Destructive command names and patterns (including removal, overwrite, permission changes, `git reset`/`git clean`, `find -delete`, and package dependency changes) trigger a CLI approval prompt. Credential path arguments are blocked. Command execution is shell-free, uses a 30 second timeout, and bounds captured output. All filesystem tool paths are repository constrained; symlink escapes are rejected and sensitive paths are excluded from recursive search.

These command checks are heuristics, **not a complete sandbox**. An approved command, an interpreter, a package script, or another executable can still read or modify data outside the repository or perform other side effects. Forge does not provide OS level isolation. Conventional secret-like environment variable names are filtered from child-process environments, but that cannot identify every secret. Review commands and approval prompts before allowing them.

## Skills

Forge activates its code review, debugging, test writing, and security audit instructions based on task wording. Custom Markdown skills can be placed in `.forge/skills/`; they are discoverable by `/skills` and are loaded when explicitly activated by the current skill selection rules. Missing custom skill files are ignored gracefully.

## Planning and recovery

Larger requests receive a lightweight dependency ordered task plan. Tool results and command exit codes update task status; failures add a recovery task. A versioned local `.forge/checkpoint.json` records the plan and completed/failed operation IDs without tool arguments. `/checkpoint` displays it and `/resume` shows pending work and prior operation records. Forge does not replay operations automatically because a command may have succeeded before an interruption; inspect running work and use the displayed pending tasks to continue.

## Permissions and context

Normal read and repository-local file operations do not require approval. Commands that can delete/reset data or alter dependencies require explicit approval. Commands have a 30 second timeout and bounded stdout/stderr. Context uses a 32,768 token ceiling, a smaller file budget, approximate character based estimates, relevant path selection, and relative import discovery. Old conversation is summarized locally when needed; very large current requests can still exceed the hard limit and return a context error.

## Tests

`pnpm test` runs deterministic Vitest tests without calling Groq. The suite includes mocked agent execution flows, context compaction and overflow, checkpoints and planning, tool argument checks, repository boundaries, and command approvals. Provider integration tests are not configured. To exercise the CLI manually, set the two Groq variables and run `pnpm dev` inside a test Git repository.

## Limitations

- Conversation history is process local; only execution checkpoints persist.
- Checkpoint resume is inspection guided, not automatic replay.
- Context budget counts are estimates. Execution summaries show estimated cumulative input tokens and exact provider token totals when Groq returns usage metadata; provider usage is reported as unavailable otherwise. No API cost is calculated because pricing is not configured.
- Planning is a lightweight task decomposition and recovery step, not a workflow engine.
- There is no configured lint command or real-provider integration suite.
- Command restrictions cannot guarantee containment for arbitrary executables or scripts; use OS level sandboxing for higher risk environments.
- Structured logs contain event metadata and omit prompts, tool arguments, outputs, and error messages to avoid logging secrets.
