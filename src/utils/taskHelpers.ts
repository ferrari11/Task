import { ChecklistItem, TaskHealthStatus, TaskItem } from '../types/task';

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return getTodayIsoDate();
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(isoDate: string): Date | null {
  if (!isoDate) return null;
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
}

export function diffCalendarDays(fromIso: string, toIso: string): number {
  const from = parseLocalDate(fromIso);
  const to = parseLocalDate(toIso);
  if (!from || !to) return 0;
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((to.getTime() - from.getTime()) / msPerDay);
}

export function formatDateVn(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatTimeVn(isoTimestamp: string | null): string {
  if (!isoTimestamp) return 'Chưa đồng bộ';
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return isoTimestamp;
  return date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function getTaskStatus(task: TaskItem, todayIso = getTodayIsoDate()): TaskHealthStatus {
  if (task.completed) return 'completed';
  if (!task.endDate) return 'in_progress';
  const daysLeft = diffCalendarDays(todayIso, task.endDate);
  if (daysLeft < 0) return 'overdue';
  if (daysLeft <= Math.max(0, task.reminderDays)) return 'due_soon';
  return 'in_progress';
}

export function getRemainingDaysLabel(task: TaskItem, todayIso = getTodayIsoDate()): string {
  if (task.completed) return 'Đã hoàn thành';
  if (!task.endDate) return 'Chưa đặt hạn';
  const daysLeft = diffCalendarDays(todayIso, task.endDate);
  if (daysLeft < 0) return `Quá hạn ${Math.abs(daysLeft)} ngày`;
  if (daysLeft === 0) return 'Đến hạn hôm nay';
  if (daysLeft === 1) return 'Còn 1 ngày';
  return `Còn ${daysLeft} ngày`;
}

export function getChecklistProgress(checklist: ChecklistItem[]): {
  done: number;
  total: number;
  percent: number;
} {
  const total = checklist.length;
  if (total === 0) return { done: 0, total: 0, percent: 0 };
  const done = checklist.filter((item) => item.done).length;
  return {
    done,
    total,
    percent: Math.round((done / total) * 100),
  };
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  return trimmed;
}

export function generateId(prefix = 'CV'): string {
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  const time = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${time}${rand}`;
}

export function createDefaultTasks(): TaskItem[] {
  const today = getTodayIsoDate();
  return [
    {
      id: 'CV-101',
      title: 'Hoàn thiện báo cáo tiến độ dự án Quý IV',
      category: 'Kế hoạch',
      assignee: 'Minh Anh',
      startDate: addDaysToIsoDate(today, -6),
      endDate: addDaysToIsoDate(today, -1),
      reminderDays: 2,
      completed: false,
      checklist: [
        { id: 'c1', text: 'Tổng hợp số liệu chi phí thực tế', done: true },
        { id: 'c2', text: 'Đối chiếu KPI với kế hoạch ban đầu', done: true },
        { id: 'c3', text: 'Xuất bảng tổng kết và gửi ban giám đốc', done: false },
      ],
      notes: 'Cần bổ sung biểu đồ so sánh theo từng tuần trước khi chốt.',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'CV-102',
      title: 'Kiểm thử API đồng bộ dữ liệu khách hàng',
      category: 'Kỹ thuật',
      assignee: 'Hoàng Nam',
      startDate: addDaysToIsoDate(today, -2),
      endDate: addDaysToIsoDate(today, 1),
      reminderDays: 2,
      completed: false,
      checklist: [
        { id: 'c4', text: 'Kiểm tra xác thực token Google Workspace', done: true },
        { id: 'c5', text: 'Chạy bộ test ghi dữ liệu hàng loạt', done: false },
        { id: 'c6', text: 'Ghi log lỗi và xử lý retry tự động', done: false },
      ],
      notes: 'Ưu tiên kiểm tra tốc độ phản hồi khi bảng tính có trên 500 dòng.',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'CV-103',
      title: 'Rà soát hợp đồng cung cấp dịch vụ đối tác',
      category: 'Pháp lý',
      assignee: 'Thu Hà',
      startDate: addDaysToIsoDate(today, -1),
      endDate: today,
      reminderDays: 1,
      completed: false,
      checklist: [
        { id: 'c7', text: 'Đọc điều khoản bảo mật dữ liệu', done: true },
        { id: 'c8', text: 'Xác nhận thời hạn thanh toán đợt 1', done: false },
      ],
      notes: 'Hạn cuối ký duyệt vào 17:00 hôm nay.',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'CV-104',
      title: 'Thiết lập quy trình nhắc việc tự động hàng tuần',
      category: 'Vận hành',
      assignee: 'Minh Anh',
      startDate: today,
      endDate: addDaysToIsoDate(today, 5),
      reminderDays: 2,
      completed: false,
      checklist: [
        { id: 'c9', text: 'Cấu hình ngưỡng nhắc trước 2 ngày', done: true },
        { id: 'c10', text: 'Bật thông báo trình duyệt cho nhóm', done: false },
      ],
      notes: 'Theo dõi độ chính xác của thông báo vào sáng thứ Hai.',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'CV-105',
      title: 'Khởi tạo biểu mẫu nhập liệu công việc chuẩn hóa',
      category: 'Kế hoạch',
      assignee: 'Quốc Bảo',
      startDate: addDaysToIsoDate(today, -8),
      endDate: addDaysToIsoDate(today, -2),
      reminderDays: 1,
      completed: true,
      checklist: [
        { id: 'c11', text: 'Thống nhất cấu trúc 12 cột Google Sheets', done: true },
        { id: 'c12', text: 'Bàn giao hướng dẫn sử dụng cho nhân sự mới', done: true },
      ],
      notes: 'Đã hoàn thành và áp dụng cho toàn bộ phòng ban.',
      updatedAt: new Date().toISOString(),
    },
  ];
}

export function exportTasksToCsv(tasks: TaskItem[]): void {
  const headers = [
    'Mã công việc',
    'Tên công việc',
    'Danh mục',
    'Người phụ trách',
    'Ngày bắt đầu',
    'Ngày kết thúc',
    'Nhắc trước (ngày)',
    'Trạng thái',
    'Tiến độ checklist (%)',
    'Chi tiết checklist',
    'Ghi chú',
    'Cập nhật lúc',
  ];

  const rows = tasks.map((t) => {
    const progress = getChecklistProgress(t.checklist);
    const status = getTaskStatus(t);
    const statusLabel =
      status === 'completed'
        ? 'Hoàn thành'
        : status === 'overdue'
          ? 'Quá hạn'
          : status === 'due_soon'
            ? 'Sắp đến hạn'
            : 'Đang thực hiện';
    const checklistText = t.checklist
      .map((c) => `${c.done ? '[x]' : '[ ]'} ${c.text}`)
      .join(' | ');

    return [
      t.id,
      t.title,
      t.category,
      t.assignee,
      t.startDate,
      t.endDate,
      String(t.reminderDays),
      statusLabel,
      `${progress.percent}%`,
      checklistText,
      t.notes,
      t.updatedAt,
    ];
  });

  const escapeCell = (val: string) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const csvContent =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `bang-cong-viec-${getTodayIsoDate()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const DEFAULT_CATEGORIES = [
  'Kế hoạch',
  'Kỹ thuật',
  'Vận hành',
  'Pháp lý',
  'Kinh doanh',
  'Nhân sự',
  'Tài chính',
  'Marketing',
];

export function getAvailableCategories(tasks: TaskItem[]): string[] {
  const seen = new Set<string>(DEFAULT_CATEGORIES);
  tasks.forEach((t) => {
    const c = t.category?.trim();
    if (c) seen.add(c);
  });
  return Array.from(seen);
}

