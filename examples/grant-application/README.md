# Meridian Science Foundation — Grant Application Portal

A multi-section research fellowship portal powered by **W3C Declarative HTML Forms** (`experimental_enableDeclarativeForms` from `@thegreataxios/webmcp-core`).

## Declarative Forms

| Tool Name | Mode | Behavior |
|---|---|---|
| `fill_fellowship_application` | `toolautosubmit` | Populates Principal Investigator, Project Proposal, and Line-Item Budget fields, validates ORCID format and the $250,000 award ceiling, and returns structured draft readiness via `SubmitEvent.respondWith()`. |
| `submit_fellowship_application` | Manual submit (HITL) | Populates final institutional attestation fields and focuses the submit button; awaits manual confirmation by the human applicant (or cancellation via `AbortSignal`), then issues an `MSF-2026-...` dossier confirmation via `SubmitEvent.respondWith()`. |

Hidden fields (such as `csrf_token`) are automatically excluded from the synthesized JSON Schemas.

## Run locally

From the monorepo root:

```bash
bun install
bun run build
cd examples/grant-application
bun run dev
```

Opens at `http://localhost:43121`.

## Exercise from the browser console

```js
const tools = await document.modelContext.getTools();
const fill = tools.find((t) => t.name === "fill_fellowship_application");
await document.modelContext.executeTool(fill, {
  piName: "Dr. Elena Vance",
  orcid: "0000-0002-1825-0097",
  institution: "ETH Zurich",
  careerStage: "early_career",
  email: "e.vance@ethz.ch",
  projectTitle: "Stochastic Mesoscale Parameterization in Polar Oceans",
  discipline: "climate_physics",
  durationMonths: 24,
  abstract: "We formulate a structure-preserving stochastic closure for sub-grid eddy transport in coupled sea-ice ocean models, calibrated against autonomous float trajectories.",
  openDataCommitment: true,
  budgetPersonnel: 128000,
  budgetCompute: 42000,
  budgetEquipment: 24000,
  budgetTravel: 12000,
});
```
