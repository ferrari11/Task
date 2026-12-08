export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export type TaskHealthStatus = 'completed' | 'overdue' | 'due_soon' | 'in_progress';

export interface TaskItem {
  id: string;
  title: string;
  category: string;
  assignee: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  reminderDays: number;
  completed: boolean;
  checklist: ChecklistItem[];
  notes: string;
  updatedAt: string; // ISO timestamp
}

export interface SheetMetadata {
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  sheets: {
    sheetId: number;
    title: string;
  }[];
}

export interface SheetConnection {
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  sheetTitle: string;
  availableSheets: string[];
  lastSyncedAt: string | null;
  autoSyncEnabled: boolean;
  syncIntervalSec: number;
}

export interface NotificationItem {
  id: string;
  taskId?: string;
  taskTitle?: string;
  type: 'due_soon' | 'overdue' | 'sync' | 'system';
  message: string;
  createdAt: string;
  read: boolean;
}

export interface NotificationSettings {
  desktopEnabled: boolean;
  soundEnabled: boolean;
  autoCheckIntervalSec: number;
  defaultReminderDays: number;
  webhookUrl: string;
}

export interface PendingSyncConfirmation {
  actionType: 'push_all' | 'create_task' | 'update_task' | 'delete_task' | 'toggle_task';
  title: string;
  description: string;
  affectedSummary: string[];
  nextTasks: TaskItem[];
}
