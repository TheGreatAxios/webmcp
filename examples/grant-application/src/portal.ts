import {
  experimental_buildFormInputSchema,
  type ToolSnapshot,
} from "@thegreataxios/webmcp-core";
import {
  calculateBudget,
  formatUsd,
  parseUsd,
  type AttestationValues,
  type DraftValues,
  type FieldValidationError,
  type SubmissionReceipt,
} from "./validation";

export type DossierStatus = "draft" | "ready" | "awaiting" | "submitted" | "error";

export interface PortalElements {
  draftForm: HTMLFormElement;
  attestationForm: HTMLFormElement;
  applicationForms: HTMLElement;
  receiptPanel: HTMLElement;
  draftFeedback: HTMLElement;
  attestationFeedback: HTMLElement;
  draftSavedNote: HTMLElement;
  statusPill: HTMLElement;
  budgetLedger: HTMLElement;
  capBadge: HTMLElement;
  capMeterFill: HTMLElement;
  capUtilization: HTMLElement;
  capRemaining: HTMLElement;
  ledgerPersonnel: HTMLElement;
  ledgerCompute: HTMLElement;
  ledgerEquipment: HTMLElement;
  ledgerTravel: HTMLElement;
  ledgerDirect: HTMLElement;
  ledgerIndirect: HTMLElement;
  ledgerTotal: HTMLElement;
  countPi: HTMLElement;
  countProposal: HTMLElement;
  countBudget: HTMLElement;
  countAttestation: HTMLElement;
  webmcpStatusText: HTMLElement;
  webmcpStatusDot: HTMLElement;
  toggleDrawerBtn: HTMLButtonElement;
  closeDrawerBtn: HTMLButtonElement;
  schemaDrawer: HTMLElement;
  schemaDrawerContent: HTMLElement;
  resetBtn: HTMLButtonElement;
}

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing required portal element #${id}`);
  return el as T;
}

export function queryPortalElements(): PortalElements {
  const dot = document.querySelector<HTMLElement>(".webmcp-footer .status-dot");
  if (!dot) throw new Error("Missing .status-dot");
  return {
    draftForm: byId<HTMLFormElement>("draft-form"),
    attestationForm: byId<HTMLFormElement>("attestation-form"),
    applicationForms: byId<HTMLElement>("application-forms"),
    receiptPanel: byId<HTMLElement>("receipt-panel"),
    draftFeedback: byId<HTMLElement>("draft-feedback"),
    attestationFeedback: byId<HTMLElement>("attestation-feedback"),
    draftSavedNote: byId<HTMLElement>("draft-saved-note"),
    statusPill: byId<HTMLElement>("dossier-status-pill"),
    budgetLedger: document.querySelector<HTMLElement>(".budget-ledger")!,
    capBadge: byId<HTMLElement>("ledger-cap-badge"),
    capMeterFill: byId<HTMLElement>("cap-meter-fill"),
    capUtilization: byId<HTMLElement>("cap-utilization"),
    capRemaining: byId<HTMLElement>("cap-remaining"),
    ledgerPersonnel: byId<HTMLElement>("ledger-personnel"),
    ledgerCompute: byId<HTMLElement>("ledger-compute"),
    ledgerEquipment: byId<HTMLElement>("ledger-equipment"),
    ledgerTravel: byId<HTMLElement>("ledger-travel"),
    ledgerDirect: byId<HTMLElement>("ledger-direct"),
    ledgerIndirect: byId<HTMLElement>("ledger-indirect"),
    ledgerTotal: byId<HTMLElement>("ledger-total"),
    countPi: byId<HTMLElement>("count-pi"),
    countProposal: byId<HTMLElement>("count-proposal"),
    countBudget: byId<HTMLElement>("count-budget"),
    countAttestation: byId<HTMLElement>("count-attestation"),
    webmcpStatusText: byId<HTMLElement>("webmcp-status-text"),
    webmcpStatusDot: dot,
    toggleDrawerBtn: byId<HTMLButtonElement>("toggle-schema-drawer"),
    closeDrawerBtn: byId<HTMLButtonElement>("close-schema-drawer"),
    schemaDrawer: byId<HTMLElement>("schema-drawer"),
    schemaDrawerContent: byId<HTMLElement>("schema-drawer-content"),
    resetBtn: byId<HTMLButtonElement>("reset-application-btn"),
  };
}

function fieldValue(form: HTMLFormElement, name: string): string {
  const el = form.elements.namedItem(name);
  if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
    return el.value;
  }
  return "";
}

