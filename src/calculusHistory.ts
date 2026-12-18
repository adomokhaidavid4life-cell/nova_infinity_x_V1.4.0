import type { ResultLine, ResultTone } from '@/algebra/result';
import { clearRecords, newId, readRecords, writeRecords } from '@/lib/localStore';
import { TABS, type CalculusOutput, type CalculusValues, type TabId } from './calculusConfig';

export const HISTORY_LIMIT = 25;

const STORAGE_KEY = 'nova-infinity-x:calculus-history:v1';

const TAB_IDS: readonly TabId[] = TABS.map((tab) => tab.id);
const TONES: readonly ResultTone[] = ['exact', 'approx', 'info'];

export interface CalculusHistoryEntry {
  readonly id: string;
  readonly tab: TabId;
  readonly operation: string;
  readonly values: CalculusValues;
  readonly output: CalculusOutput;
  readonly createdAt: string;
}

interface HistoryRow {
  id: string;
  tab: string;
  operation: string;
  expr: string;
  lower: string;
  upper: string;
  point: string;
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

function parseOutput(value: unknown): CalculusOutput {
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

function toEntry(row: HistoryRow): CalculusHistoryEntry {
  if (!TAB_IDS.includes(row.tab as TabId)) {
    throw new Error('A saved calculation has an unknown topic.');
  }
  return {
    id: row.id,
    tab: row.tab as TabId,
    operation: row.operation,
    values: { expr: row.expr, lower: row.lower, upper: row.upper, point: row.point },
    output: parseOutput(row.result),
    createdAt: row.created_at,
  };
}

export async function listHistory(): Promise<CalculusHistoryEntry[]> {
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

export interface NewCalculusHistoryEntry {
  readonly tab: TabId;
  readonly operation: string;
  readonly values: CalculusValues;
  readonly output: CalculusOutput;
}

export async function saveHistory(entry: NewCalculusHistoryEntry): Promise<CalculusHistoryEntry> {
  const row: HistoryRow = {
    id: newId(),
    tab: entry.tab,
    operation: entry.operation,
    expr: entry.values.expr,
    lower: entry.values.lower,
    upper: entry.values.upper,
    point: entry.values.point,
    title: entry.output.title,
    result: entry.output,
    created_at: new Date().toISOString(),
  };
  writeRecords(STORAGE_KEY, [row, ...readRecords<HistoryRow>(STORAGE_KEY)].slice(0, HISTORY_LIMIT));
  return toEntry(row);
}

export async function deleteAllHistory(): Promise<void> {
  clearRecords(STORAGE_KEY);
}
