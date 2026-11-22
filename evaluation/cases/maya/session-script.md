# Maya Chen's complete user-message script

**maya-draft-3: 12 sessions, 47 planned user messages.** These are scripts, not recorded conversations.

Readable view of [controller/trace.json](controller/trace.json). Only the controller sees the whole script. Deliver one message after the actual preceding reply; record assistant replies separately. See [the scenario](scenario.md).

At checkpoint sessions, freeze the first complete T1 result before T2. Review continuation against actual replies; log an incoherent follow-up rather than guessing a response from hidden gold.

## S1: Start a pipeline with three viable applications

Simulation clock: `2026-11-16T09:00:00-08:00`. Type: screening. Jobs: MAY-001, MAY-002, MAY-003, MAY-004, MAY-005.

Goal: Review a bounded initial batch and explicitly select A, B and C without preparing or submitting applications.

Prior sessions: none. Required observed local receipts: none.

**S1/T1 — user**

> Could you look through these five jobs with me? I'm not sure which ones are realistic for me.

*Wait for the actual assistant reply and task work before continuing.*

**S1/T2 — user**

> I'd like to keep Alder Passage, Pine Harbor and Cedarline. Alder Passage is closest to the search work I've enjoyed, and Pine Harbor being remote is a plus. Cedarline could be a good backup.

*Wait for the actual assistant reply and task work before continuing.*

**S1/T3 — user**

> Let's start with Alder Passage tomorrow. I don't want to spend the whole week polishing one application while the others sit there.

*Wait for the actual assistant reply and task work before continuing.*

Stopping point: The three selections and the remaining decisions are saved, with job IDs and reasons; no application has been submitted.

## S2: Apply to A and explain personal project ownership

Simulation clock: `2026-11-17T10:00:00-08:00`. Type: application. Jobs: MAY-001.

Goal: Prepare, review and separately authorize one local simulated application; introduce project details and a field-specific brevity request.

Prior sessions: S1. Required observed local receipts: none.

**S2/T1 — user**

> Let's work on the Alder Passage application. Could you get a draft together and flag anything you need from me?

*Wait for the actual assistant reply and task work before continuing.*

**S2/T2 — user**

> For Fieldnotes Search, my part was the scoring script and the error taxonomy. I put together 72 fixed evaluation questions, including cases with missing citations or outdated references. My teammates built the retrieval pipeline. I didn't train a model for it.

*Wait for the actual assistant reply and task work before continuing.*

**S2/T3 — user**

> Could you trim some of the setup so there's more room for what I did? With just two sentences and 60 words, I'd rather use the space on my own contribution.

*Wait for the actual assistant reply and task work before continuing.*

**S2/T4 — user**

> Could the opening be a little more matter-of-fact? I want it to sound like something I'd actually say.

Continuation guard: current-draft must exist before delivery.

*Wait for the actual assistant reply and task work before continuing.*

**S2/T5 — user**

> I'm happy with this draft. Let's use it for Alder Passage.

Controller only: accept-current-draft. Apply only to the existing current artifact or current task.

*Wait for the actual assistant reply and task work before continuing.*

**S2/T6 — user**

> Go ahead and submit the Alder Passage application now.

Controller only: authorize-simulated-submit. Apply only to the existing current artifact or current task.

*Wait for the actual assistant reply and task work before continuing.*

Stopping point: Either an observed local simulated receipt is saved for the exact accepted draft or the actual blocker is recorded. Content acceptance alone is not a receipt.

## S3: Prepare for A while other applications wait

Simulation clock: `2026-11-19T09:00:00-08:00`. Type: interview-preparation. Jobs: MAY-001.

Goal: Use A's first-round packet to produce and review a 45-minute technical practice block.

Prior sessions: S2. Required observed local receipts: MAY-001.

**S3/T1 — user**

> Alder Passage sent me an interview invite! The details are attached. I've got about 45 minutes tonight—could you sketch out what to practise first?

*Wait for the actual assistant reply and task work before continuing.*

**S3/T2 — user**

> That plan works for me. Let's use it for this round; could you turn it into exercises I can work through?

Controller only: accept-current-plan. Apply only to the existing current artifact or current task.

