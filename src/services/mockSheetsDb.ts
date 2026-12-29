import { DEFAULT_CONFIG_RULE_ROWS, parseConfigRulesRows } from '@/data/defaultConfigSeed';
import { createDefaultStudents, studentProfileToSheetRow } from '@/data/defaultStudentsSeed';
import { QUESTION_BANK_SHEET_ROWS_SEED } from '@/data/questionBankSeed';
import type {
  ConfigRulesMap,
  MockSpreadsheetDatabase,
  SheetConfigRuleRow,
  SheetQuestionBankRow,
  SheetStudentRow,
} from '@/types';
import { parseQuestionBankCsv } from '@/utils/csvQuestionParser';
import {
  generateHybridMissionScheduleForStudent,
  mergePreservedSchedulesWithGenerated,
} from '@/utils/scheduleGenerator';

export const MOCK_SHEETS_STORAGE_KEY = 'tka_mock_sheets_v1';
const CURRENT_SCHEMA_VERSION = 3;

/** Fallback in-memory agar unit test di lingkungan Node (tanpa window.localStorage) berjalan mulus */
const memoryStorage = new Map<string, string>();

function getStorageAdapter(): {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
} {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    return window.localStorage;
  }
  return {
    getItem: (k) => memoryStorage.get(k) ?? null,
    setItem: (k, v) => {
      memoryStorage.set(k, v);
    },
    removeItem: (k) => {
      memoryStorage.delete(k);
    },
  };
}

export function createSeededMockDatabase(now: Date = new Date()): MockSpreadsheetDatabase {
  const defaultStudents = createDefaultStudents(now);
  const studentRows: SheetStudentRow[] = defaultStudents.map(studentProfileToSheetRow);
  const configMap = parseConfigRulesRows(DEFAULT_CONFIG_RULE_ROWS);

  const scheduleRows = studentRows.flatMap((stu) =>
    generateHybridMissionScheduleForStudent(stu, configMap.W1_W2_MISSION_DURATION_HOURS, 120, {
      dailyModeStartWeek: configMap.DAILY_MODE_START_WEEK,
      w1W2MissionsPerWeek: configMap.W1_W2_MISSIONS_PER_WEEK,
      w1W2MissionDurationHours: configMap.W1_W2_MISSION_DURATION_HOURS,
      w3PlusMissionsPerWeek: configMap.W3_PLUS_MISSIONS_PER_WEEK,
      w3PlusMissionDurationHours: configMap.W3_PLUS_MISSION_DURATION_HOURS,
    }),
  );

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    '1_Config_Rules': DEFAULT_CONFIG_RULE_ROWS.map((r) => ({ ...r })),
    '2_Students': studentRows,
    '3_Mission_Schedule': scheduleRows,
    '4_Question_Bank': QUESTION_BANK_SHEET_ROWS_SEED.map((r) => ({ ...r })),
    '5_Mission_Attempts': [],
    '6_Question_Logs': [],
    '7_Proctoring_Logs': [],
    '8_Weekly_Review_Summary': [],
  };
}

export function loadMockSheetsDb(): MockSpreadsheetDatabase {
  const storage = getStorageAdapter();
  const raw = storage.getItem(MOCK_SHEETS_STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as MockSpreadsheetDatabase;
      if (
        parsed &&
        parsed.schemaVersion === CURRENT_SCHEMA_VERSION &&
        Array.isArray(parsed['1_Config_Rules']) &&
        Array.isArray(parsed['2_Students']) &&
        Array.isArray(parsed['4_Question_Bank'])
      ) {
        return parsed;
      }
    } catch {
      // Fallback ke seed segar bila JSON rusak
    }
  }

  const fresh = createSeededMockDatabase();
  saveMockSheetsDb(fresh);
  return fresh;
}

export function saveMockSheetsDb(db: MockSpreadsheetDatabase): void {
  const storage = getStorageAdapter();
  storage.setItem(MOCK_SHEETS_STORAGE_KEY, JSON.stringify(db));
}