function fieldChecked(form: HTMLFormElement, name: string): boolean {
  const el = form.elements.namedItem(name);
  return el instanceof HTMLInputElement && el.checked;
}

export function readDraftValues(form: HTMLFormElement): DraftValues {
  return {
    piName: fieldValue(form, "piName"),
    orcid: fieldValue(form, "orcid"),
    institution: fieldValue(form, "institution"),
    careerStage: fieldValue(form, "careerStage"),
    email: fieldValue(form, "email"),
    projectTitle: fieldValue(form, "projectTitle"),
    discipline: fieldValue(form, "discipline"),
    durationMonths: Number(fieldValue(form, "durationMonths")),
    abstract: fieldValue(form, "abstract"),
    openDataCommitment: fieldChecked(form, "openDataCommitment"),
    budgetPersonnel: parseUsd(fieldValue(form, "budgetPersonnel")),
    budgetCompute: parseUsd(fieldValue(form, "budgetCompute")),
    budgetEquipment: parseUsd(fieldValue(form, "budgetEquipment")),
    budgetTravel: parseUsd(fieldValue(form, "budgetTravel")),
  };
}

export function readAttestationValues(form: HTMLFormElement): AttestationValues {
  return {
    signatoryName: fieldValue(form, "signatoryName"),
    institutionOfficerEmail: fieldValue(form, "institutionOfficerEmail"),
    conflictOfInterest: fieldValue(form, "conflictOfInterest"),
    certifyAccuracy: fieldChecked(form, "certifyAccuracy"),
  };
}

export function setDossierStatus(els: PortalElements, status: DossierStatus): void {
  const labels: Record<DossierStatus, string> = {
    draft: "In Progress",
    ready: "Draft Ready",
    awaiting: "Awaiting Signature",
    submitted: "Submitted",
    error: "Review Errors",
  };
  els.statusPill.textContent = labels[status];
  els.statusPill.className = `status-pill status-${status}`;
}

function setSectionProgress(
  countEl: HTMLElement,
  sectionKey: string,
  completed: number,
  total: number,
): void {
  countEl.textContent = `${completed}/${total}`;
  const navRow = document.querySelector(`.nav-row[data-section="${sectionKey}"]`);
  navRow?.classList.toggle("is-complete", completed === total);
}

export function syncLedgerAndProgress(els: PortalElements): void {
  const draft = readDraftValues(els.draftForm);
  const att = readAttestationValues(els.attestationForm);
  const budget = calculateBudget(draft);

  els.ledgerPersonnel.textContent = formatUsd(budget.personnel);
  els.ledgerCompute.textContent = formatUsd(budget.compute);
  els.ledgerEquipment.textContent = formatUsd(budget.equipment);
  els.ledgerTravel.textContent = formatUsd(budget.travel);
  els.ledgerDirect.textContent = formatUsd(budget.directCosts);
  els.ledgerIndirect.textContent = formatUsd(budget.indirectOverhead);
  els.ledgerTotal.textContent = formatUsd(budget.totalRequested);

  const clampedPct = Math.min(100, Math.max(0, budget.utilizationPct));
  els.capMeterFill.style.width = `${clampedPct}%`;
  els.capUtilization.textContent = `${budget.utilizationPct}%`;

  const overCap = !budget.withinCap;
  els.budgetLedger.classList.toggle("over-cap", overCap);
  els.capBadge.classList.toggle("over-cap", overCap);
  els.capBadge.textContent = overCap ? "Exceeds Cap" : "Within Cap";
  els.capRemaining.textContent = overCap
    ? `${formatUsd(Math.abs(budget.remainingUsd))} over ceiling`
    : `${formatUsd(budget.remainingUsd)} remaining`;

  const piDone = [
    draft.piName.trim(),
    draft.orcid.trim(),
    draft.institution.trim(),
    draft.careerStage,
    draft.email.trim(),
  ].filter(Boolean).length;
  setSectionProgress(els.countPi, "pi", piDone, 5);

  const proposalDone = [
    draft.projectTitle.trim(),
    draft.discipline,
    Number.isFinite(draft.durationMonths) && draft.durationMonths >= 12 && draft.durationMonths <= 36
      ? "ok"
      : "",
    draft.abstract.trim().length >= 40 ? "ok" : "",
  ].filter(Boolean).length;
  setSectionProgress(els.countProposal, "proposal", proposalDone, 4);

  const budgetDone = [
    fieldValue(els.draftForm, "budgetPersonnel").trim(),
    fieldValue(els.draftForm, "budgetCompute").trim(),
    fieldValue(els.draftForm, "budgetEquipment").trim(),
    fieldValue(els.draftForm, "budgetTravel").trim(),
  ].filter(Boolean).length;
  setSectionProgress(els.countBudget, "budget", budgetDone, 4);

  const attDone = [
    att.signatoryName.trim(),
    att.institutionOfficerEmail.trim(),
    att.conflictOfInterest,
    att.certifyAccuracy ? "ok" : "",
  ].filter(Boolean).length;
  setSectionProgress(els.countAttestation, "attestation", attDone, 4);
}

