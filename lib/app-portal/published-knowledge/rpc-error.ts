export function isMissingPublishedKnowledgeContract(message: string | null | undefined): boolean {
  const value = message ?? "";
  if (/relation\s+"/i.test(value) || /column\s+"/i.test(value)) {
    return false;
  }
  return /could not find the function|function .* does not exist|schema cache/i.test(value);
}
