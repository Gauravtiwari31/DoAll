import { addDays, format, setHours, startOfDay } from 'date-fns';
import { occurrencesAfter } from '../tasks/recurrence';
import { Task } from '../tasks/types';
import type { PlannedReminder } from './planner';

/**
 * The task id the morning summary's notifications carry. It names no real
 * task, so tapping one opens Today instead of a task.
 */
export const SUMMARY_TASK_ID = 'daily-summary';

/** Hours the summary can go off at, offered in Profile. */
export const SUMMARY_HOURS = [7, 8, 9] as const;

/**
 * Days planned ahead (today's morning too, if it hasn't passed). Any change
 * to a task, and opening the app, plans again from that moment.
 */
const SUMMARY_DAYS = 7;

/** An hourly task can't happen more often than this in a day. */
const MAX_PER_DAY = 25;

interface Occurrence {
  taskId: string;
  title: string;
  at: number;
}

/** When `task` happens between `from` (included) and `to` (excluded). */
function occurrencesBetween(task: Task, from: number, to: number): number[] {
  const start = Date.parse(task.scheduledAt);
  if (!task.recurrence) {
    return start >= from && start < to ? [start] : [];
  }
  return occurrencesAfter(
    start,
    task.recurrence,
    task.timeZone,
    from - 1,
    MAX_PER_DAY,
  ).filter(at => at < to);
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function title(tasks: number): string {
  return tasks === 0
    ? 'Good morning · nothing planned today'
    : `Good morning · ${plural(tasks, 'task')} today`;
}

function body(today: Occurrence[], fireAt: number, overdue: number): string {
  const parts: string[] = [];
  // The next thing still ahead, or else the day's first.
  const first = today.find(item => item.at >= fireAt) ?? today[0];
  if (first) {
    const label = first.at >= fireAt ? 'Next up' : 'First up';
    parts.push(`${label}: ${first.title} at ${format(first.at, 'h:mmaaa')}`);
  }
  if (overdue > 0) {
    parts.push(
      first
        ? `${overdue} overdue`
        : `${plural(overdue, 'overdue task')} waiting`,
    );
  }
  return parts.join(' · ');
}

/**
 * One notification each morning at `hour` (the phone's time) for the next
 * week: how many tasks the day holds, what comes first, and how many are
 * overdue. Mornings with nothing planned and nothing overdue are skipped.
 */
export function planMorningSummaries(
  tasks: Task[],
  now: number,
  hour: number,
): PlannedReminder[] {
  const open = tasks.filter(task => !task.completed);
  const planned: PlannedReminder[] = [];
  for (let day = 0; day <= SUMMARY_DAYS; day++) {
    const dayStart = startOfDay(addDays(now, day)).getTime();
    const fireAt = setHours(dayStart, hour).getTime();
    if (fireAt <= now) {
      continue;
    }
    const dayEnd = startOfDay(addDays(dayStart, 1)).getTime();
    const today = open
      .flatMap(task =>
        occurrencesBetween(task, dayStart, dayEnd).map(at => ({
          taskId: task.id,
          title: task.title,
          at,
        })),
      )
      .sort((a, b) => a.at - b.at);
    const overdue = open.filter(
      task => task.deadline !== null && Date.parse(task.deadline) < fireAt,
    ).length;
    if (today.length === 0 && overdue === 0) {
      continue;
    }
    const tasksToday = new Set(today.map(item => item.taskId)).size;
    planned.push({
      id: `${SUMMARY_TASK_ID}@${dayStart}`,
      taskId: SUMMARY_TASK_ID,
      title: title(tasksToday),
      body: body(today, fireAt, overdue),
      fireAt,
    });
  }
  return planned;
}
