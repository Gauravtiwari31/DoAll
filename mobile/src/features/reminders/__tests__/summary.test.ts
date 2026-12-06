import { makeTask } from '../../../test-utils/fixtures';
import { planMorningSummaries, SUMMARY_TASK_ID } from '../summary';

// Built from the phone's own clock, so the tests hold in any time zone.
const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute).getTime();
const iso = (ms: number) => new Date(ms).toISOString();

describe('planMorningSummaries', () => {
  it('sums up each morning that has tasks, and skips the rest', () => {
    const now = at(7, 10); // this morning's summary time has passed
    const plan = planMorningSummaries(
      [
        makeTask({ title: 'Gym', scheduledAt: iso(at(8, 18)) }),
        makeTask({ title: 'Dentist', scheduledAt: iso(at(8, 9, 30)) }),
        makeTask({ title: 'Flight', scheduledAt: iso(at(10, 7)) }),
      ],
      now,
      8,
    );
    expect(plan).toEqual([
      {
        id: `${SUMMARY_TASK_ID}@${at(8, 0)}`,
        taskId: SUMMARY_TASK_ID,
        title: 'Good morning · 2 tasks today',
        body: 'Next up: Dentist at 9:30am',
        fireAt: at(8, 8),
      },
      {
        id: `${SUMMARY_TASK_ID}@${at(10, 0)}`,
        taskId: SUMMARY_TASK_ID,
        title: 'Good morning · 1 task today',
        // Its time came before the summary's.
        body: 'First up: Flight at 7:00am',
        fireAt: at(10, 8),
      },
    ]);
  });

  it("includes this morning while it's still ahead", () => {
    const plan = planMorningSummaries(
      [makeTask({ title: 'Lunch', scheduledAt: iso(at(7, 13)) })],
      at(7, 6),
      7,
    );
    expect(plan.map(item => item.fireAt)).toEqual([at(7, 7)]);
  });

  it('covers a repeating task every morning for a week', () => {
    const plan = planMorningSummaries(
      [
        makeTask({
          title: 'Stretch',
          scheduledAt: iso(at(1, 20)),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          recurrence: {
            freq: 'daily',
            interval: 1,
            byWeekday: [],
            byMonthDay: null,
          },
        }),
      ],
      at(7, 10),
      9,
    );
    expect(plan).toHaveLength(7);
    expect(plan[0].fireAt).toBe(at(8, 9));
    expect(plan[6].fireAt).toBe(at(14, 9));
    for (const item of plan) {
      expect(item.title).toBe('Good morning · 1 task today');
      expect(item.body).toMatch(/^Next up: Stretch at /);
    }
  });

  it('mentions overdue tasks, and ignores finished ones', () => {
    const plan = planMorningSummaries(
      [
        makeTask({
          title: 'Taxes',
          scheduledAt: iso(at(1, 9)),
          deadline: iso(at(5, 18)),
        }),
        makeTask({
          title: 'Old',
          scheduledAt: iso(at(8, 11)),
          deadline: iso(at(5, 18)),
          completed: true,
        }),
      ],
      at(7, 10),
      8,
    );
    // Overdue every morning; nothing is planned on any of them.
    expect(plan).toHaveLength(7);
    expect(plan[0]).toEqual(
      expect.objectContaining({
        title: 'Good morning · nothing planned today',
        body: '1 overdue task waiting',
      }),
    );
  });

  it('adds the overdue count after what comes next', () => {
    const [first] = planMorningSummaries(
      [
        makeTask({ title: 'Call mom', scheduledAt: iso(at(8, 19)) }),
        makeTask({ scheduledAt: iso(at(1, 9)), deadline: iso(at(2, 9)) }),
        makeTask({ scheduledAt: iso(at(1, 9)), deadline: iso(at(3, 9)) }),
      ],
      at(7, 10),
      8,
    );
    expect(first.body).toBe('Next up: Call mom at 7:00pm · 2 overdue');
  });

  it('plans nothing without tasks', () => {
    expect(planMorningSummaries([], at(7, 10), 8)).toEqual([]);
  });
});
