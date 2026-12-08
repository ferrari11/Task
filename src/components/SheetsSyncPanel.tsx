import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  CheckCircle2,
  ExternalLink,
  FilePlus2,
  Link2,
  LogOut,
  RefreshCw,
  TableProperties,
  Unlink,
  UploadCloud,
} from 'lucide-react';
import { SHEET_HEADERS } from '../services/googleSheets';
import { SheetConnection } from '../types/task';
import { formatTimeVn } from '../utils/taskHelpers';
import { GoogleSignInButton } from './GoogleSignInButton';

interface SheetsSyncPanelProps {
  user: User | null;
  needsAuth: boolean;
  isLoggingIn: boolean;
  isSyncing: boolean;
  connection: SheetConnection | null;
  pendingLocalChanges: number;
  syncError: string | null;
  onLogin: () => void;
  onLogout: () => void;
  onCreateNewSheet: (title: string) => Promise<void>;
  onConnectExistingSheet: (urlOrId: string) => Promise<void>;
  onChangeSheetTab: (sheetTitle: string) => Promise<void>;
  onPullFromSheet: () => Promise<void>;
  onRequestPushToSheet: () => void;
  onToggleAutoSync: (enabled: boolean) => void;
  onChangeSyncInterval: (seconds: number) => void;
  onDisconnectSheet: () => void;
}

