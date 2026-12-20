/**
 * Exam-room seating randomizer.
 *
 * The grid is a graph (4-neighbourhood) and each grade group is an independent
 * set, so this is graph colouring on a grid. A group can take at most
 * ceil(seats / 2) cells (checkerboard bound); a larger group is impossible and
 * is reported up front. For the layout we shuffle seats and each group's
 * students with a seeded PRNG, then fill cells in a random fixed scan order,
 * always preferring the group with the most students left (DSATUR-style),
 * breaking ties randomly. If a cell has no valid group the search backtracks
 * (bounded per restart); after N restarts we return the best greedy attempt
 * together with every same-group neighbour pair so the UI can show it.
 */

export type SeatingStudent = { id: string; group: string; name?: string };

export type SeatingCell = {
  row: number; // 1-based
  column: number; // 1-based
  studentId: string;
  studentName: string;
  group: string;
};

export type SeatingViolation = {
  a: {
    row: number;
    column: number;
    studentId: string;
    studentName: string;
    group: string;
  };
  b: {
    row: number;
    column: number;
    studentId: string;
    studentName: string;
    group: string;
  };
};

export type SeatingResult = {
  ok: boolean;
  feasible: boolean;
  seed: number;
  rows: number;
  columns: number;
  /** Row-major seat map. A null cell is an empty seat. */
  seats: (SeatingCell | null)[];
  assignments: SeatingCell[];
  violations: SeatingViolation[];
  error?: string;
  steps: number;
};

export type SeatingOptions = {
  seed?: number;
  maxBacktracks?: number;
  maxRestarts?: number;
};

export function groupKey(
  level: string | null | undefined,
  grade: number | string | null | undefined,
): string {
  return `${level ?? 'UNKNOWN'}:${grade ?? 'NA'}`;
}

export function deriveGrid(seats: number): { rows: number; columns: number } {
  const count = Math.max(1, Math.floor(seats));
  const columns = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / columns);
  return { rows, columns };
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 0xffffffff) >>> 0 || 1;
}

/** Small fast deterministic PRNG (Mulberry32). */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function neighbours(width: number, height: number, index: number): number[] {
  const row = Math.floor(index / width);
  const column = index % width;
  const out: number[] = [];
  if (column > 0) out.push(index - 1);
  if (column < width - 1) out.push(index + 1);
  if (row > 0) out.push(index - width);
  if (row < height - 1) out.push(index + width);
  return out;
}

function buildViolations(
  seats: (SeatingCell | null)[],
  rows: number,
  columns: number,
): SeatingViolation[] {
  const violations: SeatingViolation[] = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < columns; c += 1) {
      const index = r * columns + c;
      const cell = seats[index];
      if (!cell) continue;
      const right = c + 1 < columns ? seats[index + 1] : null;
      if (right && right.group === cell.group)
        violations.push({ a: cell, b: right });
      const down = r + 1 < rows ? seats[index + columns] : null;
      if (down && down.group === cell.group)
        violations.push({ a: cell, b: down });
    }
  }
  return violations;
}

