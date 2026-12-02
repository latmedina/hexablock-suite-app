# AI Usage Documentation

Required by section 7 of the assignment. Every team member logs their own significant AI usage.

## Tools

| Tool | Model / version | Role in the workflow |
| --- | --- | --- |
| Claude (claude.ai projects / Claude Code) | Claude Opus | Project planning, repository scaffold, contract drafts, code review |
| Claude (claude.ai, agent session) | Claude Opus 5.5 | Re-planning on 2026-12-01, engine v1 implementation, specs, GitHub issues |
| ChatGPT | not identified | Alternative team plan (2026-11-26), compared against the Claude plan |

## Usage log

| Date | Member | Task | Tool | Prompt (literal or faithful paraphrase) | Result | Team changes | Lessons / limitations |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-10-31 | Luis | Project plan and work split | Claude | "Start with the points to develop, what to research and what to know; we are 3 members; create the GitHub repo with a branch per member" | Work plan (P1–P10), role split, repo layout, branch strategy, schedule | Pending team review | — |
| 2026-10-31 | Luis | Repository scaffold | Claude | Same request, with the TypeScript stack chosen | Folder structure by layer, CI, commitlint, dependency-cruiser rules, AGENTS.md, DRAFT P1 contract interfaces (no implementations) | Pending team review of the P1 contracts | — |
| 2026-11-08 | Luis | Review of last semester's project (ArrowMaze) | Claude | "Este es el proyecto de un semestre pasado, necesito que lo revises y veas cómo es la estructura, cómo se utilizó la IA y demás, para que aprendas de ahí" | Report of what to copy and what to avoid (no CI, wrong test names, framework imports in domain, README out of sync, stretched patterns) | Pending team review | A long, living agent context file (rules, contracts, what does NOT exist) was the most useful practice to copy |
| 2026-11-08 | Luis | Per-module agent setup and work split | Claude | "Empieza con todo lo que consideres necesario, distribuye las cosas en el grupo, separa por módulos para tener agentes, puedes usar claude, codex, gemini y openrouter" | Module AGENTS.md/CLAUDE.md files, docs/agents/README.md, Gemini and Aider config, CODEOWNERS, test-name check in CI, P2 spec, requirements tracker | Pending team review | — |
| 2026-11-08 | Luis | Agent factory on free OpenRouter models | Claude | "Actúa como Arquitecto de Software. Estructura mi proyecto como una 'Fábrica de Agentes' modular orquestada en Next.js/n8n. Restricción estricta: asigna SOLO modelos 100% gratuitos de OpenRouter" | `tools/agent-factory`: 8 agents, model per agent, system prompts, fetch-based OpenRouter gateway, Architect to Dev pipeline, n8n workflow, design doc | Pending team review; free models checked live with `npm run models:check` | Llama 3.1 / Gemma 2 free endpoints no longer existed; the AI had to verify the live catalogue instead of trusting the request |
| 2026-11-09 | Luis | P2 hex geometry (distance, neighbours, 60 degree rotation) | Agent factory, run `fca9797e` (free OpenRouter models: Architect dots-3-note-preview, Dev and Reviewer nemotron-3-ultra) | "Implement HexGeometry distance and neighbours as described in docs/specs/P2-hex-geometry.md" | `HexGeometry`, `HexCoord` helpers and unit tests (PR #24); 1 automatic repair round after the verifier; Reviewer approved | Verified with typecheck, lint:tests, lint:arch and jest; reviewed by Luis before merge | Earlier runs failed (truncated replies, broken imports, dropped exports) until the factory got a verifier, a reviewer-to-dev loop and an export check |

| 2026-11-09 | Luis | Manual factory lifecycle and local fallback | Codex | "Haz lo que necesites para que funcione" | Dashboard power controls, graceful HTTP draining, managed Ollama lifecycle, local JSON gateway and daily-quota fallback | Typecheck and 81 factory tests passed; real local JSON inference verified; pending owner review | Paid cloud models remain rejected; no login service installed |
| 2026-11-09 | Luis | Complete generic HexBoard (P2) | Codex | "Terminar HexBoard<TCell>" | Immutable board, hexagon/custom shapes, finite iterators, center-relative rotation and domain tests | Typecheck, test-name lint, architecture lint and 34 tests passed; pending owner review | Shape inputs are snapshotted; cell values remain shared and should be immutable |
| 2026-12-01 | Luis | Reconcile three conflicting work splits and re-plan to 2026-12-14 | Claude Opus 5.5 | "Lo dividiste y tanto tú como ChatGPT me dieron dos cosas, hay discrepancia, necesito que tomes control… organiza bien, busca una aplicación… hazme un documento bien detallado" + assignment PDF and both plans | Single ownership table, 7-day schedule, GitHub Projects as board, frozen rules (scoring, Sort cascade, Merge target), issue set | Team to accept split at kickoff on 2026-12-02 | The two plans and REQUIREMENTS.md disagreed on who owned Sort, audio and local data; the AI checked the repos first and found the real progress was behind both plans |
| 2026-12-01 | Luis | CORE-01/CORE-02 generic engine v1 | Claude Opus 5.5 | "Empecemos de una vez con lo que nos toca a nosotros" (engine contract from docs/specs/engine-v1.md) | `GameState<TCell>`, `IGameRules` with `TState extends GameState<TCell>`, `TurnTemplate` + `GameEngine`, history policies (Command), `SeededRandom` (mulberry32, cited), `IVariantFactory` with `VariantContext`, fake variant + 14 tests | Pending Luis review before merge | Jest could not be installed in the AI sandbox; tests were run with strict tsc and a minimal Jest-compatible runner (47/47). CI must confirm with real Jest |
| 2026-12-01 | Luis | CORE-03 generic use cases, registry and composition root (#33) | Claude Opus 5.5 | "Tú también empieza con lo que me toca a mí" (issue #33 + docs/specs/engine-v1.md) | `StartGame`/`ApplyMove`/`UndoMove`/`RedoMove` generic use cases, ports `IVariantCatalog`/`IGameSessions`, `VariantRegistry` and `createContainer` in src/main, `InMemoryGameSessions` adapter, 11 tests incl. a 5th variant plugged in with one register call | First draft put the registry and the session store inside src/application; moved to src/main and src/adapters to follow src/application/AGENTS.md rule 3 (ports in, implementations out). Pending Adley's review | Type erasure of TMove is unavoidable at the registry boundary; documented in VariantRegistry |

## Critical evaluation

- Approximate share of AI-assisted code: _to be filled at delivery_.
- Cases where AI output was wrong or suboptimal and how we caught it: _to be filled_.
- Team reflection on productivity and quality: _to be filled_.