export const SheetsSyncPanel: React.FC<SheetsSyncPanelProps> = ({
  user,
  needsAuth,
  isLoggingIn,
  isSyncing,
  connection,
  pendingLocalChanges,
  syncError,
  onLogin,
  onLogout,
  onCreateNewSheet,
  onConnectExistingSheet,
  onChangeSheetTab,
  onPullFromSheet,
  onRequestPushToSheet,
  onToggleAutoSync,
  onChangeSyncInterval,
  onDisconnectSheet,
}) => {
  const [newSheetTitle, setNewSheetTitle] = useState('Bảng Công Việc 2026');
  const [existingUrlOrId, setExistingUrlOrId] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSheetTitle.trim()) return;
    setIsCreating(true);
    try {
      await onCreateNewSheet(newSheetTitle.trim());
    } finally {
      setIsCreating(false);
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!existingUrlOrId.trim()) return;
    setIsConnecting(true);
    try {
      await onConnectExistingSheet(existingUrlOrId.trim());
    } finally {
      setIsConnecting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Account & Connection Header */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-md shadow-slate-900/5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Kết nối tài khoản Google & API Google Sheets
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Đăng nhập bằng Google để tạo bảng tính mới hoặc liên kết với Google Sheet hiện có nhằm lưu trữ và đồng bộ danh sách công việc theo thời gian thực.
            </p>
          </div>

          {needsAuth ? (
            <GoogleSignInButton
              onClick={onLogin}
              loading={isLoggingIn}
              label="Sign in with Google"
            />
          ) : (
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-xs font-semibold text-slate-900">
                  {user?.displayName || 'Tài khoản Google'}
                </div>
                <div className="text-[11px] text-slate-500">{user?.email}</div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            </div>
          )}
        </div>

        {syncError && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {syncError}
          </div>
        )}
      </section>

      {/* Setup / Active Connection */}
      {!needsAuth && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Create New Sheet */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-md shadow-slate-900/5">
            <div className="flex items-center gap-2.5">
              <FilePlus2 className="h-4 w-4 text-blue-700" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">
                Tạo Google Sheet mới chuẩn cấu trúc
              </h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              Hệ thống tự động khởi tạo file Google Sheets với 12 cột chuẩn (Ngày bắt đầu, Ngày kết thúc, Nhắc hạn, Checklist, Tiến độ) và đẩy dữ liệu hiện tại lên trang tính.
            </p>

            <form onSubmit={handleCreate} className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={newSheetTitle}
                onChange={(e) => setNewSheetTitle(e.target.value)}
                placeholder="Nhập tên bảng tính Google Sheets..."
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isCreating || isSyncing || !newSheetTitle.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isCreating ? 'Đang khởi tạo...' : 'Tạo & Kết nối'}</span>
              </button>
            </form>
          </section>

          {/* Connect Existing Sheet */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-md shadow-slate-900/5">
            <div className="flex items-center gap-2.5">
              <Link2 className="h-4 w-4 text-slate-700" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">
                Kết nối Google Sheet có sẵn
              </h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              Dán đường dẫn URL hoặc Spreadsheet ID của bảng tính Google Sheets bạn đang quản lý để đọc tên các trang tính (tab) và đồng bộ trực tiếp.
            </p>

            <form onSubmit={handleConnect} className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={existingUrlOrId}
                onChange={(e) => setExistingUrlOrId(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isConnecting || isSyncing || !existingUrlOrId.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isConnecting ? 'Đang đọc...' : 'Kết nối Sheet'}</span>
              </button>
            </form>
          </section>
        </div>
      )}

      {/* Active Sheet Sync Control Panel */}
      {connection && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-md shadow-slate-900/5">
          <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>Đang liên kết với Google Sheets</span>
              </div>
              <h3 className="mt-1 text-base font-semibold text-slate-900">
                {connection.spreadsheetTitle}
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-mono">{connection.spreadsheetId}</span>
                <span aria-hidden="true">·</span>
                <span>Đồng bộ gần nhất: {formatTimeVn(connection.lastSyncedAt)}</span>
                {pendingLocalChanges > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-amber-700 tabular-nums">
                      {pendingLocalChanges} thay đổi cục bộ chưa đẩy lên Sheet
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={connection.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mở Google Sheet</span>
              </a>

              <button
                type="button"
                onClick={onPullFromSheet}
                disabled={isSyncing || needsAuth}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Tải dữ liệu từ Sheet</span>
              </button>

              <button
                type="button"
                onClick={onRequestPushToSheet}
                disabled={isSyncing || needsAuth}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lưu toàn bộ lên Sheet</span>
              </button>

              <button
                type="button"
                onClick={onDisconnectSheet}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 whitespace-nowrap shrink-0"
              >
                <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ngắt liên kết</span>
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
            <div>
              <label
                htmlFor="active-sheet-tab"
                className="block text-xs font-medium text-slate-700"
              >
                Trang tính (Sheet tab) đang đồng bộ
              </label>
              <select
                id="active-sheet-tab"
                value={connection.sheetTitle}
                onChange={(e) => onChangeSheetTab(e.target.value)}
                disabled={needsAuth || isSyncing}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {connection.availableSheets.map((title) => (
                  <option key={title} value={title}>
                    {title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700">
                Đồng bộ tự động theo thời gian thực (Kéo thay đổi từ Sheet)
              </span>
              <label className="mt-2 inline-flex cursor-pointer items-center gap-2.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={connection.autoSyncEnabled}
                  onChange={(e) => onToggleAutoSync(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span>
                  {connection.autoSyncEnabled
                    ? 'Đang bật tự động cập nhật từ Google Sheets'
                    : 'Đang tắt tự động đồng bộ'}
                </span>
              </label>
            </div>

            <div>
              <label
                htmlFor="sync-interval"
                className="block text-xs font-medium text-slate-700"
              >
                Chu kỳ kiểm tra dữ liệu mới từ Sheet
              </label>
              <select
                id="sync-interval"
                value={connection.syncIntervalSec}
                onChange={(e) => onChangeSyncInterval(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value={15}>Mỗi 15 giây</option>
                <option value={30}>Mỗi 30 giây</option>
                <option value={60}>Mỗi 60 giây</option>
              </select>
            </div>
          </div>
        </section>
      )}

      {/* Schema Mapping Reference */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-md shadow-slate-900/5">
        <div className="flex items-center gap-2">
          <TableProperties className="h-4 w-4 text-slate-600" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-slate-900">
            Cấu trúc 12 cột đồng bộ trên Google Sheets
          </h3>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Dữ liệu được ánh xạ hai chiều theo đúng thứ tự cột từ A đến L để bạn có thể xem hoặc chỉnh sửa trực tiếp trên Google Sheets.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                {SHEET_HEADERS.map((header, idx) => (
                  <th key={header} className="px-3 py-2 font-medium whitespace-nowrap">
                    <span className="font-mono text-[10px] text-slate-400">
                      {String.fromCharCode(65 + idx)}
                    </span>{' '}
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="text-slate-500">
                <td className="px-3 py-2.5 font-mono whitespace-nowrap">CV-101</td>
                <td className="px-3 py-2.5 whitespace-nowrap">Báo cáo Quý IV</td>
                <td className="px-3 py-2.5 whitespace-nowrap">Kế hoạch</td>
                <td className="px-3 py-2.5 whitespace-nowrap">Minh Anh</td>
                <td className="px-3 py-2.5 font-mono whitespace-nowrap">2026-12-01</td>
                <td className="px-3 py-2.5 font-mono whitespace-nowrap">2026-12-10</td>
                <td className="px-3 py-2.5 font-mono whitespace-nowrap">2</td>
                <td className="px-3 py-2.5 font-mono whitespace-nowrap">FALSE</td>
                <td className="px-3 py-2.5 font-mono whitespace-nowrap">[...]</td>
                <td className="px-3 py-2.5 font-mono whitespace-nowrap">67%</td>
                <td className="px-3 py-2.5 whitespace-nowrap">Ghi chú...</td>
                <td className="px-3 py-2.5 font-mono whitespace-nowrap">ISO Date</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
