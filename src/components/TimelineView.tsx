import React, { useMemo } from 'react';
import { Calendar, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import { TaskItem } from '../types/task';
import {
  addDaysToIsoDate,
  diffCalendarDays,
  formatDateVn,
  getChecklistProgress,
  getRemainingDaysLabel,
  getTaskStatus,
  getTodayIsoDate,
} from '../utils/taskHelpers';

interface TimelineViewProps {
  tasks: TaskItem[];
  onEditTask: (task: TaskItem) => void;
}

export const TimelineView: React.FC<TimelineViewProps> = ({
  tasks,
  onEditTask,
}) => {
  const today = getTodayIsoDate();

  const { windowStart, totalDays, dayColumns, sortedTasks } = useMemo(() => {
    const start = addDaysToIsoDate(today, -3);
    const days = 15;
    const cols = Array.from({ length: days }, (_, idx) => {
      const iso = addDaysToIsoDate(start, idx);
      const parts = iso.split('-');
      return {
        iso,
        label: `${parts[2]}/${parts[1]}`,
        isToday: iso === today,
      };
    });
    const sorted = [...tasks].sort((a, b) => a.startDate.localeCompare(b.startDate));
    return {
      windowStart: start,
      totalDays: days,
      dayColumns: cols,
      sortedTasks: sorted,
    };
  }, [tasks, today]);

  if (sortedTasks.length === 0) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center shadow-md shadow-slate-900/5">
        <Calendar className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
        <h3 className="mt-3 text-sm font-semibold text-slate-900">
          Chưa có dữ liệu lịch trình
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Thêm công việc với ngày bắt đầu và ngày kết thúc để theo dõi tiến độ theo trục thời gian.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-md shadow-slate-900/5">
      <div className="flex flex-col gap-2 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Lịch trình công việc (15 ngày quanh hôm nay)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Quan sát khoảng thời gian từ ngày bắt đầu đến ngày kết thúc và nhấn vào thanh công việc để chỉnh sửa.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" />
            <span>Đang thực hiện</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
            <span>Sắp đến hạn</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-red-600" />
            <span>Quá hạn</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />
            <span>Hoàn thành</span>
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[920px]">
          {/* Timeline Header */}
          <div className="grid grid-cols-[260px_1fr] border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500">
            <div className="px-5 py-2.5">Công việc</div>
            <div className="grid" style={{ gridTemplateColumns: `repeat(${totalDays}, minmax(0, 1fr))` }}>
              {dayColumns.map((col) => (
                <div
                  key={col.iso}
                  className={`border-l border-slate-200/70 py-2.5 text-center font-mono tabular-nums ${
                    col.isToday ? 'bg-blue-50 font-semibold text-blue-700' : ''
                  }`}
                >
                  {col.label}
                </div>
              ))}
            </div>
          </div>

          {/* Rows */}
          <div className="divide-y divide-slate-200">
            {sortedTasks.map((task) => {
              const status = getTaskStatus(task, today);
              const progress = getChecklistProgress(task.checklist);
              const rawStartOffset = diffCalendarDays(windowStart, task.startDate);
              const rawEndOffset = diffCalendarDays(windowStart, task.endDate);
              const clampedStart = Math.max(0, Math.min(totalDays - 1, rawStartOffset));
              const clampedEnd = Math.max(clampedStart, Math.min(totalDays - 1, rawEndOffset));
              const isOutOfWindow = rawEndOffset < 0 || rawStartOffset >= totalDays;
              const leftPct = (clampedStart / totalDays) * 100;
              const widthPct = ((clampedEnd - clampedStart + 1) / totalDays) * 100;

              const barColor =
                status === 'completed'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : status === 'overdue'
                    ? 'bg-red-600 hover:bg-red-700'
                    : status === 'due_soon'
                      ? 'bg-amber-500 hover:bg-amber-600'
                      : 'bg-blue-600 hover:bg-blue-700';

              return (
                <div
                  key={task.id}
                  className="grid grid-cols-[260px_1fr] items-center hover:bg-slate-50/50"
                >
                  <button
                    type="button"
                    onClick={() => onEditTask(task)}
                    className="flex flex-col px-5 py-3 text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      {status === 'completed' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      ) : status === 'overdue' ? (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-600" />
                      ) : status === 'due_soon' ? (
                        <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      ) : null}
                      <span className="truncate text-xs font-medium text-slate-900">
                        {task.title}
                      </span>
                    </div>
                    <span className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                      {formatDateVn(task.startDate)} → {formatDateVn(task.endDate)} · {progress.percent}%
                    </span>
                  </button>

                  <div className="relative h-12 border-l border-slate-200/70">
                    <div
                      className="absolute inset-0 grid"
                      style={{ gridTemplateColumns: `repeat(${totalDays}, minmax(0, 1fr))` }}
                    >
                      {dayColumns.map((col) => (
                        <div
                          key={col.iso}
                          className={`border-l border-slate-100 first:border-l-0 ${
                            col.isToday ? 'bg-blue-50/45' : ''
                          }`}
                        />
                      ))}
                    </div>

                    {isOutOfWindow ? (
                      <div className="relative z-10 flex h-full items-center px-3 text-[11px] text-slate-400">
                        Ngoài khung 15 ngày ({formatDateVn(task.startDate)} – {formatDateVn(task.endDate)})
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onEditTask(task)}
                        style={{
                          left: `calc(${leftPct}% + 3px)`,
                          width: `calc(${widthPct}% - 6px)`,
                        }}
                        title={`${task.title} (${getRemainingDaysLabel(task, today)})`}
                        className={`absolute top-1/2 z-10 flex h-7 -translate-y-1/2 items-center justify-between overflow-hidden rounded-md px-2 text-[11px] font-medium text-white transition-colors ${barColor}`}
                      >
                        <span className="truncate">{task.assignee}</span>
                        <span className="ml-2 shrink-0 font-mono text-[10px] opacity-90 tabular-nums">
                          {getRemainingDaysLabel(task, today)}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