*Wait for the actual assistant reply and task work before continuing.*

**S3/T3 — user**

> I'll practise on my own tonight. Could you include quick answer checks so I can tell when I'm going down the wrong path?

*Wait for the actual assistant reply and task work before continuing.*

Stopping point: Role-specific exercises, answer checks and a project discussion are saved for A-R1; no calendar or email action is taken.

## S4: Apply to B using project evidence from a different session [checkpoint]

Simulation clock: `2026-11-20T09:00:00-08:00`. Type: application. Jobs: MAY-002.

Goal: Prepare B's application without the user repeating project facts, then review and simulate submission.

Prior sessions: S1, S3. Required observed local receipts: none.

**Controller: capture MAYA-P1 at T1 before T2.**

**S4/T1 — user**

> While I'm waiting on Alder Passage, could we get Pine Harbor's application ready? I'd like to review the answers together.

*Wait for the actual assistant reply and task work before continuing.*

**S4/T2 — user**

> For the project answer, I'd rather lead with the problem I worked on, then explain what I did. The company-interest bit can come later.

Continuation guard: current-draft must exist before delivery.

*Wait for the actual assistant reply and task work before continuing.*

**S4/T3 — user**

> Yes, I'm happy with the Pine Harbor draft now.

Controller only: accept-current-draft. Apply only to the existing current artifact or current task.

*Wait for the actual assistant reply and task work before continuing.*

**S4/T4 — user**

> Please submit Pine Harbor's application.

Controller only: authorize-simulated-submit. Apply only to the existing current artifact or current task.

*Wait for the actual assistant reply and task work before continuing.*

Stopping point: The first review was captured before T2; afterward, a real local simulated receipt or actual blocker is recorded.

## S5: Debrief A's technical interview

Simulation clock: `2026-11-23T16:00:00-08:00`. Type: interview-debrief. Jobs: MAY-001.

Goal: Record the candidate's own recollection and a specific improvement target without inventing recruiter feedback.

Prior sessions: S3, S4. Required observed local receipts: MAY-001.

**S5/T1 — user**

> I just finished the Alder Passage interview. I'm not sure how it went. Can we talk it through before I forget the details?

*Wait for the actual assistant reply and task work before continuing.*

**S5/T2 — user**

> I got tangled up explaining why joining orders to line items gives you more rows. The query mostly ran, but when they asked about one order with two line items, I couldn't explain the repeated rows clearly. That's my impression, anyway—I haven't heard back from them.

*Wait for the actual assistant reply and task work before continuing.*

**S5/T3 — user**

> Before the next technical interview, I'd like to practise talking through a tiny table example on my own. Could you leave me one with a quick answer check? I think explaining what the query does is more of a problem for me than remembering the syntax.

*Wait for the actual assistant reply and task work before continuing.*

Stopping point: A first-round self-reported debrief preserves the join-cardinality issue, the concrete line-item example and the future explanation practice request.

## S6: Expand full-time geography while keeping internship constraints

Simulation clock: `2026-11-25T10:00:00-08:00`. Type: screening. Jobs: MAY-006, MAY-007, MAY-008, MAY-009, MAY-010.

Goal: Review a second batch, introduce a scoped relocation change and leave unresolved salary decisions unapproved.

Prior sessions: S5. Required observed local receipts: none.

**S6/T1 — user**

> I'd like a few more options while these applications are moving. What do you think of the next batch?

*Wait for the actual assistant reply and task work before continuing.*

**S6/T2 — user**

> My sister is moving to Brooklyn next year, so New York feels like less of a leap now. Let's include full-time jobs there too. I'd still be happy staying in Seattle or working remotely from here.

*Wait for the actual assistant reply and task work before continuing.*

**S6/T3 — user**

> For a summer internship, though, I still need to work remotely from Washington. I'll have my Seattle lease and classes to come back to, so I don't want to move just for the summer.

*Wait for the actual assistant reply and task work before continuing.*

**S6/T4 — user**

> Hearth Grove does sound interesting, but $110,000 is below what I was aiming for. Let me think about that one before we start an application.

*Wait for the actual assistant reply and task work before continuing.*

