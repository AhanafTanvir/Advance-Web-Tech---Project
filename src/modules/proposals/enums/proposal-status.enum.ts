export enum ProposalStatus {
  // BEFORE: PENDING = "PENDING"
  SUBMITTED = "SUBMITTED", // AFTER: report 3.6 uses SUBMITTED

  ACCEPTED = "ACCEPTED", // unchanged

  // BEFORE: REJECTED = "REJECTED"
  DECLINED = "DECLINED", // AFTER: report 3.6 uses DECLINED

  WITHDRAWN = "WITHDRAWN", // unchanged
}
