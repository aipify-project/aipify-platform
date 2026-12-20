import { KNOWLEDGE_CATEGORIES } from "./categories";
import type { KnowledgeCategory } from "./types";

export type EmployeeKnowledgeCsvRow = {
  rowNumber: number;
  question: string;
  answer: string;
  category: KnowledgeCategory;
  issues: string[];
};

export type EmployeeKnowledgeCsvParseResult = {
  fileName: string;
  rows: EmployeeKnowledgeCsvRow[];
  error: string | null;
};

const QUESTION_HEADERS = new Set(["question", "q", "sporsmal", "spørsmål", "fråga", "sporgsmal", "spørgsmål", "pytanie", "питання"]);
const ANSWER_HEADERS = new Set(["answer", "a", "svar", "odpowiedz", "відповідь"]);
const CATEGORY_HEADERS = new Set(["category", "kategori", "categoria", "kategoria", "категорія"]);

export function parseEmployeeKnowledgeCsvFiles(
  files: Array<{ name: string; text: string }>,
): EmployeeKnowledgeCsvParseResult[] {
  return files.map((file) => parseOne(file.name, file.text));
}

function parseOne(fileName: string, text: string): EmployeeKnowledgeCsvParseResult {
  const normalized = text.replace(/^\uFEFF/, "");
  if (!normalized.trim()) {
    return { fileName, rows: [], error: "empty_file" };
  }
  const records = parseCsvRecords(normalized);
  if (records.length === 0) {
    return { fileName, rows: [], error: "empty_file" };
  }
  const header = records[0]!.map((cell) => cell.trim().toLowerCase());
  const questionIdx = header.findIndex((cell) => QUESTION_HEADERS.has(cell));
  const answerIdx = header.findIndex((cell) => ANSWER_HEADERS.has(cell));
  const categoryIdx = header.findIndex((cell) => CATEGORY_HEADERS.has(cell));
  if (questionIdx < 0 || answerIdx < 0) {
    return { fileName, rows: [], error: "missing_question_answer_headers" };
  }
  const rows: EmployeeKnowledgeCsvRow[] = [];
  for (let i = 1; i < records.length && rows.length < 200; i += 1) {
    const record = records[i]!;
    if (record.every((cell) => !cell.trim())) continue;
    const question = (record[questionIdx] ?? "").trim();
    const answer = (record[answerIdx] ?? "").trim();
    const rawCategory = categoryIdx >= 0 ? (record[categoryIdx] ?? "").trim() : "";
    const category = normalizeCategory(rawCategory);
    const issues: string[] = [];
    if (!question) issues.push("missing_question");
    if (!answer) issues.push("missing_answer");
    if (rawCategory && !category) issues.push("unknown_category");
    rows.push({
      rowNumber: i + 1,
      question,
      answer,
      category: category ?? "operational_procedures",
      issues,
    });
  }
  return { fileName, rows, error: null };
}

function normalizeCategory(value: string): KnowledgeCategory | null {
  if (!value) return "operational_procedures";
  const key = value.trim().toLowerCase().replace(/\s+/g, "_");
  return (KNOWLEDGE_CATEGORIES as readonly string[]).includes(key)
    ? (key as KnowledgeCategory)
    : null;
}

function parseCsvRecords(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]!;
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
      continue;
    }
    if (char === ",") {
      row.push(cell);
      cell = "";
      continue;
    }
    if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      continue;
    }
    if (char === "\r") continue;
    cell += char;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