export function generateSeating(
  rowsInput: number,
  columnsInput: number,
  studentsInput: SeatingStudent[],
  options: SeatingOptions = {},
): SeatingResult {
  const rows = Math.max(1, Math.floor(rowsInput));
  const columns = Math.max(1, Math.floor(columnsInput));
  const totalCells = rows * columns;
  const seed = (options.seed ?? randomSeed()) >>> 0;
  const maxBacktracks = options.maxBacktracks ?? 10_000;
  const maxRestarts = options.maxRestarts ?? 8;

  const base: SeatingResult = {
    ok: false,
    feasible: true,
    seed,
    rows,
    columns,
    seats: Array.from({ length: totalCells }, () => null),
    assignments: [],
    violations: [],
    steps: 0,
  };

  const students = studentsInput.filter((s) => s && s.id);
  if (students.length > totalCells) {
    return {
      ...base,
      feasible: false,
      error: `Room has ${totalCells} seats but ${students.length} students are assigned. Move ${students.length - totalCells} student(s) to another room.`,
    };
  }

  // 1. Checkerboard bound: one group can occupy at most ceil(seats / 2) cells.
  const byGroup = new Map<string, SeatingStudent[]>();
  for (const student of students) {
    const list = byGroup.get(student.group) ?? [];
    list.push(student);
    byGroup.set(student.group, list);
  }
  const bound = Math.ceil(totalCells / 2);
  for (const [group, list] of byGroup) {
    if (list.length > bound) {
      return {
        ...base,
        feasible: false,
        error: `Group "${group}" has ${list.length} students, but a ${rows}x${columns} room can hold at most ${bound} from one group. Move some students to another room.`,
      };
    }
  }
  if (students.length === 0) {
    return { ...base, ok: true };
  }

  const groupNames = [...byGroup.keys()].sort();
  const adjacency = Array.from({ length: totalCells }, (_, i) =>
    neighbours(columns, rows, i),
  );

  for (let restart = 0; restart < maxRestarts; restart += 1) {
    const rng = mulberry32((seed + Math.imul(restart + 1, 0x9e3779b1)) >>> 0);
    const shuffledByGroup = groupNames.map((group) =>
      shuffle(byGroup.get(group) ?? [], rng),
    );
    const remaining = shuffledByGroup.map((list) => list.length);
    let remainingStudents = students.length;
    const scanOrder = shuffle(
      Array.from({ length: totalCells }, (_, i) => i),
      rng,
    );
    const layout = new Int32Array(totalCells).fill(-1);
    let steps = 0;
    let budgetHit = false;

    const place = (step: number): boolean => {
      if (remainingStudents === 0) return true;
      if (step >= scanOrder.length) return false;
      steps += 1;
      if (steps > maxBacktracks) {
        budgetHit = true;
        return false;
      }
      const cellIndex = scanOrder[step];
      const taken = new Set<number>();
      for (const neighbour of adjacency[cellIndex]) {
        const g = layout[neighbour];
        if (g >= 0) taken.add(g);
      }

      // Largest-remaining-first with random tie-breaks.
      const candidates = groupNames
        .map((_, index) => index)
        .filter((index) => remaining[index] > 0 && !taken.has(index))
        .map((index) => ({ index, key: remaining[index] + rng() * 0.999 }))
        .sort((a, b) => b.key - a.key)
        .map((entry) => entry.index);

      for (const index of candidates) {
        layout[cellIndex] = index;
        remaining[index] -= 1;
        remainingStudents -= 1;
        if (place(step + 1)) return true;
        remaining[index] += 1;
        remainingStudents += 1;
        layout[cellIndex] = -1;
        if (budgetHit) return false;
      }

      // Empty seat as a separator, only when the remaining seats can still
      // hold every remaining student (always true for the last cell).
      if (remainingStudents <= totalCells - step - 1) {
        layout[cellIndex] = -1;
        if (place(step + 1)) return true;
      }
      return false;
    };

    const solved = place(0);
    if (solved) {
      const queues = shuffledByGroup.map((list) => list.slice());
      const seats: (SeatingCell | null)[] = [];
      const assignments: SeatingCell[] = [];
      for (let index = 0; index < totalCells; index += 1) {
        const groupIndex = layout[index];
        if (groupIndex < 0) {
          seats.push(null);
          continue;
        }
        const student = queues[groupIndex].shift();
        if (!student) {
          seats.push(null);
          continue;
        }
        const cell: SeatingCell = {
          row: Math.floor(index / columns) + 1,
          column: (index % columns) + 1,
          studentId: student.id,
          studentName: student.name ?? student.id,
          group: student.group,
        };
        seats.push(cell);
        assignments.push(cell);
      }
      return {
        ok: true,
        feasible: true,
        seed,
        rows,
        columns,
        seats,
        assignments,
        violations: [],
        steps,
      };
    }
  }

  // 3. Limits reached: return the best greedy attempt and its violations.
  const rng = mulberry32((seed ^ 0xa5a5a5a5) >>> 0);
  const shuffledByGroup = groupNames.map((group) =>
    shuffle(byGroup.get(group) ?? [], rng),
  );
  const remaining = shuffledByGroup.map((list) => list.length);
  const scanOrder = shuffle(
    Array.from({ length: totalCells }, (_, i) => i),
    rng,
  );
  const layout = new Int32Array(totalCells).fill(-1);
  for (const cellIndex of scanOrder) {
    const taken = new Set<number>();
    for (const neighbour of adjacency[cellIndex]) {
      const g = layout[neighbour];
      if (g >= 0) taken.add(g);
    }
    const candidates = groupNames
      .map((_, index) => index)
      .filter((index) => remaining[index] > 0)
      .sort((a, b) => {
        const freeA = taken.has(a) ? 0 : 1;
        const freeB = taken.has(b) ? 0 : 1;
        if (freeA !== freeB) return freeB - freeA;
        if (remaining[b] !== remaining[a]) return remaining[b] - remaining[a];
        return rng() - 0.5;
      });
    const chosen = candidates[0];
    if (chosen === undefined) continue;
    layout[cellIndex] = chosen;
    remaining[chosen] -= 1;
  }
  const queues = shuffledByGroup.map((list) => list.slice());
  const seats: (SeatingCell | null)[] = [];
  for (let index = 0; index < totalCells; index += 1) {
    const groupIndex = layout[index];
    const student = groupIndex >= 0 ? queues[groupIndex].shift() : undefined;
    seats.push(
      student
        ? {
            row: Math.floor(index / columns) + 1,
            column: (index % columns) + 1,
            studentId: student.id,
            studentName: student.name ?? student.id,
            group: student.group,
          }
        : null,
    );
  }
  return {
    ok: false,
    feasible: true,
    seed,
    rows,
    columns,
    seats,
    assignments: seats.filter((cell): cell is SeatingCell => cell !== null),
    violations: buildViolations(seats, rows, columns),
    error:
      'Could not find a valid arrangement within the search limits. The best attempt is shown with its conflicts.',
    steps: maxBacktracks * maxRestarts,
  };
}
