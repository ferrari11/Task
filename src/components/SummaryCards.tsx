import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Layers,
  PlayCircle,
} from 'lucide-react';
import { TaskHealthStatus } from '../types/task';

export type FilterStatus = 'all' | TaskHealthStatus;

interface SummaryCardsProps {
  counts: {
    total: number;
    completed: number;
    dueSoon: number;
    overdue: number;
    inProgress: number;
  };
  activeFilter: FilterStatus;
  onSelectFilter: (filter: FilterStatus) => void;
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({
  counts,
  activeFilter,
  onSelectFilter,
}) => {
  const completionRate =
    counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : 0;

  const cards: {
    id: FilterStatus;
    label: string;
    value: number;
    subtext: string;
    icon: React.ReactNode;
    surfaceClass: string;
    activeSurfaceClass: string;
    iconWrapClass: string;
    labelClass: string;
    valueClass: string;
    subtextClass: string;
    dividerClass: string;
    actionClass: string;
  }[] = [
    {
      id: 'all',
      label: 'Tổng công việc',
      value: counts.total,
      subtext: `Tỷ lệ hoàn thành ${completionRate}%`,
      icon: <Layers className="h-4 w-4" aria-hidden="true" />,
      surfaceClass: 'border-[#26A69A]/50 bg-[#26A69A]/15 hover:border-[#26A69A]/80 hover:bg-[#26A69A]/20',
      activeSurfaceClass: 'border-[#26A69A] bg-[#26A69A]/25 ring-1 ring-[#26A69A]/30',
      iconWrapClass: 'bg-[#26A69A] text-white',
      labelClass: 'text-[#042F2E]',
      valueClass: 'text-[#0F524C]',
      subtextClass: 'text-[#115E59]',
      dividerClass: 'border-[#26A69A]/30',
      actionClass: 'text-[#0F766E]',
    },
    {
      id: 'in_progress',
      label: 'Đang thực hiện',
      value: counts.inProgress,
      subtext: 'Đang triển khai đúng tiến độ',
      icon: <PlayCircle className="h-4 w-4" aria-hidden="true" />,
      surfaceClass: 'border-blue-200/80 bg-blue-50/75 hover:border-blue-300 hover:bg-blue-50',
      activeSurfaceClass: 'border-blue-600 bg-blue-100/75 ring-1 ring-blue-600/20',
      iconWrapClass: 'bg-blue-600 text-white',
      labelClass: 'text-blue-950',
      valueClass: 'text-blue-900',
      subtextClass: 'text-blue-800/80',
      dividerClass: 'border-blue-200/70',
      actionClass: 'text-blue-700',
    },
    {
      id: 'completed',
      label: 'Đã hoàn thành',
      value: counts.completed,
      subtext: `Tỷ lệ hoàn thành ${completionRate}%`,
      icon: <CheckCircle2 className="h-4 w-4" aria-hidden="true" />,
      surfaceClass: 'border-emerald-200/80 bg-emerald-50/75 hover:border-emerald-300 hover:bg-emerald-50',
      activeSurfaceClass: 'border-emerald-600 bg-emerald-100/70 ring-1 ring-emerald-600/20',
      iconWrapClass: 'bg-emerald-600 text-white',
      labelClass: 'text-emerald-950',
      valueClass: 'text-emerald-800',
      subtextClass: 'text-emerald-800/80',
      dividerClass: 'border-emerald-200/70',
      actionClass: 'text-emerald-700',
    },
    {
      id: 'due_soon',
      label: 'Sắp đến hạn',
      value: counts.dueSoon,
      subtext: 'Trong ngưỡng nhắc hạn đã cấu hình',
      icon: <Clock className="h-4 w-4" aria-hidden="true" />,
      surfaceClass: 'border-amber-200/90 bg-amber-50/80 hover:border-amber-300 hover:bg-amber-50',
      activeSurfaceClass: 'border-amber-600 bg-amber-100/75 ring-1 ring-amber-600/20',
      iconWrapClass: 'bg-amber-500 text-white',
      labelClass: 'text-amber-950',
      valueClass: 'text-amber-800',
      subtextClass: 'text-amber-900/75',
      dividerClass: 'border-amber-200/75',
      actionClass: 'text-amber-800',
    },
    {
      id: 'overdue',
      label: 'Quá hạn',
      value: counts.overdue,
      subtext: 'Cần xử lý hoặc gia hạn ngay',
      icon: <AlertTriangle className="h-4 w-4" aria-hidden="true" />,
      surfaceClass: 'border-red-200/85 bg-red-50/75 hover:border-red-300 hover:bg-red-50',
      activeSurfaceClass: 'border-red-600 bg-red-100/70 ring-1 ring-red-600/20',
      iconWrapClass: 'bg-red-600 text-white',
      labelClass: 'text-red-950',
      valueClass: 'text-red-800',
      subtextClass: 'text-red-800/80',
      dividerClass: 'border-red-200/70',
      actionClass: 'text-red-700',
    },
  ];

  return (
    <section
      aria-label="Thống kê trạng thái công việc"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
    >
      {cards.map((card) => {
        const isActive = activeFilter === card.id;
        return (
          <button
            key={card.id}
            type="button"
            onClick={() => onSelectFilter(isActive && card.id !== 'all' ? 'all' : card.id)}
            className={`group flex flex-col justify-between rounded-xl border p-5 text-left shadow-md shadow-slate-900/5 transition-all duration-150 hover:shadow-lg hover:shadow-slate-900/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
              isActive ? card.activeSurfaceClass : card.surfaceClass
            }`}
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className={`text-sm font-semibold ${card.labelClass}`}>
                {card.label}
              </span>
              <span
                className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${card.iconWrapClass}`}
              >
                {card.icon}
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between gap-3">
              <span
                className={`font-mono text-3xl font-bold tracking-tight tabular-nums ${card.valueClass}`}
              >
                {card.value}
              </span>
              <span className={`text-xs font-medium whitespace-nowrap ${card.actionClass}`}>
                {isActive && card.id !== 'all' ? 'Đang lọc · Bấm để bỏ' : 'Lọc danh sách'}
              </span>
            </div>
            <p className={`mt-2.5 border-t pt-2.5 text-xs ${card.dividerClass} ${card.subtextClass}`}>
              {card.subtext}
            </p>
          </button>
        );
      })}
    </section>
  );
};
