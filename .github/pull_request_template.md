## Task

S-xxx: <task name>
Closes #<issue>

## What changed

-

## Eval

```
EVAL_SCORE=
```

## Screenshot (UI PRs)

<!-- 390 px wide and desktop. Delete this section for non-UI PRs. -->

## Checklist

- [ ] Meets every acceptance criterion in specs/S-xxx.md
- [ ] Adds nothing the spec didn't ask for, and there is no simpler way
- [ ] Tests or eval cases cover the new behaviour
- [ ] No hardcoded secrets, keys or URLs that should be config
- [ ] Under about 400 changed lines (lockfile excluded), else split
- [ ] Diff stays inside the spec's "Files allowed"
- [ ] `pnpm typecheck && pnpm lint && pnpm test && pnpm eval` pass locally
