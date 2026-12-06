export function daysBetweenInclusive(start: string, end: string): number {
  const a = new Date(start + 'T00:00:00Z').getTime();
  const b = new Date(end + 'T00:00:00Z').getTime();
  const diff = Math.round((b - a) / (24 * 60 * 60 * 1000)) + 1;
  return Math.max(diff, 1);
}

export interface StaffApprovalInfo {
  approvalLevel: number;
  managerId: number | null;
  hrId: number | null;
}

/** A 1-level staff member skips straight to the HR/final approver. */
export function initialStatus(staff: StaffApprovalInfo): 'pending_l1' | 'pending_l2' {
  return staff.approvalLevel >= 2 && staff.managerId ? 'pending_l1' : 'pending_l2';
}

export function currentApproverId(req: {
  status: string;
  manager_id: number | null;
  hr_id: number | null;
}): number | null {
  if (req.status === 'pending_l1') return req.manager_id;
  if (req.status === 'pending_l2') return req.hr_id;
  return null;
}
