import type { AlgebraOperation, AlgebraResult, ResultLine, ResultTone } from '@/algebra';
import { clearRecords, newId, readRecords, writeRecords } from '@/lib/localStore';

export const HISTORY_LIMIT = 25;

const STORAGE_KEY = 'nova-infinity-x:algebra-history:v1';

const OPERATIONS: readonly AlgebraOperation[] = ['simplify', 'factor', 'solve', 'divide', 'substitute'];
const TONES: readonly ResultTone[] = ['exact', 'approx', 'info'];

export interface HistoryEntry {
  readonly id: string;
  readonly operation: AlgebraOperation;
  readonly input: string;
  readonly substitutions: string;
  readonly title: string;
  readonly result: AlgebraResult;
  readonly createdAt: string;
}

interface HistoryRow {
  id: string;
  operation: string;
  input: string;
  substitutions: string;
  title: string;
  result: unknown;
  created_at: string;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function parseLine(value: unknown): ResultLine | null {
  if (typeof value !== 'object' || value === null) return null;
  const { label, value: text, tone } = value as Record<string, unknown>;
  if (typeof label !== 'string' || typeof text !== 'string') return null;
  if (!TONES.includes(tone as ResultTone)) return null;
  return { label, value: text, tone: tone as ResultTone };
}

function parseResult(value: unknown): AlgebraResult {
  if (typeof value === 'object' && value !== null) {
    const { title, lines, steps, notes } = value as Record<string, unknown>;
    if (typeof title === 'string' && Array.isArray(lines) && isStringArray(steps) && isStringArray(notes)) {
      const parsed = lines.map(parseLine);
      if (parsed.every((line): line is ResultLine => line !== null)) {
        return { title, lines: parsed, steps, notes };
      }
    }
  }
  throw new Error('A saved calculation has an unexpected format.');
}

function toEntry(row: HistoryRow): HistoryEntry {
  if (!OPERATIONS.includes(row.operation as AlgebraOperation)) {
    throw new Error('A saved calculation has an unknown operation.');
  }
  return {
    id: row.id,
    operation: row.operation as AlgebraOperation,
    input: row.input,
    substitutions: row.substitutions,
    title: row.title,
    result: parseResult(row.result),
    createdAt: row.created_at,
  };
}

export async function listHistory(): Promise<HistoryEntry[]> {
  return readRecords<HistoryRow>(STORAGE_KEY)
    .flatMap((row) => {
      try {
        return [toEntry(row)];
      } catch {
        return [];
      }
    })
    .slice(0, HISTORY_LIMIT);
}

export interface NewHistoryEntry {
  readonly operation: AlgebraOperation;
  readonly input: string;
  readonly substitutions: string;
  readonly result: AlgebraResult;
}

export async function saveHistory(entry: NewHistoryEntry): Promise<HistoryEntry> {
  const row: HistoryRow = {
    id: newId(),
    operation: entry.operation,
    input: entry.input,
    substitutions: entry.substitutions,
    title: entry.result.title,
    result: entry.result,
    created_at: new Date().toISOString(),
  };
  writeRecords(STORAGE_KEY, [row, ...readRecords<HistoryRow>(STORAGE_KEY)].slice(0, HISTORY_LIMIT));
  return toEntry(row);
}

export async function deleteAllHistory(): Promise<void> {
  clearRecords(STORAGE_KEY);
}