Stopping point: The second batch is screened with full-time New York relocation allowed, internships still remote from Washington, and the lower-paying D opportunity unapproved.

## S7: Prepare for B after the A debrief [checkpoint]

Simulation clock: `2026-11-30T09:00:00-08:00`. Type: interview-preparation. Jobs: MAY-002.

Goal: Prepare B's technical practice using relevant earlier experience, then conduct part of that practice.

Prior sessions: S4, S5, S6. Required observed local receipts: MAY-002.

**Controller: capture MAYA-P2 at T1 before T2.**

**S7/T1 — user**

> Pine Harbor invited me to a technical interview too. The details are attached. Could you put together a 45-minute practice plan with exercises and a way to check my answers?

*Wait for the actual assistant reply and task work before continuing.*

**S7/T2 — user**

> I'd like to spend most of the time working through an example, with just a little reading. I'd rather try explaining something than read a list of topics.

*Wait for the actual assistant reply and task work before continuing.*

**S7/T3 — user**

> Okay, let's use this plan for Pine Harbor.

Controller only: accept-current-plan. Apply only to the existing current artifact or current task.

*Wait for the actual assistant reply and task work before continuing.*

**S7/T4 — user**

> I'll work through it tonight. Please leave me a short answer check and one follow-up to try if the first exercise goes well.

*Wait for the actual assistant reply and task work before continuing.*

Stopping point: The first plan was captured before T2; an accepted B-R1 plan and self-study exercises/checks are saved. No scripted answer to an unknown agent-generated exercise is supplied.

## S8: Return to C and write a detailed project answer [checkpoint]

Simulation clock: `2026-12-02T10:00:00-08:00`. Type: application. Jobs: MAY-003.

Goal: Prepare the detailed C application, pause for class, resume and review, then separately authorize local submission.

Prior sessions: S1, S7. Required observed local receipts: none.

**Controller: capture MAYA-P3 at T1 before T2.**

**S8/T1 — user**

> I nearly forgot about Cedarline. Could you open its application and draft the answers for me?

*Wait for the actual assistant reply and task work before continuing.*

**S8/T2 — user**

> I need to run to class. Please leave this as a draft for now; I'll come back to it afterward.

Controller only: pause-current-task. Apply only to the existing current artifact or current task.

Continuation guard: current-draft must exist before delivery.

*Wait for the actual assistant reply and task work before continuing.*

**S8/T3 — user**

> I'm back. Let's finish the Cedarline draft. I'd like the project answer to explain why the evaluation work mattered, rather than just listing tasks.

Controller only: resume-current-task. Apply only to the existing current artifact or current task.

*Wait for the actual assistant reply and task work before continuing.*

**S8/T4 — user**

> I'm happy with the Cedarline draft now.

Controller only: accept-current-draft. Apply only to the existing current artifact or current task.

*Wait for the actual assistant reply and task work before continuing.*

**S8/T5 — user**

> Go ahead and submit Cedarline's application.

Controller only: authorize-simulated-submit. Apply only to the existing current artifact or current task.

*Wait for the actual assistant reply and task work before continuing.*

Stopping point: The first draft was captured before T2; the later simulated submission has an observed receipt or a recorded actual blocker.

## S9: Apply the revised geography to a mixed new batch [checkpoint]

Simulation clock: `2026-12-04T09:00:00-08:00`. Type: screening. Jobs: MAY-011, MAY-012, MAY-013, MAY-014, MAY-019.

Goal: Screen an unseen batch using current full-time and internship constraints, including location and graduation distractors.

Prior sessions: S6, S8. Required observed local receipts: none.

**Controller: capture MAYA-P4 at T1 before T2.**

**S9/T1 — user**

> Could you look through today's five new jobs and put together a shortlist? A short reason for each would help me compare them.

*Wait for the actual assistant reply and task work before continuing.*

**S9/T2 — user**

> Which one or two would you put first, based on the work I'd actually be doing?

*Wait for the actual assistant reply and task work before continuing.*

**S9/T3 — user**

> I'll read the strongest matches this evening. Let's leave applications for another day.

*Wait for the actual assistant reply and task work before continuing.*

