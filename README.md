# Recovery Gate

"The rollback succeeded" and "the service has recovered" are not the same thing.

Recovery Gate checks the evidence after an incident fix and returns one of three verdicts:
`RESOLVED`, `NOT_RESOLVED` or `UNVERIFIED`. It is for on-call engineers and for anyone
building AI agents that act on production.

## Quick start

Needs Node 20 or newer. No dependencies.

    npm run demo                    # the control case and five traps
    npm test                        # tests
    node cli.js evidence.json       # exit 0 resolved, 1 not proven, 2 bad input
    python3 -m http.server 8000     # web demo at http://localhost:8000

## Rules

An incident is `RESOLVED` only when all of these hold:

1. There is an approval, and what ran matches its action, target and revision.
2. It ran before the approval expired and reported success.
3. Readings taken after the fix are current and complete.
4. Error rate, latency and traffic stay within policy for the whole window, without gaps.

`canExecute()` is a second check to call before running a fix. It refuses expired or used
approvals, moved targets and reruns after an unknown result.

## The five traps

| Trap | What happens | Expected |
|---|---|---|
| False success | Rollback succeeds, errors continue | NOT_RESOLVED |
| Silent metrics | Data stops arriving | UNVERIFIED |
| Quiet traffic | Requests drop, errors look fine | UNVERIFIED |
| Moved target | New deploy after approval | Refuse to run |
| Unknown result | Command times out | Do not rerun |

## Limits

This is a first version. It works on simulated or supplied JSON. It does not connect to a
cluster or monitoring system, does not authenticate approvers and does not execute anything.
The evidence you feed it must come from a source you trust.

## Next

Prometheus input, signed approvals, and running the traps against real incident agents.

## AI use

Built with help from Claude. The idea grew out of research done with IRYS Workbench and ChatGPT.

## Licence

MIT
