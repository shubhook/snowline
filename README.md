# Snowline

Go / no-go and stuck-in-snow copilot for the Manali to Sissu road via Atal Tunnel. AWS Winter hackathon (WeMakeDevs), Dec 17-20, 2026.

- [PRD.md](PRD.md): the user, the Dec 4 jam, the demo
- [ARCHITECTURE.md](ARCHITECTURE.md): data flow, tables, fuse agent JSON, API contract
- [AGENTS.md](AGENTS.md): rules, stack, layout, commands
- [specs/](specs/): one task spec per PR
- [eval/golden-dec4-6.json](eval/golden-dec4-6.json): the benchmark
- [docs/](docs/): build plan and data sources (reference)

```sh
pnpm install
pnpm dev     # http://localhost:3000, mock API
pnpm typecheck && pnpm lint && pnpm test && pnpm eval
```

S-401 replaces this README before submission.
