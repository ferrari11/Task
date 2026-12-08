import React from 'react';
import { AlertCircle, Check, FileSpreadsheet, X } from 'lucide-react';
import { PendingSyncConfirmation } from '../types/task';

interface ConfirmSyncModalProps {
  pendingAction: PendingSyncConfirmation | null;
  spreadsheetTitle: string;
  sheetTitle: string;
  isSubmitting: boolean;
  onConfirm: () => void;
  onSaveLocalOnly: () => void;
  onCancel: () => void;
}

export const ConfirmSyncModal: React.FC<ConfirmSyncModalProps> = ({
  pendingAction,
  spreadsheetTitle,
  sheetTitle,
  isSubmitting,
  onConfirm,
  onSaveLocalOnly,
  onCancel,
}) => {
  if (!pendingAction) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-sync-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="confirm-sync-title"
                className="text-base font-semibold text-slate-900"
              >
                {pendingAction.title}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Bảng tính: {spreadsheetTitle} · Trang tính: {sheetTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-blue-600"
            aria-label="Đóng hộp thoại xác nhận"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-600">
          {pendingAction.description}
        </p>

        {pendingAction.affectedSummary.length > 0 && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <AlertCircle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              <span>Chi tiết thay đổi sẽ ghi lên Google Sheets:</span>
            </div>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
              {pendingAction.affectedSummary.map((line, index) => (
                <li key={index} className="leading-relaxed">
                  • {line}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Hủy thao tác
          </button>
          {pendingAction.actionType !== 'push_all' && (
            <button
              type="button"
              onClick={onSaveLocalOnly}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              Chỉ lưu cục bộ
            </button>
          )}
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isSubmitting ? 'Đang ghi dữ liệu...' : 'Xác nhận đồng bộ Google Sheets'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