export function clearFieldErrors(form: HTMLFormElement): void {
  form.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));
}

export function renderFeedback(
  form: HTMLFormElement,
  banner: HTMLElement,
  errors: FieldValidationError[],
  successMessage?: string,
): void {
  clearFieldErrors(form);
  if (errors.length === 0) {
    if (!successMessage) {
      banner.hidden = true;
      banner.textContent = "";
      return;
    }
    banner.hidden = false;
    banner.className = "feedback-banner is-success";
    banner.textContent = successMessage;
    return;
  }

  for (const err of errors) {
    const control = form.elements.namedItem(err.field);
    if (control instanceof HTMLElement) {
      control.classList.add("is-invalid");
    }
  }

  banner.hidden = false;
  banner.className = "feedback-banner is-error";
  banner.replaceChildren();
  const lead = document.createElement("strong");
  lead.textContent = `${errors.length} validation ${errors.length === 1 ? "issue" : "issues"} require attention:`;
  const list = document.createElement("ul");
  for (const err of errors) {
    const li = document.createElement("li");
    li.textContent = err.message;
    list.appendChild(li);
  }
  banner.append(lead, list);
}

export function showSubmittedReceipt(els: PortalElements, receipt: SubmissionReceipt): void {
  byId("receipt-dossier-id").textContent = receipt.dossierId;
  byId("receipt-pi").textContent = receipt.principalInvestigator.name;
  byId("receipt-orcid").textContent = receipt.principalInvestigator.orcid;
  byId("receipt-institution").textContent = receipt.principalInvestigator.institution;
  byId("receipt-timestamp").textContent = receipt.submittedAt;
  byId("receipt-project-title").textContent = receipt.projectTitle;
  byId("receipt-total").textContent = formatUsd(receipt.budget.totalRequested);
  byId("receipt-signatory").textContent = receipt.signatoryName;

  els.applicationForms.hidden = true;
  els.receiptPanel.hidden = false;
  setDossierStatus(els, "submitted");
  els.receiptPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function resetToFreshApplication(els: PortalElements): void {
  els.draftForm.reset();
  els.attestationForm.reset();
  clearFieldErrors(els.draftForm);
  clearFieldErrors(els.attestationForm);
  els.draftFeedback.hidden = true;
  els.attestationFeedback.hidden = true;
  els.draftSavedNote.textContent = "Validate all fields and budget limits before completing Section IV.";
  els.receiptPanel.hidden = true;
  els.applicationForms.hidden = false;
  setDossierStatus(els, "draft");
  syncLedgerAndProgress(els);
}

export function renderSchemaDrawer(els: PortalElements, tools: readonly ToolSnapshot[]): void {
  els.schemaDrawerContent.replaceChildren();

  const forms = Array.from(document.querySelectorAll<HTMLFormElement>("form[toolname]"));
  for (const form of forms) {
    const name = form.getAttribute("toolname") ?? "";
    const autoSubmit = form.hasAttribute("toolautosubmit");
    const tool = tools.find((t) => t.name === name);
    const schema = tool?.inputSchema ?? experimental_buildFormInputSchema(form);

    const card = document.createElement("article");
    card.className = "schema-card";

    const head = document.createElement("div");
    head.className = "schema-card-head";

    const nameEl = document.createElement("span");
    nameEl.className = "schema-card-name";
    nameEl.textContent = name;

    const modeEl = document.createElement("span");
    modeEl.className = "schema-card-mode";
    modeEl.textContent = autoSubmit ? "toolautosubmit" : "manual-submit (HITL)";

    head.append(nameEl, modeEl);

    const pre = document.createElement("pre");
    pre.className = "schema-pre";
    pre.textContent = JSON.stringify(schema, null, 2);

    card.append(head, pre);
    els.schemaDrawerContent.appendChild(card);
  }
}

export function setFooterStatus(
  els: PortalElements,
  message: string,
  state: "ready" | "cancelled" = "ready",
): void {
  els.webmcpStatusText.textContent = message;
  els.webmcpStatusDot.classList.toggle("is-cancelled", state === "cancelled");
}
