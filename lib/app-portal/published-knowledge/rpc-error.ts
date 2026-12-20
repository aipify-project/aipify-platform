export function isMissingPublishedKnowledgeContract(message: string | null | undefined): boolean {
  return /could not find|does not exist|schema cache/i.test(message ?? "");
}