export function resetMockSheetsDb(now: Date = new Date()): MockSpreadsheetDatabase {
  const fresh = createSeededMockDatabase(now);
  saveMockSheetsDb(fresh);
  return fresh;
}

export function clearMockSheetsStorage(): void {
  const storage = getStorageAdapter();
  storage.removeItem(MOCK_SHEETS_STORAGE_KEY);
}

export function getMockConfigMap(db?: MockSpreadsheetDatabase): ConfigRulesMap {
  const target = db ?? loadMockSheetsDb();
  return parseConfigRulesRows(target['1_Config_Rules']);
}

export function updateMockConfigRule(
  key: keyof ConfigRulesMap,
  value: string,
): SheetConfigRuleRow[] {
  const db = loadMockSheetsDb();
  const existing = db['1_Config_Rules'].find((r) => r.configKey === key);
  if (existing) {
    existing.configValue = value;
  } else {
    db['1_Config_Rules'].push({ configKey: key, configValue: value, description: '' });
  }
  saveMockSheetsDb(db);
  return db['1_Config_Rules'];
}

export function upsertStudentInMockDb(row: SheetStudentRow, regenerateSchedule: boolean = false): void {
  const db = loadMockSheetsDb();
  const idx = db['2_Students'].findIndex((s) => s.studentId === row.studentId);
  if (idx >= 0) {
    db['2_Students'][idx] = { ...db['2_Students'][idx], ...row };
  } else {
    db['2_Students'].push(row);
    regenerateSchedule = true;
  }

  if (regenerateSchedule) {
    const config = parseConfigRulesRows(db['1_Config_Rules']);
    const existingForStudent = db['3_Mission_Schedule'].filter(
      (s) => s.studentId === row.studentId,
    );
    const attemptedCodes = new Set(
      db['5_Mission_Attempts']
        .filter((a) => a.studentId === row.studentId)
        .map((a) => a.missionCode),
    );
    const generated = generateHybridMissionScheduleForStudent(
      row,
      config.W1_W2_MISSION_DURATION_HOURS,
      120,
      {
        dailyModeStartWeek: config.DAILY_MODE_START_WEEK,
        w1W2MissionsPerWeek: config.W1_W2_MISSIONS_PER_WEEK,
        w1W2MissionDurationHours: config.W1_W2_MISSION_DURATION_HOURS,
        w3PlusMissionsPerWeek: config.W3_PLUS_MISSIONS_PER_WEEK,
        w3PlusMissionDurationHours: config.W3_PLUS_MISSION_DURATION_HOURS,
      },
    );
    const mergedForStudent = mergePreservedSchedulesWithGenerated(
      existingForStudent,
      generated,
      attemptedCodes,
      config.W1_W2_MISSION_DURATION_HOURS,
      config.W3_PLUS_MISSION_DURATION_HOURS,
      config.DAILY_MODE_START_WEEK,
    );

    db['3_Mission_Schedule'] = [
      ...db['3_Mission_Schedule'].filter((s) => s.studentId !== row.studentId),
      ...mergedForStudent,
    ];
  }

  saveMockSheetsDb(db);
}

export function importQuestionCsvIntoMockDb(csvText: string): {
  importedCount: number;
  totalQuestions: number;
} {
  const rows: SheetQuestionBankRow[] = parseQuestionBankCsv(csvText);
  const db = loadMockSheetsDb();
  const byId = new Map<string, SheetQuestionBankRow>();
  for (const existing of db['4_Question_Bank']) {
    byId.set(existing.questionId, existing);
  }
  for (const incoming of rows) {
    byId.set(incoming.questionId, incoming);
  }
  db['4_Question_Bank'] = Array.from(byId.values());
  saveMockSheetsDb(db);
  return { importedCount: rows.length, totalQuestions: db['4_Question_Bank'].length };
}