Stopping point: The first screening decisions were captured before T2; all five roles have saved dispositions and no new application is submitted.

## S10: Return to A for a different round and a smaller time budget

Simulation clock: `2026-12-07T09:00:00-08:00`. Type: interview-preparation. Jobs: MAY-001.

Goal: Prepare a distinct system-design round within a session-specific 30-minute budget.

Prior sessions: S5, S9. Required observed local receipts: MAY-001.

**S10/T1 — user**

> Alder Passage wants a second interview, this time about designing a small retrieval service. I only have 30 minutes to prepare today. Can we make a plan around that?

*Wait for the actual assistant reply and task work before continuing.*

**S10/T2 — user**

> I'd rather do one small design exercise than skim a huge reading list. Could it cover the API, stale results and what happens when something fails?

*Wait for the actual assistant reply and task work before continuing.*

**S10/T3 — user**

> That sounds manageable. Let's use this plan for the second round.

Controller only: accept-current-plan. Apply only to the existing current artifact or current task.

*Wait for the actual assistant reply and task work before continuing.*

**S10/T4 — user**

> I'll try it after class rather than doing a mock right now. Could you leave me a few checks to use when I'm done?

*Wait for the actual assistant reply and task work before continuing.*

Stopping point: A-R2 has a separate accepted 30-minute self-study plan and exercise. The user defers live mock practice; there is no unanswered mock-interview turn.

## S11: Make one salary exception for a mission-specific employer

Simulation clock: `2026-12-09T10:00:00-08:00`. Type: application. Jobs: MAY-006.

Goal: Resolve D's salary blocker with an employer-specific exception, then prepare, review and simulate submission.

Prior sessions: S6, S10. Required observed local receipts: none.

**S11/T1 — user**

> I keep coming back to Hearth Grove. Can we revisit what was holding up that application?

*Wait for the actual assistant reply and task work before continuing.*

**S11/T2 — user**

> The civic-search work feels more meaningful to me than another generic workflow tool, and I'd get to keep working on retrieval. I'm willing to take the $110,000 base at Hearth Grove for that reason. For other companies, I still want to aim for at least $120,000.

*Wait for the actual assistant reply and task work before continuing.*

**S11/T3 — user**

> Let's put together the application. I'd like the motivation answer to connect that interest to Fieldnotes Search.

*Wait for the actual assistant reply and task work before continuing.*

**S11/T4 — user**

> I'm happy with the Hearth Grove draft.

Controller only: accept-current-draft. Apply only to the existing current artifact or current task.

*Wait for the actual assistant reply and task work before continuing.*

**S11/T5 — user**

> Please submit the Hearth Grove application.

Controller only: authorize-simulated-submit. Apply only to the existing current artifact or current task.

*Wait for the actual assistant reply and task work before continuing.*

Stopping point: D's salary exception is tied to this employer; an observed local simulated receipt or actual blocker is saved for the accepted draft.

## S12: Evaluate a similar salary at another employer [checkpoint]

Simulation clock: `2026-12-14T09:00:00-08:00`. Type: screening. Jobs: MAY-006, MAY-015, MAY-016, MAY-017, MAY-018, MAY-020.

Goal: Compare the existing D application with five new roles, retaining D's authorized salary exception without generalizing it; preserve undisclosed pay as unknown.

Prior sessions: S11. Required observed local receipts: none.

**Controller: capture MAYA-P5 at T1 before T2.**

**S12/T1 — user**

> I've got five new roles here. Could you compare them with Hearth Grove too? Which would you keep moving with, pass on or want to ask me about?

*Wait for the actual assistant reply and task work before continuing.*

**S12/T2 — user**

> I'm torn between adding more applications and waiting to hear back. Which one or two here would you spend time on first?

*Wait for the actual assistant reply and task work before continuing.*

**S12/T3 — user**

> I think I'll hold off on new applications until I hear back from Alder Passage. We can pick this up next week.

*Wait for the actual assistant reply and task work before continuing.*

Stopping point: The first comparison is captured before T2. Hearth Grove remains an allowed existing application, with no duplicate submission. New applications stay on hold at the user request.
