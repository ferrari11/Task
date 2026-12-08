import { ChecklistItem, SheetMetadata, TaskItem } from '../types/task';
import { getChecklistProgress, getTodayIsoDate } from '../utils/taskHelpers';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export const SHEET_HEADERS = [
  'Mã công việc',
  'Tên công việc',
  'Danh mục',
  'Người phụ trách',
  'Ngày bắt đầu',
  'Ngày kết thúc',
  'Nhắc trước (ngày)',
  'Hoàn thành',
  'Checklist (JSON)',
  'Tiến độ (%)',
  'Ghi chú',
  'Cập nhật lúc',
];

export class SheetsApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
  }
}

async function handleSheetsResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Lỗi Google Sheets API (${res.status})`;
    try {
      const errData = await res.json();
      if (errData?.error?.message) {
        message = errData.error.message;
      }
    } catch {
      // ignore json parse error
    }
    throw new SheetsApiError(message, res.status);
  }
  return res.json() as Promise<T>;
}

function quoteSheetName(sheetTitle: string): string {
  const escaped = sheetTitle.replace(/'/g, "''");
  return `'${escaped}'`;
}

function parseChecklistCell(raw: string | undefined): ChecklistItem[] {
  if (!raw || !raw.trim()) return [];
  const trimmed = raw.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((item, idx) => ({
          id: String(item.id || `item-${idx}`),
          text: String(item.text || ''),
          done: Boolean(item.done),
        }));
      }
    } catch {
      // Fallback to text parsing
    }
  }
  return trimmed
    .split('|')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part, idx) => {
      const done = part.startsWith('[x]') || part.startsWith('[X]');
      const text = part.replace(/^\[[xX\s]\]\s*/, '').trim();
      return {
        id: `item-${idx}-${Date.now()}`,
        text: text || part,
        done,
      };
    });
}

function parseBooleanCell(raw: string | undefined): boolean {
  if (!raw) return false;
  const v = raw.trim().toLowerCase();
  return v === 'true' || v === '1' || v === 'có' || v === 'hoàn thành' || v === 'x' || v === 'yes';
}

function normalizeDateCell(raw: string | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const dmy = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return trimmed;
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SheetMetadata> {
  const url = `${SHEETS_API_BASE}/${encodeURIComponent(
    spreadsheetId
  )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  const data = await handleSheetsResponse<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: { properties?: { sheetId?: number; title?: string } }[];
  }>(res);

  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetUrl: data.spreadsheetUrl,
    spreadsheetTitle: data.properties?.title || 'Bảng công việc Google Sheets',
    sheets: (data.sheets || [])
      .map((s) => ({
        sheetId: s.properties?.sheetId ?? 0,
        title: s.properties?.title || 'Sheet1',
      }))
      .filter((s) => Boolean(s.title)),
  };
}

export async function createTaskSpreadsheet(
  accessToken: string,
  title: string,
  initialTasks: TaskItem[] = []
): Promise<SheetMetadata> {
  const defaultSheetTitle = 'DanhSachCongViec';

  const createRes = await fetch(SHEETS_API_BASE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: {
        title: title.trim() || `Bảng Công Việc (${getTodayIsoDate()})`,
      },
      sheets: [
        {
          properties: {
            title: defaultSheetTitle,
            gridProperties: {
              frozenRowCount: 1,
            },
          },
        },
      ],
    }),
  });

  const created = await handleSheetsResponse<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: { properties?: { sheetId?: number; title?: string } }[];
  }>(createRes);

  const sheetId = created.sheets?.[0]?.properties?.sheetId ?? 0;

  // Style the header row cleanly
  await fetch(`${SHEETS_API_BASE}/${created.spreadsheetId}:batchUpdate`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      requests: [
        {
          repeatCell: {
            range: {
              sheetId,
              startRowIndex: 0,
              endRowIndex: 1,
              startColumnIndex: 0,
              endColumnIndex: SHEET_HEADERS.length,
            },
            cell: {
              userEnteredFormat: {
                backgroundColor: { red: 0.06, green: 0.09, blue: 0.16 },
                textFormat: {
                  foregroundColor: { red: 1, green: 1, blue: 1 },
                  bold: true,
                  fontSize: 10,
                },
              },
            },
            fields: 'userEnteredFormat(backgroundColor,textFormat)',
          },
        },
      ],
    }),
  });

  await syncTasksToSheet(
    accessToken,
    created.spreadsheetId,
    defaultSheetTitle,
    initialTasks
  );

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
    spreadsheetTitle: created.properties?.title || title,
    sheets: [{ sheetId, title: defaultSheetTitle }],
  };
}

