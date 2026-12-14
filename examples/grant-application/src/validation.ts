export const AWARD_CAP_USD = 250_000;
export const INDIRECT_OVERHEAD_RATE = 0.15;
export const ORCID_PATTERN = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface DraftValues {
  piName: string;
  orcid: string;
  institution: string;
  careerStage: string;
  email: string;
  projectTitle: string;
  discipline: string;
  durationMonths: number;
  abstract: string;
  openDataCommitment: boolean;
  budgetPersonnel: number;
  budgetCompute: number;
  budgetEquipment: number;
  budgetTravel: number;
}

export interface AttestationValues {
  signatoryName: string;
  institutionOfficerEmail: string;
  conflictOfInterest: string;
  certifyAccuracy: boolean;
}

export interface BudgetBreakdown {
  personnel: number;
  compute: number;
  equipment: number;
  travel: number;
  directCosts: number;
  indirectOverhead: number;
  totalRequested: number;
  awardCap: number;
  remainingUsd: number;
  utilizationPct: number;
  withinCap: boolean;
}

export interface FieldValidationError {
  field: string;
  message: string;
}

export interface DraftValidationResult {
  valid: boolean;
  readyForAttestation: boolean;
  errors: FieldValidationError[];
  budget: BudgetBreakdown;
}

export interface SubmissionReceipt {
  submitted: true;
  dossierId: string;
  submittedAt: string;
  agentInvoked: boolean;
  principalInvestigator: {
    name: string;
    orcid: string;
    institution: string;
    email: string;
  };
  projectTitle: string;
  signatoryName: string;
  institutionOfficerEmail: string;
  conflictOfInterest: string;
  budget: BudgetBreakdown;
}

export function parseUsd(raw: string): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n);
}

export function calculateBudget(values: {
  budgetPersonnel: number;
  budgetCompute: number;
  budgetEquipment: number;
  budgetTravel: number;
}): BudgetBreakdown {
  const personnel = Math.max(0, Math.round(values.budgetPersonnel));
  const compute = Math.max(0, Math.round(values.budgetCompute));
  const equipment = Math.max(0, Math.round(values.budgetEquipment));
  const travel = Math.max(0, Math.round(values.budgetTravel));
  const directCosts = personnel + compute + equipment + travel;
  const indirectOverhead = Math.round(directCosts * INDIRECT_OVERHEAD_RATE);
  const totalRequested = directCosts + indirectOverhead;
  const remainingUsd = AWARD_CAP_USD - totalRequested;
  const utilizationPct = Math.round((totalRequested / AWARD_CAP_USD) * 100);

  return {
    personnel,
    compute,
    equipment,
    travel,
    directCosts,
    indirectOverhead,
    totalRequested,
    awardCap: AWARD_CAP_USD,
    remainingUsd,
    utilizationPct,
    withinCap: totalRequested <= AWARD_CAP_USD,
  };
}

export function validateDraft(values: DraftValues): DraftValidationResult {
  const errors: FieldValidationError[] = [];
  const budget = calculateBudget(values);

  if (!values.piName.trim()) {
    errors.push({ field: "piName", message: "Principal Investigator full name is required." });
  }
  if (!ORCID_PATTERN.test(values.orcid.trim())) {
    errors.push({
      field: "orcid",
      message: "ORCID iD must match 0000-0000-0000-000X (16 characters with hyphens).",
    });
  }
  if (!values.institution.trim()) {
    errors.push({ field: "institution", message: "Host institution is required." });
  }
  if (!values.careerStage) {
    errors.push({ field: "careerStage", message: "Select a career stage." });
  }
  if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.push({ field: "email", message: "Provide a valid institutional email address." });
  }
  if (!values.projectTitle.trim()) {
    errors.push({ field: "projectTitle", message: "Project title is required." });
  }
  if (!values.discipline) {
    errors.push({ field: "discipline", message: "Select a primary scientific discipline." });
  }
  if (
    !Number.isFinite(values.durationMonths) ||
    values.durationMonths < 12 ||
    values.durationMonths > 36
  ) {
    errors.push({
      field: "durationMonths",
      message: "Fellowship duration must be between 12 and 36 months.",
    });
  }
  if (values.abstract.trim().length < 40) {
    errors.push({
      field: "abstract",
      message: "Technical abstract must be at least 40 characters.",
    });
  }
  if (budget.directCosts <= 0) {
    errors.push({
      field: "budgetPersonnel",
      message: "Line-item budget must include at least one positive direct cost.",
    });
  }
  if (!budget.withinCap) {
    errors.push({
      field: "budgetPersonnel",
      message: `Total requested (${formatUsd(budget.totalRequested)}, including 15% indirect overhead) exceeds the ${formatUsd(AWARD_CAP_USD)} award ceiling.`,
    });
  }

  return {
    valid: errors.length === 0,
    readyForAttestation: errors.length === 0,
    errors,
    budget,
  };
}

export function validateAttestation(
  attestation: AttestationValues,
  draft: DraftValues,
): FieldValidationError[] {
  const errors: FieldValidationError[] = [];
  const draftCheck = validateDraft(draft);
  if (!draftCheck.valid) {
    errors.push({
      field: "signatoryName",
      message: "Complete and validate Part A (Research Proposal & Budget) before submitting.",
    });
  }
  if (!attestation.signatoryName.trim()) {
    errors.push({ field: "signatoryName", message: "Typed legal signature is required." });
  }
  if (!EMAIL_PATTERN.test(attestation.institutionOfficerEmail.trim())) {
    errors.push({
      field: "institutionOfficerEmail",
      message: "Provide a valid Sponsored Programs Office email address.",
    });
  }
  if (!attestation.conflictOfInterest) {
    errors.push({
      field: "conflictOfInterest",
      message: "Select a conflict of interest declaration status.",
    });
  }
  if (!attestation.certifyAccuracy) {
    errors.push({
      field: "certifyAccuracy",
      message: "You must certify scientific and financial accuracy before submission.",
    });
  }
  return errors;
}

export function generateDossierId(orcid: string): string {
  const digits = orcid.replace(/[^0-9A-Z]/gi, "").slice(-4).padStart(4, "0");
  const stamp = Math.floor(1000 + (Date.now() % 9000));
  return `MSF-2026-${digits}-${stamp}`;
}

const USD_FORMATTER = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatUsd(amount: number): string {
  return USD_FORMATTER.format(amount);
}
