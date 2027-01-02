# Management SOP

Last updated: 2027-01-02

## What still has to pass

Carl is not the assistant's assistant. Agents discover tools and connectors,
read documentation, investigate permitted alternatives, and execute authorized
routine setup, troubleshooting, edits, and commands themselves. Never delegate
connector research or implementation-tool selection to the user. Ask only for an
essential user-owned decision or inaccessible authentication/consent, with the
specific reason. Investigate capabilities before declaring blockers and continue
independent authorized work without fabricating evidence.

Carl Weiss retired the process gates on 2026-11-14. A missing skill package, a
missing skill attestation, a stale LEQ or JouleWork score, a missing approval
record, and incomplete completion paperwork are warnings. They do not block a
commit, a merge, or a deploy.

Run the project test command. For this harness that is `npm test`. Do not skip
a test command and then treat the run as passed.

The skill lock in `jsm/official-skills.lock.json` is a historical record. It is
marked retired. Verifying it does not fail the run.

## Optional notes

Assess, Regress, Finish, and verify-completion can still write notes about the
change. Use them when they help. Do not treat a warning from those commands as
a reason to stop.

## Issue intake and handoff

Every issue belongs in the project's single authorized ticket register.
This applies to internal tests, beta reports, customer requests and monitoring.
The project identifies its durable register and access policy. Use the same
register through rollout. A test database can prove behavior but cannot issue a
real ticket. A source describes who reported the issue. Store the channel
and affected environment separately.

1. **Identify the report.** The coordinating agent checks the authorized
   register before delegating. Use the private source event reference and
   product to find an earlier submission. Append repeat observations to the
   existing ticket. Preserve separate reporters' privacy. Related reports
   can reference the same engineering change without sharing their contents.
2. **Obtain a number.** Use the register's existing intake route. Reuse its
   idempotency key on retry. If there is no deduplication support, designate
   one writer and recheck after a timeout before retrying. Read back the
   record and use the returned number. Keep one accountable owner and status
   there. Do not assign work or send customer messages without authority.
3. **Keep notes.** Record date, source, channel, impact, environment, build,
   expected and observed results, priority, owner, next action and open
   questions. Identify hypotheses and missing evidence. Restrict private
   evidence to authorized staff. Exclude secrets and personal data from
   shared artifacts.
4. **Pass the reference forward.** Carry it into the work contract and
   every agent handoff. Link ticket → user requirement → functional
   requirement → design → test → change → release evidence in the project
   traceability matrix. Use an approved private link when the ticket number
   cannot be shared. The engineering ledger and pull request hold evidence.
   Neither creates a separate customer status. A support answer without a
   code change needs its explanation and verification on the ticket.
5. **Verify and reconcile.** Append the result for each environment to the
   ticket. Distinguish simulations from device and production checks. Record
   remaining work, next owner and resolution evidence. A merge alone never
   closes a report. Reopen a recurrence under the existing reference.
6. **Handle unavailable intake.** Mark **intake pending** in the project's
   restricted work record with the source reference, finding, reason and
   next action. Continue authorized investigation and checks. On recovery
   reconcile each entry once, read back the assigned reference and update
   the matrix. Never create substitute numbers or expose private reports
   through a public issue. Tell the user when a reference is still pending.

During handoff, compare the work record and register. Report missing numbers,
unassigned reports and missing verification as outstanding. This operating
procedure adds no release gate or authority to change production systems.

## Recover a missing reference

For a project using SDLC-15, the submitting agent owns recovery through recheck and completion. Find or create the case through authorized intake, correct traceability, rerun the checks and continue the authorized release. An independent worker picks up abandoned requests. Use the installed `ai-sdlc ticket:repair` command, then `ai-sdlc ticket:check` on the final commit. Escalate unresolved evidence, access or a real approval decision. Never manufacture approval, assignment or test results. Retired score and paperwork gates remain retired.
