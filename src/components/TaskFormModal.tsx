import React, { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { ChecklistItem, TaskItem } from '../types/task';
import { generateId, getTodayIsoDate } from '../utils/taskHelpers';

interface TaskFormModalProps {
  isOpen: boolean;
  editingTask: TaskItem | null;
  availableCategories: string[];
  defaultReminderDays: number;
  onClose: () => void;
  onSave: (task: TaskItem, isNew: boolean) => void;
}

const CUSTOM_CATEGORY_VALUE = '__custom__';

export const TaskFormModal: React.FC<TaskFormModalProps> = ({
  isOpen,
  editingTask,
  availableCategories,
  defaultReminderDays,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Kế hoạch');
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [customCategoryText, setCustomCategoryText] = useState('');
  const [assignee, setAssignee] = useState('');
  const [startDate, setStartDate] = useState(getTodayIsoDate());
  const [endDate, setEndDate] = useState(getTodayIsoDate());
  const [reminderDays, setReminderDays] = useState(defaultReminderDays);
  const [completed, setCompleted] = useState(false);
  const [notes, setNotes] = useState('');
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [newCheckText, setNewCheckText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const availableCategoriesRef = React.useRef(availableCategories);
  availableCategoriesRef.current = availableCategories;

  useEffect(() => {
    if (!isOpen) return;
    const cats = availableCategoriesRef.current;
    if (editingTask) {
      setTitle(editingTask.title);
      const existingCat = editingTask.category || 'Kế hoạch';
      const inList = cats.includes(existingCat);
      setCategory(inList ? existingCat : CUSTOM_CATEGORY_VALUE);
      setIsCustomCategory(!inList);
      setCustomCategoryText(!inList ? existingCat : '');
      setAssignee(editingTask.assignee);
      setStartDate(editingTask.startDate);
      setEndDate(editingTask.endDate);
      setReminderDays(editingTask.reminderDays);
      setCompleted(editingTask.completed);
      setNotes(editingTask.notes);
      setChecklist(editingTask.checklist.map((item) => ({ ...item })));
    } else {
      const today = getTodayIsoDate();
      setTitle('');
      setCategory(cats[0] || 'Kế hoạch');
      setIsCustomCategory(false);
      setCustomCategoryText('');
      setAssignee('');
      setStartDate(today);
      setEndDate(today);
      setReminderDays(defaultReminderDays);
      setCompleted(false);
      setNotes('');
      setChecklist([]);
    }
    setNewCheckText('');
    setErrorMsg('');
  }, [isOpen, editingTask, defaultReminderDays]);

  if (!isOpen) return null;

  const handleAddChecklistItem = () => {
    const trimmed = newCheckText.trim();
    if (!trimmed) return;
    setChecklist((prev) => [
      ...prev,
      { id: generateId('CK'), text: trimmed, done: false },
    ]);
    setNewCheckText('');
  };

  const handleToggleChecklistItem = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item))
    );
  };

  const handleRemoveChecklistItem = (id: string) => {
    setChecklist((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Vui lòng nhập tên công việc.');
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setErrorMsg('Ngày kết thúc không được nhỏ hơn ngày bắt đầu.');
      return;
    }

    const resolvedCategory = isCustomCategory
      ? customCategoryText.trim() || 'Chung'
      : category.trim() || 'Chung';

    const task: TaskItem = {
      id: editingTask ? editingTask.id : generateId('CV'),
      title: title.trim(),
      category: resolvedCategory,
      assignee: assignee.trim() || 'Chưa phân công',
      startDate: startDate || getTodayIsoDate(),
      endDate: endDate || getTodayIsoDate(),
      reminderDays: Math.max(0, Number(reminderDays) || 0),
      completed,
      checklist,
      notes: notes.trim(),
      updatedAt: new Date().toISOString(),
    };

    onSave(task, !editingTask);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2
              id="task-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              {editingTask ? `Chỉnh sửa công việc (${editingTask.id})` : 'Thêm công việc mới'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Thiết lập thời hạn, ngưỡng nhắc việc tự động và danh sách checklist chi tiết.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Đóng cửa sổ"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          <div>
            <label
              htmlFor="task-title"
              className="block text-xs font-medium text-slate-700"
            >
              Tên công việc <span className="text-red-600">*</span>
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Hoàn thiện báo cáo tài chính tháng 12"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-category"
                className="block text-xs font-medium text-slate-700"
              >
                Nhóm / Danh mục
              </label>
              <select
                id="task-category"
                value={isCustomCategory ? CUSTOM_CATEGORY_VALUE : category}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === CUSTOM_CATEGORY_VALUE) {
                    setIsCustomCategory(true);
                    setCategory(CUSTOM_CATEGORY_VALUE);
                  } else {
                    setIsCustomCategory(false);
                    setCategory(val);
                  }
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value={CUSTOM_CATEGORY_VALUE}>+ Nhập danh mục mới...</option>
              </select>
              {isCustomCategory && (
                <input
                  type="text"
                  value={customCategoryText}
                  onChange={(e) => setCustomCategoryText(e.target.value)}
                  placeholder="Nhập tên danh mục mới..."
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              )}
            </div>

            <div>
              <label
                htmlFor="task-assignee"
                className="block text-xs font-medium text-slate-700"
              >
                Người phụ trách
              </label>
              <input
                id="task-assignee"
                type="text"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                placeholder="Nhập tên người thực hiện"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="task-start-date"
                className="block text-xs font-medium text-slate-700"
              >
                Ngày bắt đầu
              </label>
              <input
                id="task-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="task-end-date"
                className="block text-xs font-medium text-slate-700"
              >
                Ngày kết thúc (Hạn chót)
              </label>
              <input
                id="task-end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="task-reminder-days"
                className="block text-xs font-medium text-slate-700"
              >
                Nhắc hạn trước (ngày)
              </label>
              <select
                id="task-reminder-days"
                value={reminderDays}
                onChange={(e) => setReminderDays(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value={0}>Đúng ngày đến hạn (0 ngày)</option>
                <option value={1}>Trước 1 ngày</option>
                <option value={2}>Trước 2 ngày</option>
                <option value={3}>Trước 3 ngày</option>
                <option value={5}>Trước 5 ngày</option>
                <option value={7}>Trước 7 ngày</option>
              </select>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700">
                Checklist hoàn thành ({checklist.filter((c) => c.done).length}/{checklist.length})
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={completed}
                  onChange={(e) => setCompleted(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span>Đánh dấu công việc đã hoàn thành</span>
              </label>
            </div>

            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={newCheckText}
                onChange={(e) => setNewCheckText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddChecklistItem();
                  }
                }}
                placeholder="Nhập đầu việc con rồi bấm Thêm hoặc Enter..."
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddChecklistItem}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thêm mục</span>
              </button>
            </div>

            {checklist.length > 0 && (
              <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-slate-50/50">
                {checklist.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <label className="flex flex-1 cursor-pointer items-center gap-2.5 text-sm text-slate-800">
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() => handleToggleChecklistItem(item.id)}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                      />
                      <span className={item.done ? 'text-slate-400 line-through' : ''}>
                        {item.text}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => handleRemoveChecklistItem(item.id)}
                      className="rounded p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                      aria-label={`Xóa mục ${item.text}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <label
              htmlFor="task-notes"
              className="block text-xs font-medium text-slate-700"
            >
              Ghi chú bổ sung
            </label>
            <textarea
              id="task-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Thông tin chi tiết, đường dẫn tài liệu hoặc lưu ý quan trọng..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              {editingTask ? 'Cập nhật công việc' : 'Lưu công việc'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
