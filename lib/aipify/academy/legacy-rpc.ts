export function isNoTenantAcademyError(message: string | null | undefined): boolean {
  return (message ?? "").toLowerCase().includes("no tenant context");
}

export function isMissingAcademyRpcError(message: string | null | undefined): boolean {
  const m = (message ?? "").toLowerCase();
  if (!m) return false;
  if (
    m.includes("permission denied") ||
    m.includes("not authorized") ||
    m.includes("unauthorized") ||
    m.includes("jwt") ||
    m.includes("row-level security") ||
    m.includes("rls")
  ) {
    return false;
  }
  return (
    m.includes("could not find the function") ||
    m.includes("pgrst202") ||
    m.includes("42883") ||
    m.includes("42p01") ||
    m.includes("42704") ||
    (m.includes("function") && m.includes("does not exist")) ||
    (m.includes("relation") && m.includes("does not exist")) ||
    (m.includes("type") && m.includes("does not exist"))
  );
}
