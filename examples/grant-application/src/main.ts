import "./styles.css";
import {
  experimental_enableDeclarativeForms,
  installPolyfill,
  type DeclarativeSubmitEvent,
  type WebMCPToolActivatedEvent,
  type WebMCPToolCancelEvent,
} from "@thegreataxios/webmcp-core";
import {
  queryPortalElements,
  readAttestationValues,
  readDraftValues,
  renderFeedback,
  renderSchemaDrawer,
  resetToFreshApplication,
  setDossierStatus,
  setFooterStatus,
  showSubmittedReceipt,
  syncLedgerAndProgress,
} from "./portal";
import {
  calculateBudget,
  formatUsd,
  generateDossierId,
  validateAttestation,
  validateDraft,
  type SubmissionReceipt,
} from "./validation";

installPolyfill();

const els = queryPortalElements();
const declarative = experimental_enableDeclarativeForms();

let readyToolCount = 0;
let footerResetTimer: number | undefined;
let draftValidated = false;

async function refreshToolsUi(): Promise<void> {
  const tools = (await document.modelContext?.getTools()) ?? [];
  readyToolCount = tools.length;
  setFooterStatus(
    els,
    `Declarative WebMCP · ${readyToolCount} ${readyToolCount === 1 ? "form" : "forms"} ready`,
  );
  renderSchemaDrawer(els, tools);
}

function scheduleFooterRestore(): void {
  if (footerResetTimer !== undefined) {
    window.clearTimeout(footerResetTimer);
  }
  footerResetTimer = window.setTimeout(() => {
    setFooterStatus(
      els,
      `Declarative WebMCP · ${readyToolCount} ${readyToolCount === 1 ? "form" : "forms"} ready`,
    );
  }, 4000);
}

const mc = document.modelContext;
if (mc) {
  mc.addEventListener("toolchange", () => {
    void refreshToolsUi();
  });

  mc.addEventListener("toolactivated", (ev) => {
    const toolName = (ev as WebMCPToolActivatedEvent).toolName || "form";
    if (footerResetTimer !== undefined) window.clearTimeout(footerResetTimer);

    if (toolName === "submit_fellowship_application") {
      setDossierStatus(els, "awaiting");
      setFooterStatus(els, `Declarative WebMCP · ${toolName} awaiting applicant review`);
    } else {
      setFooterStatus(els, `Declarative WebMCP · ${toolName} active`);
      scheduleFooterRestore();
    }
  });

  mc.addEventListener("toolcancel", (ev) => {
    const toolName = (ev as WebMCPToolCancelEvent).toolName || "form";
    setFooterStatus(els, `Declarative WebMCP · ${toolName} cancelled`, "cancelled");
    if (els.receiptPanel.hidden) {
      setDossierStatus(els, draftValidated ? "ready" : "draft");
    }
    scheduleFooterRestore();
  });
}

const onFormMutated = () => {
  syncLedgerAndProgress(els);
};

els.draftForm.addEventListener("input", onFormMutated);
els.draftForm.addEventListener("change", onFormMutated);
els.attestationForm.addEventListener("input", onFormMutated);
els.attestationForm.addEventListener("change", onFormMutated);

els.draftForm.addEventListener("submit", (ev) => {
  ev.preventDefault();
  syncLedgerAndProgress(els);

  const dEv = ev as unknown as Partial<DeclarativeSubmitEvent>;
  const agentInvoked = dEv.agentInvoked === true;
  const draft = readDraftValues(els.draftForm);
  const result = validateDraft(draft);
  draftValidated = result.valid;

  if (result.valid) {
    setDossierStatus(els, "ready");
    renderFeedback(
      els.draftForm,
      els.draftFeedback,
      [],
      `Draft validated and saved. Total request ${formatUsd(result.budget.totalRequested)} (${result.budget.utilizationPct}% of $250,000 ceiling). Proceed to Section IV for final attestation.`,
    );
    els.draftSavedNote.textContent = `Draft ready · ${formatUsd(result.budget.totalRequested)} requested`;
  } else {
    setDossierStatus(els, "error");
    renderFeedback(els.draftForm, els.draftFeedback, result.errors);
    els.draftSavedNote.textContent = "Resolve highlighted items before attestation.";
  }

  const responsePayload = {
    ...result,
    agentInvoked,
    nextStep: result.valid
      ? "Review Part A and complete Section IV (submit_fellowship_application) with human confirmation."
      : "Correct validation errors and re-run fill_fellowship_application.",
  };

  if (typeof dEv.respondWith === "function") {
    dEv.respondWith(responsePayload);
  }
});

els.attestationForm.addEventListener("submit", (ev) => {
  ev.preventDefault();
  syncLedgerAndProgress(els);

  const dEv = ev as unknown as Partial<DeclarativeSubmitEvent>;
  const agentInvoked = dEv.agentInvoked === true;
  const draft = readDraftValues(els.draftForm);
  const attestation = readAttestationValues(els.attestationForm);
  const errors = validateAttestation(attestation, draft);

  if (errors.length > 0) {
    renderFeedback(els.attestationForm, els.attestationFeedback, errors);
    setDossierStatus(els, "error");
    if (typeof dEv.respondWith === "function") {
      dEv.respondWith({ submitted: false, agentInvoked, errors });
    }
    return;
  }

  renderFeedback(els.attestationForm, els.attestationFeedback, []);
  const budget = calculateBudget(draft);
  const receipt: SubmissionReceipt = {
    submitted: true,
    dossierId: generateDossierId(draft.orcid),
    submittedAt: new Date().toISOString().replace(/\.\d{3}Z$/, " UTC"),
    agentInvoked,
    principalInvestigator: {
      name: draft.piName.trim(),
      orcid: draft.orcid.trim(),
      institution: draft.institution.trim(),
      email: draft.email.trim(),
    },
    projectTitle: draft.projectTitle.trim(),
    signatoryName: attestation.signatoryName.trim(),
    institutionOfficerEmail: attestation.institutionOfficerEmail.trim(),
    conflictOfInterest: attestation.conflictOfInterest,
    budget,
  };

  showSubmittedReceipt(els, receipt);
  setFooterStatus(
    els,
    `Declarative WebMCP · dossier ${receipt.dossierId} recorded`,
  );
  scheduleFooterRestore();

  if (typeof dEv.respondWith === "function") {
    dEv.respondWith(receipt);
  }
});

els.resetBtn.addEventListener("click", () => {
  draftValidated = false;
  resetToFreshApplication(els);
  declarative.sync();
  void refreshToolsUi();
});

function setDrawerOpen(open: boolean): void {
  els.schemaDrawer.hidden = !open;
  els.toggleDrawerBtn.setAttribute("aria-expanded", String(open));
  els.toggleDrawerBtn.textContent = open ? "Hide JSON Schemas" : "Inspect JSON Schemas";
}

els.toggleDrawerBtn.addEventListener("click", () => {
  setDrawerOpen(els.schemaDrawer.hidden);
});

els.closeDrawerBtn.addEventListener("click", () => {
  setDrawerOpen(false);
});

syncLedgerAndProgress(els);
void refreshToolsUi();
