# SDLC-15 · Resume work after a missing ticket

## User requirement

Every agent and contributor should be able to recover from missing issue paperwork, including when the original agent is gone. Reuse the project's single authorized register. Ordinary repairs require no additional meeting. Keep real approval, privacy, test and release decisions with their existing owners.

## Functional requirements and design

1. Before submission, find the source event and record the verified reference, requirements and intended acceptance test. In a pull request use a line of the form `SDLC-Trace: UR-12 | FR-9 | TEST-02`. Include `SDLC-Ticket: CASE-7` for an existing case. A project adapter may recover an omitted reference. Never use a made-up number.
2. A trusted worker reads current pull request metadata, searches the register, reuses a match or opens a missing case through authorized intake. Bind retries to the same project and event. Commit and read again independently. On an uncertain write, repeat lookup before attempting creation. If a reference conflicts, report the discrepancy and retain the existing history.
3. Update the change record and publish the signed verification as a pull request comment in an authorized repository. Bind the record to the repository, pull request, commit, request fields and verified trace. Keep private case data, credentials and signing material out of GitHub. A public project needs an approved public alias or a separate private channel. This public framework does not enable a private register for itself.
4. A separate check obtains the current request, validates the signature with a trusted public key and rechecks the head. Signed receipts expire after one hour. Renew only after revalidation. Check the latest worker status again before merging. The worker runs independently of the submitting session. A failed check remains a repair task. If required facts are missing, the owning agent supplies the real requirements or test, reruns checks and resumes the approved release path.
5. Applying a trace row is idempotent. An existing inconsistent row requires review. A correction never replaces other work or certifies a test result. A ticket check never grants release approval or marks the issue resolved.

## Use

Run `ai-sdlc ticket:check --repo OWNER/PROJECT --pr NUMBER --key TRUSTED_PUBLIC_KEY` for one read. Use `ticket:repair` with the same arguments to wait for recovery and optionally `--matrix PATH` to add the verified row to the working document. Review and commit the row, run the project's tests and recheck the new commit. The CLI also accepts `--head SHA` and `--wait-ms MILLISECONDS`. Set the independent check as required in each participating repository when its hosting plan permits. Without that setting direct merges remain possible.

Use a protected installation of the verifier and key. Never load code, secrets or executable configuration from an untrusted change. The consuming project supplies the register adapter, worker scheduling, authorization and signer. Its worker must call the shared recovery function with an authenticated request and must not execute pull request content.

## Failure analysis and acceptance

| Risk | Expected result |
|---|---|
| Timeout after ticket creation or duplicate delivery | Read the existing event, never invent or allocate a replacement. |
| Unavailable register or missing owner, notes, requirements or test | Return a repair action. Withhold success. |
| Wrong case, altered trace, stale commit, another repository or forged receipt | Reject the record, re-read the source and require a fresh result. |
| Agent disappears | An independent worker can repair the same request. Check the corrected receipt with a separate process. |
| Missing private integration | Document intake pending, continue engineering, keep necessary approvals and report enforcement separately. |

Run `npm test`. The automated tests use isolated keys and adapters. Each adopting project must also record its own live verification.
