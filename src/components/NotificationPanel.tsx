import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  CheckCheck,
  Clock,
  Send,
  Volume2,
} from 'lucide-react';
import {
  NotificationItem,
  NotificationSettings,
  TaskItem,
} from '../types/task';
import {
  formatDateVn,
  formatTimeVn,
  getRemainingDaysLabel,
  getTaskStatus,
} from '../utils/taskHelpers';

interface NotificationPanelProps {
  tasks: TaskItem[];
  notifications: NotificationItem[];
  settings: NotificationSettings;
  desktopPermission: NotificationPermission | 'unsupported';
  onRequestDesktopPermission: () => Promise<void>;
  onUpdateSettings: (next: Partial<NotificationSettings>) => void;
  onRunCheckNow: () => void;
  onMarkAllRead: () => void;
  onTestSound: () => void;
  onTestWebhook: (url: string) => Promise<{ ok: boolean; message: string }>;
  onSelectTaskFilter: (filter: 'due_soon' | 'overdue') => void;
}

export const NotificationPanel: React.FC<NotificationPanelProps> = ({
  tasks,
  notifications,
  settings,
  desktopPermission,
  onRequestDesktopPermission,
  onUpdateSettings,
  onRunCheckNow,
  onMarkAllRead,
  onTestSound,
  onTestWebhook,
  onSelectTaskFilter,
}) => {
  const [webhookStatus, setWebhookStatus] = useState<string | null>(null);
  const [isTestingWebhook, setIsTestingWebhook] = useState(false);

  const urgentTasks = tasks
    .filter((t) => {
      const s = getTaskStatus(t);
      return s === 'overdue' || s === 'due_soon';
    })
    .sort((a, b) => a.endDate.localeCompare(b.endDate));

  const handleTestWebhookClick = async () => {
    if (!settings.webhookUrl.trim()) return;
    setIsTestingWebhook(true);
    setWebhookStatus(null);
    try {
      const res = await onTestWebhook(settings.webhookUrl.trim());
      setWebhookStatus(res.message);
    } finally {
      setIsTestingWebhook(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Settings Grid */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-md shadow-slate-900/5">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Cấu hình nhắc hạn & Tự động gửi thông báo
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Hệ thống tự động quét các công việc sắp đến hạn và quá hạn để gửi thông báo trình duyệt, âm thanh cảnh báo và webhook.
            </p>
          </div>
          <button
            type="button"
            onClick={onRunCheckNow}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Quét nhắc hạn ngay</span>
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* Desktop Notification */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">
                Thông báo màn hình (Desktop)
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                {desktopPermission === 'granted'
                  ? 'Đã cấp quyền'
                  : desktopPermission === 'denied'
                    ? 'Đang bị chặn'
                    : desktopPermission === 'unsupported'
                      ? 'Không hỗ trợ'
                      : 'Chưa cấp quyền'}
              </span>
            </div>
            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={settings.desktopEnabled}
                onChange={(e) =>
                  onUpdateSettings({ desktopEnabled: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>Tự động bật thông báo hệ thống khi sắp đến hạn</span>
            </label>
            {desktopPermission !== 'granted' && desktopPermission !== 'unsupported' && (
              <button
                type="button"
                onClick={onRequestDesktopPermission}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100"
              >
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cấp quyền thông báo trình duyệt</span>
              </button>
            )}
          </div>

          {/* Sound & Check Frequency */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">
                Âm báo & Tần suất kiểm tra
              </span>
              <button
                type="button"
                onClick={onTestSound}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Nghe thử</span>
              </button>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(e) =>
                  onUpdateSettings({ soundEnabled: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>Phát chuông nhẹ khi phát hiện việc đến hạn mới</span>
            </label>

            <div className="flex items-center gap-2 pt-1">
              <label
                htmlFor="notif-interval"
                className="text-xs text-slate-500 whitespace-nowrap"
              >
                Quét tự động:
              </label>
              <select
                id="notif-interval"
                value={settings.autoCheckIntervalSec}
                onChange={(e) =>
                  onUpdateSettings({ autoCheckIntervalSec: Number(e.target.value) })
                }
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value={30}>Mỗi 30 giây</option>
                <option value={60}>Mỗi 1 phút</option>
                <option value={300}>Mỗi 5 phút</option>
              </select>
            </div>
          </div>

          {/* Webhook Integration */}
          <div className="space-y-2.5">
            <label
              htmlFor="webhook-url"
              className="block text-xs font-semibold text-slate-800"
            >
              Webhook gửi thông báo (Slack / Google Chat / Discord)
            </label>
            <div className="flex gap-2">
              <input
                id="webhook-url"
                type="url"
                value={settings.webhookUrl}
                onChange={(e) =>
                  onUpdateSettings({ webhookUrl: e.target.value })
                }
                placeholder="https://hooks.slack.com/services/..."
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleTestWebhookClick}
                disabled={!settings.webhookUrl.trim() || isTestingWebhook}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isTestingWebhook ? 'Đang gửi...' : 'Gửi thử'}</span>
              </button>
            </div>
            {webhookStatus && (
              <p className="text-[11px] text-slate-600">{webhookStatus}</p>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Urgent Tasks Watchlist */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-md shadow-slate-900/5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Công việc cần nhắc hạn ({urgentTasks.length})
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Tổng hợp các đầu việc quá hạn và sắp đến hạn chót.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectTaskFilter('due_soon')}
                className="text-xs font-medium text-amber-700 hover:underline"
              >
                Xem sắp đến hạn
              </button>
              <span aria-hidden="true" className="text-slate-300">
                |
              </span>
              <button
                type="button"
                onClick={() => onSelectTaskFilter('overdue')}
                className="text-xs font-medium text-red-700 hover:underline"
              >
                Xem quá hạn
              </button>
            </div>
          </div>

          {urgentTasks.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Hiện tại không có công việc nào sắp đến hạn hoặc quá hạn.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {urgentTasks.map((task) => {
                const status = getTaskStatus(task);
                return (
                  <li
                    key={task.id}
                    className="flex items-start justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {status === 'overdue' ? (
                          <AlertTriangle
                            className="h-3.5 w-3.5 shrink-0 text-red-600"
                            aria-hidden="true"
                          />
                        ) : (
                          <Clock
                            className="h-3.5 w-3.5 shrink-0 text-amber-600"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate text-sm font-medium text-slate-900">
                          {task.title}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                        <span className="font-mono">{task.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>{task.assignee}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Hạn {formatDateVn(task.endDate)}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 text-xs font-medium tabular-nums ${
                        status === 'overdue' ? 'text-red-700' : 'text-amber-700'
                      }`}
                    >
                      {getRemainingDaysLabel(task)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Notification Log */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-md shadow-slate-900/5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Lịch sử thông báo tự động
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Nhật ký nhắc việc và đồng bộ Google Sheets trong phiên làm việc.
              </p>
            </div>
            {notifications.some((n) => !n.read) && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Đánh dấu đã đọc</span>
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Chưa có thông báo mới. Hệ thống sẽ ghi nhận tại đây khi có nhắc hạn hoặc đồng bộ.
            </div>
          ) : (
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {notifications.map((item) => (
                <li
                  key={item.id}
                  className={`flex items-start justify-between gap-3 py-3 ${
                    item.read ? 'opacity-70' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          item.type === 'overdue'
                            ? 'text-red-700'
                            : item.type === 'due_soon'
                              ? 'text-amber-700'
                              : item.type === 'sync'
                                ? 'text-emerald-700'
                                : 'text-slate-700'
                        }`}
                      >
                        {item.type === 'overdue'
                          ? 'Cảnh báo quá hạn'
                          : item.type === 'due_soon'
                            ? 'Nhắc việc sắp đến hạn'
                            : item.type === 'sync'
                              ? 'Đồng bộ Google Sheets'
                              : 'Hệ thống'}
                      </span>
                      {!item.read && (
                        <span className="text-[11px] font-medium text-blue-700">
                          · Mới
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">
                      {item.message}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                    {formatTimeVn(item.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
