# Triage Labels

Track three independent groups on each triaged issue. Preserve labels outside these groups.

| Group        | Labels                                                          | Rule                                             |
| ------------ | --------------------------------------------------------------- | ------------------------------------------------ |
| Category     | `bug`, `enhancement`                                            | Choose one for a defect or a new capability.     |
| State        | `needs-triage`, `ready-for-agent`, `ready-for-human`, `wontfix` | Choose one for the current stage or disposition. |
| Pause reason | `needs-info`, `agent-blocked`                                   | Use at most one while work is paused.            |

| Outcome                                         | State             | Pause reason    |
| ----------------------------------------------- | ----------------- | --------------- |
| Triage in progress                              | `needs-triage`    | None            |
| Missing details, grilling or a product decision | `needs-triage`    | `needs-info`    |
| Technical failure during triage                 | `needs-triage`    | `agent-blocked` |
| Fully specified for autonomous implementation   | `ready-for-agent` | None            |
| Autonomous implementation stopped               | `ready-for-agent` | `agent-blocked` |
| Requires human implementation                   | `ready-for-human` | None            |
| Will not be actioned                            | `wontfix`         | None            |

Apply each transition in one `gh issue edit`, removing superseded labels. Clear both pause reasons when triage succeeds. Close a confirmed duplicate with `duplicate` in place of a state and remove any pause reason.

Rerun triage after answers arrive or a technical problem is fixed. To resume implementation, the maintainer removes `agent-blocked` and reruns `pnpm codex implement <NUMBER>`. An open dependency also prevents implementation, even without a pause label.
