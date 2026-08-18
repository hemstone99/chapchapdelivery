import { STATUS_LABEL } from '../lib/api';

const COLORS: Record<string, string> = {
  requested: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  searching: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  accepted: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300',
  arriving_pickup: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-500/15 dark:text-cyan-300',
  picked_up: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300',
  in_transit: 'bg-teal-100 text-teal-800 dark:bg-teal-500/15 dark:text-teal-300',
  arrived: 'bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300',
  delivered: 'bg-lime-100 text-lime-800 dark:bg-lime-500/15 dark:text-lime-300',
  completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  refunded: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-500/20 dark:text-zinc-300',
  cancelled: 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300',
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  approved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  rejected: 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300',
  suspended: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-500/20 dark:text-zinc-300',
  correction: 'bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300',
  paid: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  unpaid: 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300',
  open: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  resolved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
};

export default function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide ${COLORS[status] || 'bg-zinc-100 text-zinc-700'}`}>
      {STATUS_LABEL[status] || status.replace(/_/g, ' ')}
    </span>
  );
}
