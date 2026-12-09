# Applications Domain Context

Terms used by the [application workflow](docs/workflow-contract.md).

## Application

One candidate’s attempt to obtain one role. Job directions come from the candidate’s search preferences. Each prepared application binds to a specific approved resume. See [job directions and resume profiles](docs/job-directions.md).

## Batch

A bounded working set of Applications for one quiet execution window. A Batch coordinates shared preflight, consolidated review, submission closeout, and status refresh while execution remains serial per Application. One parked or failed Application does not silently change or block valid siblings unless a shared Canonical Input is invalid.

## Canonical Input

The selected workspace’s confirmed facts, search preferences, and approved resume manifest. The [candidate input guide](docs/candidate-inputs.md) describes how to resolve current and older layouts.

## Review Snapshot

An immutable identity for the complete observed state of one Application at a review boundary: URL, role, category, visible CV, answers and generated text, unresolved decisions, consent, validation, authentication, session, and submit readiness. A changed value or lost live state requires a replacement Review Snapshot.

## Website Approval

The decision recorded in the localhost review website for one exact Application and Review Snapshot after the user has viewed its detail, resolved required questions, and verified the fixed CV. Website Approval is snapshot-bound, non-transferable and one-time when consumed. Explicit chat acceptance is a separate valid authorization source under the workflow contract; it must never be recorded as a fabricated website event.

## Submission Evidence

The timestamped observation of a Submit attempt and its immediate outcome for one Application, including the consumed Review Snapshot and authorization reference. It proves an attempt or observed ATS result; it is not itself proof that a confirmation email arrived.

## Confirmation

Evidence that the employer or ATS acknowledged an application, from an explicit official success page/dashboard or a matching receipt. Website and email evidence remain independent with actual observation/receipt times. Both internal submitted and confirmed render as Submitted. Missing email does not undo an observed official success.

## Protected Recruiting Update

An interview invitation, assessment, information request, rejection, offer, or other material recruiting message whose unread state must be preserved. Unambiguous sender, subject, and snippet evidence may support a sanctioned lifecycle update without opening the message; ambiguous evidence is surfaced without guessing.

## Friction

Meaningful rework, failure, intervention, lost state, or uncertainty. A Friction record contains only symptom, cause, resolution or blocker, and prevention or promotion. Routine clicks, retry noise, secrets, and raw page or email content are not Friction records.

## Status Ledger

The local, durable account of Application identity, lifecycle state, timestamps, evidence, and concise Friction. The selected workspace’s [opportunity record](docs/structure.md) holds this state; temporary drafts supply working answers and approval state. Persisted ledger data is recovery input, never proof of current live ATS state.
