import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Bell,
  Plus,
  X,
} from 'lucide-react';
import { ConfirmSyncModal } from './components/ConfirmSyncModal';
import { NotificationPanel } from './components/NotificationPanel';
import { SheetsSyncPanel } from './components/SheetsSyncPanel';
import { FilterStatus, SummaryCards } from './components/SummaryCards';
import { TaskFormModal } from './components/TaskFormModal';
import { TaskTableAndChecklist } from './components/TaskTableAndChecklist';
import { TimelineView } from './components/TimelineView';
import {
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/googleAuth';
import {
  createTaskSpreadsheet,
  fetchTasksFromSheet,
  getSpreadsheetMetadata,
  SheetsApiError,
  syncTasksToSheet,
} from './services/googleSheets';
import {
  NotificationItem,
  NotificationSettings,
  PendingSyncConfirmation,
  SheetConnection,
  TaskItem,
} from './types/task';
import {
  createDefaultTasks,
  extractSpreadsheetId,
  formatDateVn,
  generateId,
  getAvailableCategories,
  getRemainingDaysLabel,
  getTaskStatus,
  getTodayIsoDate,
} from './utils/taskHelpers';

type ActiveTab = 'tasks' | 'schedule' | 'notifications' | 'sheets';

const STORAGE_KEYS = {
  TASKS: 'tasksheet_tasks_v1',
  CONNECTION: 'tasksheet_connection_v1',
  NOTIF_SETTINGS: 'tasksheet_notif_settings_v1',
};

const DEFAULT_NOTIF_SETTINGS: NotificationSettings = {
  desktopEnabled: true,
  soundEnabled: true,
  autoCheckIntervalSec: 60,
  defaultReminderDays: 2,
  webhookUrl: '',
};

function playSoftReminderChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.08, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    playTone(587.33, 0, 0.18);
    playTone(880, 0.14, 0.25);
  } catch {
    // Ignore audio context restrictions before user gesture
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('tasks');

  // Tasks state (persisted locally so user doesn't lose draft work)
  const [tasks, setTasks] = useState<TaskItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.TASKS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return createDefaultTasks();
  });

  // Google Auth state (token strictly kept in memory via googleAuth.ts)
  const [user, setUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Google Sheet connection metadata (no access tokens stored here)
  const [connection, setConnection] = useState<SheetConnection | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CONNECTION);
      if (saved) return JSON.parse(saved) as SheetConnection;
    } catch {
      // ignore
    }
    return null;
  });

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [pendingLocalChanges, setPendingLocalChanges] = useState(0);
  const [pendingSyncModal, setPendingSyncModal] =
    useState<PendingSyncConfirmation | null>(null);

  // UI filters & modals
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);

  // Notifications & automatic deadline checks
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.NOTIF_SETTINGS);
      if (saved) return { ...DEFAULT_NOTIF_SETTINGS, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return DEFAULT_NOTIF_SETTINGS;
  });
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [desktopPermission, setDesktopPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission;
  });
  const [toastMessage, setToastMessage] = useState<{
    id: string;
    title: string;
    detail: string;
    tone: 'info' | 'success' | 'warning' | 'error';
  } | null>(null);

  const alertedTaskKeysRef = useRef<Set<string>>(new Set());

  // Persist tasks, connection metadata, and notification settings
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
    } catch {
      // ignore
    }
  }, [tasks]);

  useEffect(() => {
    try {
      if (connection) {
        localStorage.setItem(STORAGE_KEYS.CONNECTION, JSON.stringify(connection));
      } else {
        localStorage.removeItem(STORAGE_KEYS.CONNECTION);
      }
    } catch {
      // ignore
    }
  }, [connection]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.NOTIF_SETTINGS,
        JSON.stringify(notifSettings)
      );
    } catch {
      // ignore
    }
  }, [notifSettings]);

  const showToast = useCallback(
    (
      title: string,
      detail: string,
      tone: 'info' | 'success' | 'warning' | 'error' = 'info'
    ) => {
      const id = generateId('TOAST');
      setToastMessage({ id, title, detail, tone });
    },
    []
  );

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 5000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const pushNotificationItem = useCallback(
    (item: Omit<NotificationItem, 'id' | 'createdAt' | 'read'>) => {
      setNotifications((prev) => [
        {
          ...item,
          id: generateId('NTF'),
          createdAt: new Date().toISOString(),
          read: false,
        },
        ...prev.slice(0, 49),
      ]);
    },
    []
  );

  // Firebase Auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser) => {
        setUser(authedUser);
        setNeedsAuth(false);
      },
      (firebaseUser) => {
        setUser(firebaseUser);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const availableCategories = useMemo(
    () => getAvailableCategories(tasks),
    [tasks]
  );

  // Compute summary metrics
  const counts = useMemo(() => {
    const today = getTodayIsoDate();
    let completed = 0;
    let dueSoon = 0;
    let overdue = 0;
    let inProgress = 0;

    tasks.forEach((task) => {
      const status = getTaskStatus(task, today);
      if (status === 'completed') completed += 1;
      else if (status === 'overdue') overdue += 1;
      else if (status === 'due_soon') dueSoon += 1;
      else inProgress += 1;
    });

    return {
      total: tasks.length,
      completed,
      dueSoon,
      overdue,
      inProgress,
    };
  }, [tasks]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Pull read-only data from Google Sheets
  const handlePullFromSheet = useCallback(
    async (silent = false) => {
      if (!connection) return;
      const token = await getAccessToken();
      if (!token) {
        setNeedsAuth(true);
        if (!silent) {
          setSyncError('Phiên Google đã hết hạn. Vui lòng đăng nhập lại bằng Google.');
        }
        return;
      }

      setIsSyncing(true);
      if (!silent) setSyncError(null);
      try {
        const { tasks: remoteTasks, isEmptySheet } = await fetchTasksFromSheet(
          token,
          connection.spreadsheetId,
          connection.sheetTitle
        );

        if (!isEmptySheet) {
          setTasks(remoteTasks);
          setPendingLocalChanges(0);
        }

        const syncedAt = new Date().toISOString();
        setConnection((prev) =>
          prev ? { ...prev, lastSyncedAt: syncedAt } : prev
        );

        if (!silent) {
          pushNotificationItem({
            type: 'sync',
            message: isEmptySheet
              ? `Trang tính "${connection.sheetTitle}" hiện chưa có dữ liệu.`
              : `Đã đồng bộ ${remoteTasks.length} công việc từ Google Sheet "${connection.spreadsheetTitle}".`,
          });
          showToast(
            'Đã đồng bộ từ Google Sheets',
            isEmptySheet
              ? 'Trang tính hiện đang trống.'
              : `Đã cập nhật ${remoteTasks.length} công việc mới nhất.`,
            'success'
          );
        }
      } catch (err) {
        const msg =
          err instanceof SheetsApiError && err.status === 401
            ? 'Mã truy cập Google đã hết hạn, vui lòng nhấn Sign in with Google lại.'
            : err instanceof Error
              ? err.message
              : 'Không thể đọc dữ liệu từ Google Sheets.';
        if (err instanceof SheetsApiError && err.status === 401) {
          setNeedsAuth(true);
        }
        setSyncError(msg);
        if (!silent) showToast('Lỗi đồng bộ Google Sheets', msg, 'error');
      } finally {
        setIsSyncing(false);
      }
    },
    [connection, pushNotificationItem, showToast]
  );

  // Auto-sync interval (read-only polling when connected & no unpushed local edits)
  useEffect(() => {
    if (!connection || !connection.autoSyncEnabled || needsAuth) return;
    const ms = Math.max(10, connection.syncIntervalSec) * 1000;
    const timer = setInterval(() => {
      if (pendingLocalChanges === 0 && !pendingSyncModal) {
        void handlePullFromSheet(true);
      }
    }, ms);
    return () => clearInterval(timer);
  }, [
    connection,
    needsAuth,
    pendingLocalChanges,
    pendingSyncModal,
    handlePullFromSheet,
  ]);

  // Automatic deadline monitor & notification dispatcher
  const runDeadlineCheck = useCallback(
    async (manualTrigger = false) => {
      const today = getTodayIsoDate();
      const newlyTriggered: { task: TaskItem; status: 'overdue' | 'due_soon' }[] =
        [];

      tasks.forEach((task) => {
        const status = getTaskStatus(task, today);
        if (status !== 'overdue' && status !== 'due_soon') return;
        const dedupKey = `${task.id}:${status}:${today}`;
        if (manualTrigger || !alertedTaskKeysRef.current.has(dedupKey)) {
          alertedTaskKeysRef.current.add(dedupKey);
          newlyTriggered.push({ task, status });
        }
      });

      if (newlyTriggered.length === 0) {
        if (manualTrigger) {
          showToast(
            'Kiểm tra nhắc hạn hoàn tất',
            'Không phát hiện thêm công việc nào sắp đến hạn hoặc quá hạn.',
            'info'
          );
        }
        return;
      }

      newlyTriggered.forEach(({ task, status }) => {
        const label = getRemainingDaysLabel(task, today);
        const msg = `[${task.id}] ${task.title} — ${label} (Hạn: ${formatDateVn(
          task.endDate
        )}, Phụ trách: ${task.assignee})`;

        pushNotificationItem({
          taskId: task.id,
          taskTitle: task.title,
          type: status,
          message: msg,
        });
      });

      const first = newlyTriggered[0];
      const summaryLine =
        newlyTriggered.length === 1
          ? `${first.task.title} (${getRemainingDaysLabel(first.task, today)})`
          : `Có ${newlyTriggered.length} công việc cần chú ý hạn chót.`;

      showToast(
        first.status === 'overdue' ? 'Cảnh báo công việc quá hạn' : 'Nhắc việc sắp đến hạn',
        summaryLine,
        'warning'
      );

      if (notifSettings.soundEnabled) {
        playSoftReminderChime();
      }

      if (
        notifSettings.desktopEnabled &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification('TaskSheet — Nhắc hạn công việc', {
            body: summaryLine,
          });
        } catch {
          // ignore desktop notification failure
        }
      }

      if (notifSettings.webhookUrl.trim()) {
        const lines = newlyTriggered
          .map(
            ({ task }) =>
              `• [${task.id}] ${task.title} — ${getRemainingDaysLabel(
                task,
                today
              )} (Hạn: ${formatDateVn(task.endDate)})`
          )
          .join('\n');
        try {
          await fetch(notifSettings.webhookUrl.trim(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: `Nhắc hạn công việc từ TaskSheet:\n${lines}`,
            }),
          });
        } catch {
          // Webhook endpoint may block browser CORS; ignore silently on background checks
        }
      }
    },
    [tasks, notifSettings, pushNotificationItem, showToast]
  );

  useEffect(() => {
    const initialTimer = setTimeout(() => {
      void runDeadlineCheck(false);
    }, 1200);
    const interval = setInterval(() => {
      void runDeadlineCheck(false);
    }, Math.max(15, notifSettings.autoCheckIntervalSec) * 1000);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [runDeadlineCheck, notifSettings.autoCheckIntervalSec]);

  // Auth handlers
  const handleLogin = async () => {
    setIsLoggingIn(true);
    setSyncError(null);
    try {
      const res = await googleSignIn();
      if (res) {
        setUser(res.user);
        setNeedsAuth(false);
        showToast(
          'Đăng nhập Google thành công',
          `Đã xác thực tài khoản ${res.user.email || 'Google'}.`,
          'success'
        );
        if (connection) {
          const { tasks: remoteTasks, isEmptySheet } = await fetchTasksFromSheet(
            res.accessToken,
            connection.spreadsheetId,
            connection.sheetTitle
          );
          if (!isEmptySheet) {
            setTasks(remoteTasks);
            setPendingLocalChanges(0);
          }
          setConnection((prev) =>
            prev ? { ...prev, lastSyncedAt: new Date().toISOString() } : prev
          );
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Đăng nhập Google thất bại.';
      setSyncError(msg);
      showToast('Đăng nhập không thành công', msg, 'error');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setNeedsAuth(true);
    showToast('Đã đăng xuất', 'Phiên Google Sheets đã được đóng.', 'info');
  };

  // Sheets setup handlers
  const handleCreateNewSheet = async (title: string) => {
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      setSyncError('Vui lòng đăng nhập lại với Google.');
      return;
    }
    setIsSyncing(true);
    setSyncError(null);
    try {
      const meta = await createTaskSpreadsheet(token, title, tasks);
      const nextConn: SheetConnection = {
        spreadsheetId: meta.spreadsheetId,
        spreadsheetTitle: meta.spreadsheetTitle,
        spreadsheetUrl: meta.spreadsheetUrl,
        sheetTitle: meta.sheets[0]?.title || 'DanhSachCongViec',
        availableSheets: meta.sheets.map((s) => s.title),
        lastSyncedAt: new Date().toISOString(),
        autoSyncEnabled: true,
        syncIntervalSec: 30,
      };
      setConnection(nextConn);
      setPendingLocalChanges(0);
      pushNotificationItem({
        type: 'sync',
        message: `Đã tạo mới và đồng bộ ${tasks.length} công việc lên Google Sheet "${meta.spreadsheetTitle}".`,
      });
      showToast(
        'Đã tạo Google Sheet mới',
        `Đã lưu ${tasks.length} công việc vào "${meta.spreadsheetTitle}".`,
        'success'
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Không thể tạo Google Sheet mới.';
      setSyncError(msg);
      showToast('Lỗi tạo Google Sheet', msg, 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleConnectExistingSheet = async (urlOrId: string) => {
    const spreadsheetId = extractSpreadsheetId(urlOrId);
    if (!spreadsheetId) {
      setSyncError('Vui lòng nhập đường dẫn hoặc ID bảng tính hợp lệ.');
      return;
    }
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      setSyncError('Vui lòng đăng nhập lại với Google.');
      return;
    }

    setIsSyncing(true);
    setSyncError(null);
    try {
      const meta = await getSpreadsheetMetadata(token, spreadsheetId);
      const firstTab = meta.sheets[0]?.title;
      if (!firstTab) {
        throw new Error('Không tìm thấy trang tính nào trong file Google Sheets này.');
      }

      const { tasks: remoteTasks, isEmptySheet } = await fetchTasksFromSheet(
        token,
        meta.spreadsheetId,
        firstTab
      );

      if (!isEmptySheet) {
        setTasks(remoteTasks);
        setPendingLocalChanges(0);
      }

      setConnection({
        spreadsheetId: meta.spreadsheetId,
        spreadsheetTitle: meta.spreadsheetTitle,
        spreadsheetUrl: meta.spreadsheetUrl,
        sheetTitle: firstTab,
        availableSheets: meta.sheets.map((s) => s.title),
        lastSyncedAt: new Date().toISOString(),
        autoSyncEnabled: true,
        syncIntervalSec: 30,
      });

      pushNotificationItem({
        type: 'sync',
        message: `Đã kết nối với Google Sheet "${meta.spreadsheetTitle}" (tab "${firstTab}").`,
      });
      showToast(
        'Kết nối Google Sheet thành công',
        isEmptySheet
          ? `Đã kết nối "${meta.spreadsheetTitle}". Trang tính hiện chưa có dữ liệu.`
          : `Đã tải ${remoteTasks.length} công việc từ tab "${firstTab}".`,
        'success'
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể kết nối Google Sheet. Kiểm tra quyền truy cập hoặc ID.';
      setSyncError(msg);
      showToast('Lỗi kết nối Google Sheet', msg, 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleChangeSheetTab = async (sheetTitle: string) => {
    if (!connection) return;
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setIsSyncing(true);
    setSyncError(null);
    try {
      const { tasks: remoteTasks, isEmptySheet } = await fetchTasksFromSheet(
        token,
        connection.spreadsheetId,
        sheetTitle
      );
      if (!isEmptySheet) {
        setTasks(remoteTasks);
        setPendingLocalChanges(0);
      }
      setConnection((prev) =>
        prev
          ? { ...prev, sheetTitle, lastSyncedAt: new Date().toISOString() }
          : prev
      );
      showToast(
        'Đã chuyển trang tính',
        `Đang đồng bộ với tab "${sheetTitle}".`,
        'success'
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Không thể đọc tab đã chọn.';
      setSyncError(msg);
    } finally {
      setIsSyncing(false);
    }
  };

  // Explicit confirmation workflow before ANY mutating/deleting Google Sheets API call
  const applyTaskMutation = (
    nextTasks: TaskItem[],
    syncConfirmation: Omit<PendingSyncConfirmation, 'nextTasks'>
  ) => {
    if (connection && !needsAuth) {
      setPendingSyncModal({
        ...syncConfirmation,
        nextTasks,
      });
    } else {
      setTasks(nextTasks);
      if (connection) {
        setPendingLocalChanges((c) => c + 1);
      }
    }
  };

  const handleConfirmSyncWrite = async () => {
    if (!pendingSyncModal || !connection) return;
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      setSyncError('Phiên Google đã hết hạn. Vui lòng đăng nhập lại để ghi dữ liệu.');
      setPendingSyncModal(null);
      return;
    }

    setIsSyncing(true);
    setSyncError(null);
    try {
      await syncTasksToSheet(
        token,
        connection.spreadsheetId,
        connection.sheetTitle,
        pendingSyncModal.nextTasks
      );
      setTasks(pendingSyncModal.nextTasks);
      setPendingLocalChanges(0);
      setConnection((prev) =>
        prev ? { ...prev, lastSyncedAt: new Date().toISOString() } : prev
      );
      pushNotificationItem({
        type: 'sync',
        message: `${pendingSyncModal.title} — Đã ghi ${pendingSyncModal.nextTasks.length} công việc lên Google Sheet "${connection.spreadsheetTitle}".`,
      });
      showToast(
        'Đã lưu lên Google Sheets',
        `Đồng bộ thành công ${pendingSyncModal.nextTasks.length} công việc.`,
        'success'
      );
      setPendingSyncModal(null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Không thể ghi dữ liệu lên Google Sheets.';
      setSyncError(msg);
      showToast('Lỗi ghi Google Sheets', msg, 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSaveLocalOnlyFromModal = () => {
    if (!pendingSyncModal) return;
    setTasks(pendingSyncModal.nextTasks);
    setPendingLocalChanges((c) => c + 1);
    setPendingSyncModal(null);
    showToast(
      'Đã lưu cục bộ',
      'Thay đổi chưa được đẩy lên Google Sheets.',
      'info'
    );
  };

  // Task CRUD handlers
  const handleQuickAddTask = (newTask: TaskItem) => {
    const nextTasks = [newTask, ...tasks];
    applyTaskMutation(nextTasks, {
      actionType: 'create_task',
      title: 'Thêm công việc mới lên Google Sheets',
      description: `Bạn có muốn lưu công việc "${newTask.title}" vào Google Sheets ngay bây giờ không?`,
      affectedSummary: [
        `Thêm dòng mới: [${newTask.id}] ${newTask.title}`,
        `Thời hạn: ${formatDateVn(newTask.startDate)} → ${formatDateVn(newTask.endDate)}`,
        `Phụ trách: ${newTask.assignee} · Nhắc trước ${newTask.reminderDays} ngày`,
      ],
    });
  };

  const handleSaveTaskFromModal = (task: TaskItem, isNew: boolean) => {
    setIsTaskModalOpen(false);
    setEditingTask(null);

    const nextTasks = isNew
      ? [task, ...tasks]
      : tasks.map((t) => (t.id === task.id ? task : t));

    applyTaskMutation(nextTasks, {
      actionType: isNew ? 'create_task' : 'update_task',
      title: isNew
        ? 'Lưu công việc mới lên Google Sheets'
        : 'Cập nhật công việc trên Google Sheets',
      description: isNew
        ? `Xác nhận thêm công việc "${task.title}" vào bảng tính Google Sheets.`
        : `Xác nhận ghi đè cập nhật cho công việc "${task.title}" trên Google Sheets.`,
      affectedSummary: [
        `Công việc: [${task.id}] ${task.title}`,
        `Thời hạn: ${formatDateVn(task.startDate)} → ${formatDateVn(task.endDate)}`,
        `Checklist: ${task.checklist.filter((c) => c.done).length}/${task.checklist.length} mục hoàn thành`,
      ],
    });
  };

  const handleDeleteTask = (task: TaskItem) => {
    const nextTasks = tasks.filter((t) => t.id !== task.id);
    if (connection && !needsAuth) {
      setPendingSyncModal({
        actionType: 'delete_task',
        title: 'Xóa công việc khỏi Google Sheets',
        description: `Thao tác này sẽ xóa vĩnh viễn công việc "${task.title}" khỏi trang tính "${connection.sheetTitle}" trên Google Sheets.`,
        affectedSummary: [
          `Xóa dòng công việc: [${task.id}] ${task.title}`,
          `Số công việc còn lại sau khi xóa: ${nextTasks.length}`,
        ],
        nextTasks,
      });
    } else {
      setTasks(nextTasks);
      if (connection) setPendingLocalChanges((c) => c + 1);
      showToast('Đã xóa công việc', `Đã xóa "${task.title}".`, 'info');
    }
  };

  const handleToggleTaskComplete = (task: TaskItem) => {
    const nextCompleted = !task.completed;
    const nextTasks = tasks.map((t) =>
      t.id === task.id
        ? { ...t, completed: nextCompleted, updatedAt: new Date().toISOString() }
        : t
    );

    applyTaskMutation(nextTasks, {
      actionType: 'toggle_task',
      title: 'Cập nhật trạng thái hoàn thành trên Google Sheets',
      description: `Xác nhận đổi trạng thái công việc "${task.title}" sang ${
        nextCompleted ? 'Hoàn thành' : 'Chưa hoàn thành'
      } trên Google Sheets.`,
      affectedSummary: [
        `[${task.id}] ${task.title}`,
        `Trạng thái mới: ${nextCompleted ? 'Hoàn thành (TRUE)' : 'Đang thực hiện (FALSE)'}`,
      ],
    });
  };

  const handleToggleChecklistItem = (task: TaskItem, checklistItemId: string) => {
    const updatedChecklist = task.checklist.map((item) =>
      item.id === checklistItemId ? { ...item, done: !item.done } : item
    );
    const allDone =
      updatedChecklist.length > 0 && updatedChecklist.every((item) => item.done);

    const nextTasks = tasks.map((t) =>
      t.id === task.id
        ? {
            ...t,
            checklist: updatedChecklist,
            completed: allDone ? true : t.completed,
            updatedAt: new Date().toISOString(),
          }
        : t
    );

    applyTaskMutation(nextTasks, {
      actionType: 'update_task',
      title: 'Cập nhật checklist trên Google Sheets',
      description: `Lưu thay đổi checklist của công việc "${task.title}" lên Google Sheets.`,
      affectedSummary: [
        `[${task.id}] ${task.title}`,
        `Checklist mới: ${updatedChecklist.filter((i) => i.done).length}/${
          updatedChecklist.length
        } mục xong`,
      ],
    });
  };

  const handleAddChecklistItem = (task: TaskItem, text: string) => {
    const updatedChecklist = [
      ...task.checklist,
      { id: generateId('CK'), text, done: false },
    ];
    const nextTasks = tasks.map((t) =>
      t.id === task.id
        ? { ...t, checklist: updatedChecklist, updatedAt: new Date().toISOString() }
        : t
    );

    applyTaskMutation(nextTasks, {
      actionType: 'update_task',
      title: 'Thêm mục checklist lên Google Sheets',
      description: `Lưu mục checklist mới "${text}" cho công việc "${task.title}" lên Google Sheets.`,
      affectedSummary: [
        `[${task.id}] ${task.title}`,
        `Thêm mục mới: "${text}"`,
      ],
    });
  };

  const handleDeleteChecklistItem = (task: TaskItem, checklistItemId: string) => {
    const target = task.checklist.find((c) => c.id === checklistItemId);
    const updatedChecklist = task.checklist.filter((c) => c.id !== checklistItemId);
    const nextTasks = tasks.map((t) =>
      t.id === task.id
        ? { ...t, checklist: updatedChecklist, updatedAt: new Date().toISOString() }
        : t
    );

    applyTaskMutation(nextTasks, {
      actionType: 'update_task',
      title: 'Xóa mục checklist trên Google Sheets',
      description: `Xác nhận xóa mục "${target?.text || ''}" khỏi công việc "${task.title}" trên Google Sheets.`,
      affectedSummary: [
        `[${task.id}] ${task.title}`,
        `Xóa mục checklist: "${target?.text || ''}"`,
      ],
    });
  };

  const handleCompleteAllChecklist = (task: TaskItem) => {
    const updatedChecklist = task.checklist.map((c) => ({ ...c, done: true }));
    const nextTasks = tasks.map((t) =>
      t.id === task.id
        ? {
            ...t,
            checklist: updatedChecklist,
            completed: true,
            updatedAt: new Date().toISOString(),
          }
        : t
    );

    applyTaskMutation(nextTasks, {
      actionType: 'update_task',
      title: 'Hoàn tất toàn bộ checklist trên Google Sheets',
      description: `Đánh dấu xong tất cả ${updatedChecklist.length} mục checklist và hoàn thành công việc "${task.title}" trên Google Sheets.`,
      affectedSummary: [
        `[${task.id}] ${task.title}`,
        `Hoàn thành 100% (${updatedChecklist.length}/${updatedChecklist.length} mục)`,
      ],
    });
  };

  const handleRequestPushAllToSheet = () => {
    if (!connection) return;
    setPendingSyncModal({
      actionType: 'push_all',
      title: 'Ghi toàn bộ danh sách công việc lên Google Sheets',
      description: `Thao tác này sẽ cập nhật toàn bộ dữ liệu trên trang tính "${connection.sheetTitle}" bằng ${tasks.length} công việc hiện tại.`,
      affectedSummary: [
        `Tổng số công việc sẽ đồng bộ: ${tasks.length} dòng`,
        `Hoàn thành: ${counts.completed} · Sắp đến hạn: ${counts.dueSoon} · Quá hạn: ${counts.overdue}`,
      ],
      nextTasks: tasks,
    });
  };

  const handleRequestDesktopPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setDesktopPermission('unsupported');
      return;
    }
    const perm = await Notification.requestPermission();
    setDesktopPermission(perm);
    if (perm === 'granted') {
      new Notification('TaskSheet', {
        body: 'Thông báo nhắc hạn tự động đã được bật thành công.',
      });
    }
  };

  const handleTestWebhook = async (
    url: string
  ): Promise<{ ok: boolean; message: string }> => {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: `Thông báo thử nghiệm từ TaskSheet: Hiện có ${counts.dueSoon} việc sắp đến hạn và ${counts.overdue} việc quá hạn.`,
        }),
      });
      if (res.ok) {
        return { ok: true, message: 'Đã gửi thông báo thử nghiệm thành công.' };
      }
      return {
        ok: false,
        message: `Webhook phản hồi mã lỗi ${res.status}. Kiểm tra lại đường dẫn.`,
      };
    } catch {
      return {
        ok: false,
        message:
          'Không thể gửi trực tiếp từ trình duyệt do chính sách CORS của đích webhook.',
      };
    }
  };

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'tasks', label: 'Công việc' },
    { id: 'schedule', label: 'Lịch trình' },
    {
      id: 'notifications',
      label:
        unreadNotificationsCount > 0
          ? `Nhắc hạn (${unreadNotificationsCount})`
          : 'Nhắc hạn',
    },
    { id: 'sheets', label: 'Google Sheets' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#004888] bg-[#005BAA] text-white shadow-md shadow-[#005BAA]/25">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className="font-display text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            TaskSheet
          </button>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden items-center gap-7 md:flex"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`border-b-2 py-5 text-base font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-white text-white'
                      : 'border-transparent text-blue-100/90 hover:border-blue-200/70 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setIsTaskModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#005BAA] shadow-xs transition-colors hover:bg-blue-50 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Thêm công việc</span>
            </button>
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <div className="flex items-center gap-1 overflow-x-auto border-t border-[#004888] bg-[#005BAA] px-4 py-2 md:hidden">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-[#005BAA] font-semibold'
                    : 'text-blue-100/90 hover:bg-[#004C91] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">

        {/* Summary KPI Cards: Always visible in main Tasks & Schedule views */}
        {(activeTab === 'tasks' || activeTab === 'schedule') && (
          <SummaryCards
            counts={counts}
            activeFilter={statusFilter}
            onSelectFilter={(nextFilter) => {
              setStatusFilter(nextFilter);
              if (activeTab !== 'tasks') setActiveTab('tasks');
            }}
          />
        )}

        {/* Active Tab View */}
        {activeTab === 'tasks' && (
          <TaskTableAndChecklist
            tasks={tasks}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            defaultReminderDays={notifSettings.defaultReminderDays}
            onQuickAddTask={handleQuickAddTask}
            onOpenCreateModal={() => {
              setEditingTask(null);
              setIsTaskModalOpen(true);
            }}
            onEditTask={(task) => {
              setEditingTask(task);
              setIsTaskModalOpen(true);
            }}
            onDeleteTask={handleDeleteTask}
            onToggleTaskComplete={handleToggleTaskComplete}
            onToggleChecklistItem={handleToggleChecklistItem}
            onAddChecklistItem={handleAddChecklistItem}
            onDeleteChecklistItem={handleDeleteChecklistItem}
            onCompleteAllChecklist={handleCompleteAllChecklist}
          />
        )}

        {activeTab === 'schedule' && (
          <TimelineView
            tasks={tasks}
            onEditTask={(task) => {
              setEditingTask(task);
              setIsTaskModalOpen(true);
            }}
          />
        )}

        {activeTab === 'notifications' && (
          <NotificationPanel
            tasks={tasks}
            notifications={notifications}
            settings={notifSettings}
            desktopPermission={desktopPermission}
            onRequestDesktopPermission={handleRequestDesktopPermission}
            onUpdateSettings={(next) =>
              setNotifSettings((prev) => ({ ...prev, ...next }))
            }
            onRunCheckNow={() => void runDeadlineCheck(true)}
            onMarkAllRead={() =>
              setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
            }
            onTestSound={playSoftReminderChime}
            onTestWebhook={handleTestWebhook}
            onSelectTaskFilter={(filter) => {
              setStatusFilter(filter);
              setActiveTab('tasks');
            }}
          />
        )}

        {activeTab === 'sheets' && (
          <SheetsSyncPanel
            user={user}
            needsAuth={needsAuth}
            isLoggingIn={isLoggingIn}
            isSyncing={isSyncing}
            connection={connection}
            pendingLocalChanges={pendingLocalChanges}
            syncError={syncError}
            onLogin={handleLogin}
            onLogout={handleLogout}
            onCreateNewSheet={handleCreateNewSheet}
            onConnectExistingSheet={handleConnectExistingSheet}
            onChangeSheetTab={handleChangeSheetTab}
            onPullFromSheet={() => handlePullFromSheet(false)}
            onRequestPushToSheet={handleRequestPushAllToSheet}
            onToggleAutoSync={(enabled) =>
              setConnection((prev) =>
                prev ? { ...prev, autoSyncEnabled: enabled } : prev
              )
            }
            onChangeSyncInterval={(seconds) =>
              setConnection((prev) =>
                prev ? { ...prev, syncIntervalSec: seconds } : prev
              )
            }
            onDisconnectSheet={() => {
              setConnection(null);
              setPendingLocalChanges(0);
              showToast(
                'Đã ngắt liên kết Google Sheet',
                'Dữ liệu hiện tại vẫn được giữ nguyên trên trình duyệt.',
                'info'
              );
            }}
          />
        )}
      </main>

      {/* Modals */}
      <TaskFormModal
        isOpen={isTaskModalOpen}
        editingTask={editingTask}
        availableCategories={availableCategories}
        defaultReminderDays={notifSettings.defaultReminderDays}
        onClose={() => {
          setIsTaskModalOpen(false);
          setEditingTask(null);
        }}
        onSave={handleSaveTaskFromModal}
      />

      <ConfirmSyncModal
        pendingAction={pendingSyncModal}
        spreadsheetTitle={connection?.spreadsheetTitle || ''}
        sheetTitle={connection?.sheetTitle || ''}
        isSubmitting={isSyncing}
        onConfirm={() => void handleConfirmSyncWrite()}
        onSaveLocalOnly={handleSaveLocalOnlyFromModal}
        onCancel={() => setPendingSyncModal(null)}
      />

      {/* Non-intrusive Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-5 z-40 flex max-w-sm items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-lg"
        >
          <Bell
            className={`mt-0.5 h-4 w-4 shrink-0 ${
              toastMessage.tone === 'error'
                ? 'text-red-600'
                : toastMessage.tone === 'warning'
                  ? 'text-amber-600'
                  : toastMessage.tone === 'success'
                    ? 'text-emerald-600'
                    : 'text-blue-600'
            }`}
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-900">
              {toastMessage.title}
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
              {toastMessage.detail}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Đóng thông báo"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
