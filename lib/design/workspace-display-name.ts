/**
 * Resolve workspace / company chrome label without repeating the personal name.
 * Personal name belongs only beside the top-right profile control.
 */

export function resolveWorkspaceDisplayName(input: {
  companyName: string | null | undefined;
  profileName: string | null | undefined;
  workspaceFallback: string;
}): string {
  const company = input.companyName?.trim() || "";
  const person = input.profileName?.trim() || "";
  if (!company) return input.workspaceFallback;
  if (person && company.toLocaleLowerCase() === person.toLocaleLowerCase()) {
    return input.workspaceFallback;
  }
  return company;
}
