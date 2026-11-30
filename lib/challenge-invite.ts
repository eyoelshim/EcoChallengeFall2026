// Path of a challenge's shareable invite link. /join pre-fills the code (and department, if given).
export function challengeInvitePath(code: string, departmentId?: string | null): string {
  const params = new URLSearchParams({ code });
  if (departmentId) params.set("dept", departmentId);
  return `/join?${params}`;
}
