import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  ListChecks,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { TaskItem } from '../types/task';
import {
  addDaysToIsoDate,
  exportTasksToCsv,
  formatDateVn,
  generateId,
  getAvailableCategories,
  getChecklistProgress,
  getRemainingDaysLabel,
  getTaskStatus,
  getTodayIsoDate,
} from '../utils/taskHelpers';
import { FilterStatus } from './SummaryCards';

interface TaskTableAndChecklistProps {
  tasks: TaskItem[];
  statusFilter: FilterStatus;
  onStatusFilterChange: (filter: FilterStatus) => void;
  defaultReminderDays: number;
  onQuickAddTask: (task: TaskItem) => void;
  onOpenCreateModal: () => void;
  onEditTask: (task: TaskItem) => void;
  onDeleteTask: (task: TaskItem) => void;
  onToggleTaskComplete: (task: TaskItem) => void;
  onToggleChecklistItem: (task: TaskItem, checklistItemId: string) => void;
  onAddChecklistItem: (task: TaskItem, text: string) => void;
  onDeleteChecklistItem: (task: TaskItem, checklistItemId: string) => void;
  onCompleteAllChecklist: (task: TaskItem) => void;
}

type SortKey = 'endDate_asc' | 'startDate_desc' | 'progress_desc';

export const TaskTableAndChecklist: React.FC<TaskTableAndChecklistProps> = ({
  tasks,
  statusFilter,
  onStatusFilterChange,
  defaultReminderDays,
  onQuickAddTask,
  onOpenCreateModal,
  onEditTask,
  onDeleteTask,
  onToggleTaskComplete,
  onToggleChecklistItem,
  onAddChecklistItem,
  onDeleteChecklistItem,
  onCompleteAllChecklist,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState<SortKey>('endDate_asc');
  const [expandedTaskIds, setExpandedTaskIds] = useState<Record<string, boolean>>({});
  const [inlineCheckDrafts, setInlineCheckDrafts] = useState<Record<string, string>>({});

  // Quick-entry bar state
  const today = getTodayIsoDate();
  const [quickTitle, setQuickTitle] = useState('');
  const [quickCategory, setQuickCategory] = useState('Kế hoạch');
  const [quickCustomCategory, setQuickCustomCategory] = useState('');
  const [quickAssignee, setQuickAssignee] = useState('');
  const [quickStart, setQuickStart] = useState(today);
  const [quickEnd, setQuickEnd] = useState(addDaysToIsoDate(today, 3));
  const [quickReminder, setQuickReminder] = useState(defaultReminderDays);

  const availableCategories = useMemo(
    () => getAvailableCategories(tasks),
    [tasks]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => {
      if (t.category) set.add(t.category);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks
      .filter((task) => {
        const status = getTaskStatus(task);
        if (statusFilter !== 'all' && status !== statusFilter) return false;
        if (categoryFilter !== 'all' && task.category !== categoryFilter) return false;
        if (q) {
          const hay = `${task.id} ${task.title} ${task.category} ${task.assignee} ${task.notes}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'endDate_asc') {
          if (a.completed !== b.completed) return a.completed ? 1 : -1;
          return a.endDate.localeCompare(b.endDate);
        }
        if (sortBy === 'startDate_desc') {
          return b.startDate.localeCompare(a.startDate);
        }
        return getChecklistProgress(b.checklist).percent - getChecklistProgress(a.checklist).percent;
      });
  }, [tasks, statusFilter, categoryFilter, searchQuery, sortBy]);

  const toggleExpand = (taskId: string) => {
    setExpandedTaskIds((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
  };

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    const validEnd = quickEnd >= quickStart ? quickEnd : quickStart;
    const resolvedCategory =
      quickCategory === '__custom__'
        ? quickCustomCategory.trim() || 'Chung'
        : quickCategory.trim() || 'Chung';

    const newTask: TaskItem = {
      id: generateId('CV'),
      title: quickTitle.trim(),
      category: resolvedCategory,
      assignee: quickAssignee.trim() || 'Chưa phân công',
      startDate: quickStart || today,
      endDate: validEnd || today,
      reminderDays: Math.max(0, quickReminder),
      completed: false,
      checklist: [],
      notes: '',
      updatedAt: new Date().toISOString(),
    };
    onQuickAddTask(newTask);
    setQuickTitle('');
    setQuickAssignee('');
    setQuickCustomCategory('');
  };

  const renderStatusLabel = (task: TaskItem) => {
    const status = getTaskStatus(task);
    if (status === 'completed') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
          <span>Hoàn thành</span>
        </span>
      );
    }
    if (status === 'overdue') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
          <AlertTriangle className="h-3.5 w-3.5 text-red-600 shrink-0" aria-hidden="true" />
          <span>Quá hạn</span>
        </span>
      );
    }
    if (status === 'due_soon') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 text-amber-600 shrink-0" aria-hidden="true" />
          <span>Sắp đến hạn</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-blue-600" aria-hidden="true" />
        <span>Đang thực hiện</span>
      </span>
    );
  };

  const filterOptions: { id: FilterStatus; label: string }[] = [
    { id: 'all', label: 'Tất cả' },
    { id: 'in_progress', label: 'Đang làm' },
    { id: 'due_soon', label: 'Sắp đến hạn' },
    { id: 'overdue', label: 'Quá hạn' },
    { id: 'completed', label: 'Hoàn thành' },
  ];

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-md shadow-slate-900/5">
      {/* Quick Entry Bar */}
      <form
        onSubmit={handleQuickAddSubmit}
        className="border-b border-slate-200 bg-slate-50/60 p-4"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="flex-1">
            <label
              htmlFor="quick-task-title"
              className="block text-xs font-medium text-slate-600"
            >
              Nhập nhanh công việc mới
            </label>
            <input
              id="quick-task-title"
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Nhập tên công việc cần thực hiện..."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 lg:flex lg:items-end">
            <div>
              <label
                htmlFor="quick-category"
                className="block text-xs font-medium text-slate-600"
              >
                Nhóm
              </label>
              <select
                id="quick-category"
                value={quickCategory}
                onChange={(e) => setQuickCategory(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none lg:w-32"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="__custom__">+ Nhập mới...</option>
              </select>
              {quickCategory === '__custom__' && (
                <input
                  type="text"
                  value={quickCustomCategory}
                  onChange={(e) => setQuickCustomCategory(e.target.value)}
                  placeholder="Tên nhóm..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none lg:w-32"
                />
              )}
            </div>

            <div>
              <label
                htmlFor="quick-assignee"
                className="block text-xs font-medium text-slate-600"
              >
                Phụ trách
              </label>
              <input
                id="quick-assignee"
                type="text"
                value={quickAssignee}
                onChange={(e) => setQuickAssignee(e.target.value)}
                placeholder="Tên..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none lg:w-28"
              />
            </div>

            <div>
              <label
                htmlFor="quick-start"
                className="block text-xs font-medium text-slate-600"
              >
                Bắt đầu
              </label>
              <input
                id="quick-start"
                type="date"
                value={quickStart}
                onChange={(e) => setQuickStart(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="quick-end"
                className="block text-xs font-medium text-slate-600"
              >
                Kết thúc
              </label>
              <input
                id="quick-end"
                type="date"
                value={quickEnd}
                onChange={(e) => setQuickEnd(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="quick-reminder"
                className="block text-xs font-medium text-slate-600"
              >
                Nhắc trước
              </label>
              <select
                id="quick-reminder"
                value={quickReminder}
                onChange={(e) => setQuickReminder(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value={0}>0 ngày</option>
                <option value={1}>1 ngày</option>
                <option value={2}>2 ngày</option>
                <option value={3}>3 ngày</option>
                <option value={5}>5 ngày</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="submit"
              disabled={!quickTitle.trim()}
              className="inline-flex h-[36px] items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thêm nhanh</span>
            </button>
          </div>
        </div>
      </form>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm công việc, mã, phụ trách..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div
            className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
            role="tablist"
            aria-label="Lọc theo trạng thái"
          >
            {filterOptions.map((opt) => {
              const active = statusFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onStatusFilterChange(opt.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Lọc theo danh mục"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">Tất cả nhóm</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Sắp xếp công việc"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="endDate_asc">Ưu tiên hạn chót gần nhất</option>
            <option value="startDate_desc">Ngày bắt đầu mới nhất</option>
            <option value="progress_desc">Tiến độ checklist cao nhất</option>
          </select>

          <button
            type="button"
            onClick={() => exportTasksToCsv(filteredTasks)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Xuất CSV</span>
          </button>
        </div>
      </div>

      {/* Task Data Table */}
      {filteredTasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <ListChecks className="h-9 w-9 text-slate-300" aria-hidden="true" />
          <h3 className="mt-3 text-sm font-semibold text-slate-900">
            Không có công việc nào phù hợp bộ lọc
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Hãy thêm công việc mới ở thanh nhập nhanh phía trên hoặc thay đổi điều kiện tìm kiếm để xem toàn bộ danh sách.
          </p>
          <button
            type="button"
            onClick={() => {
              if (tasks.length === 0) {
                onOpenCreateModal();
              } else {
                setSearchQuery('');
                setCategoryFilter('all');
                onStatusFilterChange('all');
              }
            }}
            className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
          >
            {tasks.length === 0 ? 'Tạo công việc đầu tiên' : 'Hiển thị tất cả công việc'}
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wide text-slate-500">
                <th className="w-10 px-4 py-3 text-center">Xong</th>
                <th className="px-3 py-3">Công việc & Chi tiết</th>
                <th className="px-3 py-3 whitespace-nowrap">Thời hạn (Bắt đầu → Kết thúc)</th>
                <th className="px-3 py-3 whitespace-nowrap">Checklist hoàn thành</th>
                <th className="px-3 py-3 whitespace-nowrap">Trạng thái</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredTasks.map((task) => {
                const progress = getChecklistProgress(task.checklist);
                const isExpanded = Boolean(expandedTaskIds[task.id]);
                const status = getTaskStatus(task);
                const remainingLabel = getRemainingDaysLabel(task);

                return (
                  <React.Fragment key={task.id}>
                    <tr
                      className={`transition-colors hover:bg-slate-50/70 ${
                        task.completed ? 'bg-slate-50/35' : ''
                      }`}
                    >
                      <td className="px-4 py-3.5 text-center align-top">
                        <button
                          type="button"
                          onClick={() => onToggleTaskComplete(task)}
                          aria-label={
                            task.completed
                              ? `Bỏ đánh dấu hoàn thành ${task.title}`
                              : `Đánh dấu hoàn thành ${task.title}`
                          }
                          className={`mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded border transition-colors ${
                            task.completed
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-300 bg-white text-transparent hover:border-blue-600'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </td>

                      <td className="min-w-[260px] px-3 py-3.5 align-top">
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            onClick={() => toggleExpand(task.id)}
                            className="mt-0.5 rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                            aria-label={
                              isExpanded
                                ? `Thu gọn checklist của ${task.title}`
                                : `Mở rộng checklist của ${task.title}`
                            }
                          >
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <div
                              className={`font-medium leading-snug ${
                                task.completed
                                  ? 'text-slate-400 line-through'
                                  : 'text-slate-900'
                              }`}
                            >
                              {task.title}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                              <span className="font-mono tabular-nums text-slate-500">
                                {task.id}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{task.category}</span>
                              <span aria-hidden="true">·</span>
                              <span>{task.assignee}</span>
                              <span aria-hidden="true">·</span>
                              <span>Nhắc trước {task.reminderDays} ngày</span>
                            </div>
                            {task.notes && (
                              <p className="mt-1 truncate text-xs text-slate-400 max-w-md">
                                {task.notes}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3.5 align-top whitespace-nowrap">
                        <div className="font-mono text-xs text-slate-700 tabular-nums">
                          {formatDateVn(task.startDate)} → {formatDateVn(task.endDate)}
                        </div>
                        <div
                          className={`mt-1 text-xs font-medium tabular-nums ${
                            status === 'overdue'
                              ? 'text-red-600'
                              : status === 'due_soon'
                                ? 'text-amber-700'
                                : status === 'completed'
                                  ? 'text-emerald-700'
                                  : 'text-slate-500'
                          }`}
                        >
                          {remainingLabel}
                        </div>
                      </td>

                      <td className="min-w-[170px] px-3 py-3.5 align-top">
                        <button
                          type="button"
                          onClick={() => toggleExpand(task.id)}
                          className="group w-full text-left"
                        >
                          <div className="flex items-center justify-between text-xs tabular-nums">
                            <span className="font-medium text-slate-700 group-hover:text-blue-700">
                              {progress.total === 0
                                ? 'Chưa có checklist'
                                : `${progress.done}/${progress.total} mục`}
                            </span>
                            {progress.total > 0 && (
                              <span className="font-mono text-slate-500">
                                {progress.percent}%
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full transition-all duration-200 ${
                                progress.percent === 100
                                  ? 'bg-emerald-600'
                                  : 'bg-blue-600'
                              }`}
                              style={{ width: `${progress.percent}%` }}
                            />
                          </div>
                        </button>
                      </td>

                      <td className="px-3 py-3.5 align-top whitespace-nowrap">
                        {renderStatusLabel(task)}
                      </td>

                      <td className="px-4 py-3.5 text-right align-top whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => toggleExpand(task.id)}
                            className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                          >
                            Checklist
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditTask(task)}
                            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                            aria-label={`Sửa công việc ${task.title}`}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task)}
                            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                            aria-label={`Xóa công việc ${task.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-slate-50/75">
                        <td />
                        <td colSpan={5} className="px-3 py-4 pr-6">
                          <div className="border-t border-slate-200/80 pt-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-700">
                                Checklist công việc ({progress.done}/{progress.total} hoàn thành)
                              </span>
                              {task.checklist.some((c) => !c.done) && (
                                <button
                                  type="button"
                                  onClick={() => onCompleteAllChecklist(task)}
                                  className="text-xs font-medium text-blue-700 hover:text-blue-800 hover:underline"
                                >
                                  Đánh dấu xong toàn bộ mục con
                                </button>
                              )}
                            </div>

                            {task.checklist.length > 0 ? (
                              <ul className="mt-2.5 divide-y divide-slate-200/70">
                                {task.checklist.map((item) => (
                                  <li
                                    key={item.id}
                                    className="flex min-h-[40px] items-center justify-between gap-3 py-1.5"
                                  >
                                    <label className="flex flex-1 cursor-pointer items-center gap-2.5 text-xs text-slate-800">
                                      <input
                                        type="checkbox"
                                        checked={item.done}
                                        onChange={() =>
                                          onToggleChecklistItem(task, item.id)
                                        }
                                        className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                                      />
                                      <span
                                        className={
                                          item.done ? 'text-slate-400 line-through' : ''
                                        }
                                      >
                                        {item.text}
                                      </span>
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onDeleteChecklistItem(task, item.id)
                                      }
                                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                      aria-label={`Xóa đầu việc ${item.text}`}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="mt-2 text-xs text-slate-500">
                                Chưa có mục checklist nào. Hãy thêm đầu việc con bên dưới để theo dõi tiến độ.
                              </p>
                            )}

                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                const draft = (inlineCheckDrafts[task.id] || '').trim();
                                if (!draft) return;
                                onAddChecklistItem(task, draft);
                                setInlineCheckDrafts((prev) => ({
                                  ...prev,
                                  [task.id]: '',
                                }));
                              }}
                              className="mt-3 flex max-w-xl gap-2"
                            >
                              <input
                                type="text"
                                value={inlineCheckDrafts[task.id] || ''}
                                onChange={(e) =>
                                  setInlineCheckDrafts((prev) => ({
                                    ...prev,
                                    [task.id]: e.target.value,
                                  }))
                                }
                                placeholder="Thêm mục checklist mới..."
                                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                              />
                              <button
                                type="submit"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Thêm mục</span>
                              </button>
                            </form>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
