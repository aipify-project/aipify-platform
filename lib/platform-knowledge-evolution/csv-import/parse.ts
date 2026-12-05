export type KnowledgeCsvTable = {
  headers: string[];
  rows: string[][];
  delimiter: "," | ";";
};

export function detectKnowledgeCsvDelimiter(headerLine: string): "," | ";" {
  const semicolons = countOutsideQuotes(headerLine, ";");
  const commas = countOutsideQuotes(headerLine, ",");
  if (semicolons === 0 && commas === 0) return ",";
  return semicolons > commas ? ";" : ",";
}

function countOutsideQuotes(line: string, char: string): number {
  let count = 0;
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const current = line[index];
    if (current === '"') quoted = !quoted;
    else if (!quoted && current === char) count += 1;
  }
  return count;
}

export function parseKnowledgeCsvRecords(
  text: string,
  delimiter: "," | ";",
): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const current = text[index] ?? "";
    const next = text[index + 1] ?? "";
    if (quoted) {
      if (current === '"' && next === '"') {
        cell += '"';
        index += 1;
      } else if (current === '"') {
        quoted = false;
      } else {
        cell += current;
      }
      continue;
    }
    if (current === '"') {
      quoted = true;
      continue;
    }
    if (current === delimiter) {
      row.push(cell);
      cell = "";
      continue;
    }
    if (current === "\n" || current === "\r") {
      if (current === "\r" && next === "\n") index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      continue;
    }
    cell += current;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((record) => record.some((value) => value.trim().length > 0));
}

export function parseKnowledgeCsvBytes(
  bytes: Uint8Array,
): { table: KnowledgeCsvTable } | { error: "encoding" | "empty" | "delimiter" } {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return { error: "encoding" };
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return { error: "encoding" };
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return { error: "encoding" };
  }
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  // Skip comment / guidance lines starting with #
  text = text.replace(/^(?:#[^\n\r]*(?:\r?\n|$))+/, "");
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = detectKnowledgeCsvDelimiter(firstLine);
  const records = parseKnowledgeCsvRecords(text, delimiter);
  if (records.length === 0) return { error: "empty" };
  const headers = (records[0] ?? []).map((header) => header.trim());
  if (headers.filter(Boolean).length < 2) return { error: "delimiter" };
  return {
    table: {
      headers,
      delimiter,
      rows: records.slice(1).map((row) => headers.map((_, index) => row[index] ?? "")),
    },
  };
}

export function knowledgeCsvCell(value: string, delimiter: "," | ";"): string {
  if (/["\n\r;,]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}