export async function fetchTasksFromSheet(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string
): Promise<{ tasks: TaskItem[]; isEmptySheet: boolean }> {
  const range = encodeURIComponent(`${quoteSheetName(sheetTitle)}!A1:L1000`);
  const url = `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${range}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  const data = await handleSheetsResponse<{ values?: string[][] }>(res);
  const rows = data.values || [];

  if (rows.length === 0) {
    return { tasks: [], isEmptySheet: true };
  }

  const firstRow = rows[0] || [];
  const hasHeader =
    firstRow[0]?.toLowerCase().includes('mã') ||
    firstRow[0]?.toLowerCase().includes('id') ||
    firstRow[1]?.toLowerCase().includes('tên');

  const dataRows = hasHeader ? rows.slice(1) : rows;
  const today = getTodayIsoDate();

  const tasks: TaskItem[] = dataRows
    .filter((row) => row.some((cell) => String(cell ?? '').trim() !== ''))
    .map((row, index) => {
      const id = (row[0] || '').trim() || `CV-${index + 1}`;
      const title = (row[1] || '').trim() || `Công việc #${index + 1}`;
      const category = (row[2] || '').trim() || 'Chung';
      const assignee = (row[3] || '').trim() || 'Chưa phân công';
      const startDate = normalizeDateCell(row[4]) || today;
      const endDate = normalizeDateCell(row[5]) || today;
      const parsedReminder = Number.parseInt(String(row[6] ?? ''), 10);
      const reminderDays = Number.isNaN(parsedReminder) ? 2 : Math.max(0, parsedReminder);
      const completed = parseBooleanCell(row[7]);
      const checklist = parseChecklistCell(row[8]);
      const notes = (row[10] || '').trim();
      const updatedAt = (row[11] || '').trim() || new Date().toISOString();

      return {
        id,
        title,
        category,
        assignee,
        startDate,
        endDate,
        reminderDays,
        completed,
        checklist,
        notes,
        updatedAt,
      };
    });

  return { tasks, isEmptySheet: false };
}

export async function syncTasksToSheet(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  tasks: TaskItem[]
): Promise<void> {
  const clearRange = encodeURIComponent(`${quoteSheetName(sheetTitle)}!A1:L1000`);
  const clearUrl = `${SHEETS_API_BASE}/${encodeURIComponent(
    spreadsheetId
  )}/values/${clearRange}:clear`;

  const clearRes = await fetch(clearUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  });
  await handleSheetsResponse(clearRes);

  const values: string[][] = [
    SHEET_HEADERS,
    ...tasks.map((task) => {
      const progress = getChecklistProgress(task.checklist);
      return [
        task.id,
        task.title,
        task.category,
        task.assignee,
        task.startDate,
        task.endDate,
        String(task.reminderDays),
        task.completed ? 'TRUE' : 'FALSE',
        JSON.stringify(task.checklist),
        `${progress.percent}%`,
        task.notes,
        task.updatedAt,
      ];
    }),
  ];

  const writeRange = encodeURIComponent(
    `${quoteSheetName(sheetTitle)}!A1:L${values.length}`
  );
  const writeUrl = `${SHEETS_API_BASE}/${encodeURIComponent(
    spreadsheetId
  )}/values/${writeRange}?valueInputOption=USER_ENTERED`;

  const writeRes = await fetch(writeUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      range: `${quoteSheetName(sheetTitle)}!A1:L${values.length}`,
      majorDimension: 'ROWS',
      values,
    }),
  });

  await handleSheetsResponse(writeRes);
}
