![Sample](./Screenshot.png)
# Forge

Forge is a local, terminal-based AI coding agent for Git repositories. It helps developers inspect, change, and reason about a codebase through a conversational CLI backed by Groq chat completions and a small set of explicit repository tools.

Forge is designed around a simple boundary: the model can request named tools, while Forge's runtime validates and executes those requests. Repository file tools are rooted at the active Git worktree, and selected higher-impact commands require an interactive approval. This makes the agent's actions easier to inspect than giving a model an unrestricted shell, while keeping the project lightweight and understandable.

## Table of Contents

- [Project Overview](#project-overview)
- [Key Features](#key-features)
- [Architecture Overview](#architecture-overview)
- [How Forge Works](#how-forge-works)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Environment Configuration](#environment-configuration)
- [Usage and CLI Commands](#usage-and-cli-commands)
- [Available Tools](#available-tools)
- [Skills System](#skills-system)
- [Planning and Task Management](#planning-and-task-management)
- [Context Management](#context-management)
- [Safety and Permissions](#safety-and-permissions)
- [Checkpoints and Recovery](#checkpoints-and-recovery)
- [Execution Metrics and Observability](#execution-metrics-and-observability)
- [Testing](#testing)
- [Configuration](#configuration)
- [Limitations](#limitations)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

## Project Overview

Forge addresses the gap between a chat assistant that cannot act on a working tree and an autonomous agent with broad, opaque access to a machine. It runs in the developer's terminal, discovers the Git repository from the current directory, gathers a bounded amount of relevant code context, and gives the model a defined set of tools for repository work.

It is a small TypeScript project intended to be useful as a local coding assistant and inspectable as an agent harness. The repository includes the orchestration loop, context selection, tool registry and executor, CLI, planning/checkpoint logic, and tests rather than hiding those pieces behind a hosted application.

### Key Features

- Interactive terminal session with slash commands and natural-language requests.
- Groq-backed model calls with model selection through environment configuration.
- Six explicit tools for listing, reading, searching, creating, and editing repository files, and running commands.
- Repository context selection based on explicitly named paths and task keywords, with best-effort relative-import discovery.
- Built-in code review, debugging, test-writing, and security-audit skill instructions, plus discoverable custom Markdown skills.
- Lightweight task planning for larger prompts and a local checkpoint for inspecting progress after interruption.
- Path checks for repository file access, symlink escape rejection, sensitive-path filtering, and approval prompts for selected destructive or dependency-changing commands.
- Execution summaries and metadata-only structured event logs.

## Architecture Overview

```text
Terminal CLI
  ├─ discovers Git worktree and collects prompts / command approvals
  └─ Agent runtime
       ├─ builds messages from system instructions, conversation, selected files, and skills
       ├─ calls Groq chat completions with the tool definitions
       ├─ passes model tool requests to the executor and records tool results
       ├─ updates optional task plan and .forge/checkpoint.json
       └─ returns the model's final text and execution metrics

Tool registry → argument validation → tool implementation
                                  ├─ repository file operations
                                  └─ command execution
```

The CLI is started by `src/index.ts` and wired in `src/app.ts`. Agent orchestration lives in `src/agents/`; provider calls are in `src/services/llm.service.ts`; tool schemas and implementations are in `src/tools/`. The registry supplies the tool schemas to the model and maps the returned tool names to runtime functions.

## How Forge Works

1. Forge loads `.env`, checks the required Groq settings, and locates the Git worktree containing the current directory.
2. For a user prompt, the agent builds a request containing the system prompt, conversation history, repository instructions, selected repository files, and any activated skills.
3. Forge sends the messages and registered tool schemas to the configured Groq model with `tool_choice: "auto"`.
4. If the model returns tool calls, Forge parses each argument payload as JSON, checks the tool name and allowed argument keys/types, and dispatches through the executor. Tool results are added to the conversation and sent back to the model in the next request.
5. The loop ends when the model returns a text response without tool calls. A maximum of ten tool-call rounds is enforced per user request.
6. For a planned request, tool outcomes update task status and the checkpoint file. Failures can add a recovery task; Forge does not automatically replay prior operations.

The LLM service classifies provider failures into application errors such as authentication, rate limit, timeout, connection, and invalid-request errors. Tool failures are returned to the model as tool results so it can respond or attempt recovery.

### Repository context construction

Forge first lists repository paths without reading their contents. It then selects paths explicitly mentioned in the prompt or whose names match task keyword groups (for example, testing, API, or database terms). It reads those candidates, follows recognized relative `import`/`export` paths one step, and ranks files before including them under the file token budget. This is a heuristic selector, not semantic search or a complete dependency graph.

The current conversation is process-local. If its estimated size exceeds the conversation budget, older conversational messages are compacted into a local summary while system messages and recent messages are retained. Token counts use a character-based approximation (`ceil(characters / 4)`), not the model tokenizer. The full request is checked against a 32,768-token estimated ceiling.

## Tech Stack

- TypeScript with Node.js ES modules
- Node.js built-ins for terminal input, filesystem access, and child processes
- Groq SDK for chat completions and tool calling
- `dotenv` for `.env` loading
- `pnpm` for package management
- `tsx` for development execution
- Vitest for tests

## Project Structure

```text
src/
  agents/       Agent loop, conversation, context, planning, skills, checkpoints, metrics
  cli/          Interactive input, slash commands, terminal output
  config/       Environment and Groq client configuration
  errors/       Context and LLM error types
  prompts/      System instructions
  repository/   Git root discovery and active repository state
  services/     Groq chat completion integration
  tools/        Tool schemas, executor, path guards, and implementations
  __tests__/    Vitest coverage for agents, CLI, services, and tools
skills/         Bundled Markdown skill instructions
.env.example    Required environment variable names and sample model
```

## Prerequisites

- Node.js (current LTS recommended)
- pnpm (the package declares `pnpm@12.11.2`)
- A Git worktree; Forge must be launched from inside it
- A Groq API key and a model name available to that account

## Installation

Clone the repository, then install dependencies and configure the environment:

```sh
pnpm install
cp .env.example .env
```

Set the values described below in `.env`, change into the Git repository you want Forge to work on, and launch the development CLI:

```sh
pnpm dev
```

To build and start the compiled application:

```sh
pnpm build
pnpm start
```

## Environment Configuration

Forge requires these variables:

| Variable | Purpose | Example |
| --- | --- | --- |
| `GROQ_AI_API_KEY` | API key used by the Groq SDK | `your_api_key` |
| `GROQ_AI_MODEL_NAME` | Model identifier sent with chat completion requests | `openai/gpt-oss-20b` |

`.env.example` contains placeholders. Keep the real `.env` private. Forge's file tools block environment and credential paths, but command execution is not an operating-system sandbox; see [Safety and Permissions](#safety-and-permissions).

## Usage and CLI Commands

Start Forge inside the Git worktree you want to work on. Enter a natural-language prompt at the `>` prompt, for example:

```text
Find the code that validates user input and explain the current behavior.
```

Slash commands are handled locally by the CLI:

| Command | Behavior |
| --- | --- |
| `/help` | Lists available CLI commands. |
| `/version` | Displays the current working version (`v1.0.0`). |
| `/reset` | Clears in-memory conversation history. |
| `/skills` | Lists bundled and discovered skill names. |
| `/checkpoint` | Displays the saved plan and operation records. |
| `/resume` | Displays pending work and warns that recorded operations will not be replayed. |
| `/exit` | Exits Forge. |

Conversation history lasts only for the current process unless cleared with `/reset`. Checkpoints are separate and are stored in the repository's `.forge/` directory when planning is active.

## Available Tools

| Tool | Purpose |
| --- | --- |
| `list_files` | List a repository directory; supports recursive traversal. |
| `read_file` | Read a repository file as UTF-8 text. |
| `search_files` | Search file contents for exact text, with optional path, filename pattern, and case sensitivity. |
| `create_file` | Create a new file; refuses to overwrite an existing file. |
| `edit_file` | Replace exact text in an existing file; by default the text must occur exactly once. |
| `run_command` | Run an executable with a separate string argument array and return bounded stdout, stderr, and exit status. |

Tool schemas are sent to Groq from `src/tools/registry.ts`. The executor rejects unknown tools, malformed JSON, unexpected keys, and invalid argument types before calling an implementation. File paths are resolved against the discovered repository root.

## Skills System

Four bundled skills are available: `code-review`, `debugging`, `test-writing`, and `security-audit`. Forge activates them using task wording rules in `src/agents/skills.ts`; the user does not select a skill through a dedicated command. `/skills` lists the bundled names and any custom names it discovers.

Custom Markdown skill files can be placed in `.forge/skills/` inside the active repository. A custom skill is loaded when its name appears in the normalized task text. Missing optional custom files are ignored. The repository also contains the bundled Markdown sources in `skills/`.

## Planning and Task Management

Forge creates a lightweight plan for prompts that meet its multi-step heuristics (such as longer prompts or prompts signaling work across multiple areas). It either splits some prompts on commas, “and,” or “then,” or uses a default inspect/implement/check sequence. Tasks are ordered by dependencies and updated as tool calls succeed or fail. A failed operation can add a recovery task.

This plan is internal execution bookkeeping. It is not a user-editable workflow engine, and plan completion does not independently prove that a change is correct.

## Context Management

Context consists of the system prompt, repository root instructions, selected file contents, activated skill instructions, and conversation messages. The implementation defines an estimated maximum of 32,768 tokens, with nominal budgets for system text, repository information, conversation, files, and reserved space. The file selector prioritizes explicit paths and keyword matches and skips files that do not fit its file budget.

When conversation history grows beyond its budget, Forge locally summarizes older user/assistant text and retains recent messages. These estimates are approximate and do not account precisely for provider-specific tokenization or every request field. Very large current prompts or context can still produce a context limit error.

## Safety and Permissions

- File tools are repository-rooted and reject paths that resolve outside the worktree, including symlink escapes.
- Recursive listing and search omit symlinks, common generated/dependency directories (`node_modules`, `.git`, and `dist`), and paths matching sensitive credential patterns. Direct file access also checks sensitive path names.
- Command execution requires an executable name plus an argument array and uses `execFile` with `shell: false`, a 30-second timeout, and output limits. Some conventional secret-like environment variables are filtered from the child process.
- A set of command names and patterns associated with destructive operations, Git reset/clean/restore, and package dependency changes triggers an interactive `[y/N]` approval. Credential-like path arguments are blocked.

These are runtime checks and heuristics, not a complete sandbox. An approved executable, interpreter, package script, or other program may read or change data outside the repository or cause other side effects. Environment-name filtering cannot detect every secret. Use operating-system isolation for higher-risk environments and review approval prompts carefully.

## Checkpoints and Recovery

When a plan is active, Forge writes a versioned `.forge/checkpoint.json` with the plan, timestamp, and completed/failed operation IDs. Writes use a temporary file followed by rename. Tool arguments and command output are not stored in the checkpoint. The checkpoint is local to the repository and is not a conversation transcript.

`/checkpoint` and `/resume` display task states and operation IDs. `/resume` is inspection-guided: Forge does not replay previous operations because a command may have completed before the process was interrupted. Review the repository and pending tasks, then ask Forge to continue as appropriate.

## Execution Metrics and Observability

After each completed prompt, the CLI reports elapsed time, LLM request count, tool-call rounds, tool-call count, estimated input tokens, provider token usage when returned by Groq, and the number of recorded errors. Provider usage can be unavailable; Forge does not calculate API cost.

The logger emits JSON event records for agent and tool lifecycle events. It records metadata such as event type, tool name, duration, and counts, while intentionally omitting prompts, tool arguments, tool results, and error messages.

## Testing

Run the deterministic Vitest suite with:

```sh
pnpm test
```

The tests cover agent execution, context and file selection, planning and skills, checkpoints, tool argument validation, repository path checks, file tools, command behavior, CLI checkpoint display, and Groq usage capture. The tests mock provider/command interactions where appropriate; there is no configured live-provider integration suite.

Type-check and compile with:

```sh
pnpm typecheck
pnpm build
```

## Configuration

The current application configuration is intentionally small:

- Provider credentials and model: `GROQ_AI_API_KEY`, `GROQ_AI_MODEL_NAME`.
- Context token ceiling and nominal budgets: constants in `src/agents/context.type.ts`.
- Command timeout and output limits: constants in `src/tools/run-command.ts`.
- Skill activation patterns and bundled names: `src/agents/skills.ts`.

There is no separate user-facing configuration file or CLI flag system currently implemented.

## Limitations

- Forge requires a Groq API key and network access to the provider for model requests.
- Context ranking is based on path names and a limited relative-import resolver; it can miss relevant files or include imperfect matches.
- Token accounting is approximate; the hard context check is not a guarantee that the provider will accept every request.
- Conversation history is in memory and does not persist across process restarts.
- Checkpoints support inspection and manual continuation, not automatic replay.
- Command risk detection uses patterns and is not a security boundary or full sandbox.
- There is no configured lint script or live Groq integration test suite.

## Roadmap

This repository does not currently publish a formal roadmap. The implemented scope and current constraints are described above; proposed changes can be discussed through repository issues or pull requests.

## Contributing

Contributions are welcome. Before opening a change, review the relevant tool and agent boundaries, make focused changes, and run the checks that apply:

```sh
pnpm test
pnpm typecheck
pnpm build
```

Please keep documentation aligned with actual behavior, especially for command execution and security claims. Tests should avoid requiring a live Groq request where a mock can cover the behavior.

## License

Forge is distributed under the [MIT License](LICENSE).
