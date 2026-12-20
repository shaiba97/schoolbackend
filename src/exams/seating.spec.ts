import {
  deriveGrid,
  generateSeating,
  type SeatingResult,
  type SeatingStudent,
} from './seating';

function students(counts: number[], prefix = 'g'): SeatingStudent[] {
  const out: SeatingStudent[] = [];
  counts.forEach((count, groupIndex) => {
    for (let i = 0; i < count; i += 1) {
      out.push({ id: `${prefix}-${groupIndex}-${i}`, group: `G${groupIndex}` });
    }
  });
  return out;
}

function adjacentSameGroup(result: SeatingResult): number {
  let count = 0;
  const at = (r: number, c: number) => {
    if (r < 1 || c < 1 || r > result.rows || c > result.columns) return null;
    return result.seats[(r - 1) * result.columns + (c - 1)] ?? null;
  };
  for (let r = 1; r <= result.rows; r += 1) {
    for (let c = 1; c <= result.columns; c += 1) {
      const cell = at(r, c);
      if (!cell) continue;
      const right = at(r, c + 1);
      const down = at(r + 1, c);
      if (right && right.group === cell.group) count += 1;
      if (down && down.group === cell.group) count += 1;
    }
  }
  return count;
}

describe('generateSeating', () => {
  it('returns a valid arrangement for 2 groups', () => {
    const result = generateSeating(4, 5, students([10, 10]), { seed: 11 });
    expect(result.ok).toBe(true);
    expect(result.violations).toHaveLength(0);
    expect(adjacentSameGroup(result)).toBe(0);
    expect(result.assignments).toHaveLength(20);
    expect(new Set(result.assignments.map((a) => a.studentId)).size).toBe(20);
  });

  it('returns a valid arrangement for 3 groups', () => {
    const result = generateSeating(4, 5, students([7, 7, 6]), { seed: 21 });
    expect(result.ok).toBe(true);
    expect(adjacentSameGroup(result)).toBe(0);
    expect(result.assignments).toHaveLength(20);
  });

  it('returns a valid arrangement for 5 groups', () => {
    const result = generateSeating(5, 5, students([5, 5, 5, 5, 5]), {
      seed: 31,
    });
    expect(result.ok).toBe(true);
    expect(adjacentSameGroup(result)).toBe(0);
    expect(result.assignments).toHaveLength(25);
  });

  it('works with a single group that fits the checkerboard bound', () => {
    // 3x3 = 9 seats, bound = ceil(9/2) = 5
    const result = generateSeating(3, 3, students([5]), { seed: 41 });
    expect(result.ok).toBe(true);
    expect(adjacentSameGroup(result)).toBe(0);
    expect(result.assignments).toHaveLength(5);
    expect(result.seats.filter((cell) => cell === null)).toHaveLength(4);
  });

  it('reports an impossible case with the group name and the limit', () => {
    // 2x3 = 6 seats, bound = 3; 4 students of one group cannot fit
    const result = generateSeating(2, 3, students([4]), { seed: 51 });
    expect(result.ok).toBe(false);
    expect(result.feasible).toBe(false);
    expect(result.error).toContain('G0');
    expect(result.error).toContain('at most 3');
    expect(result.error).toMatch(/another room/i);
    expect(result.assignments).toHaveLength(0);
  });

  it('reports too many students for the room as infeasible', () => {
    const result = generateSeating(2, 2, students([2, 3]), { seed: 61 });
    expect(result.feasible).toBe(false);
    expect(result.ok).toBe(false);
  });

  it('gives the same result for the same seed', () => {
    const roster = students([6, 6, 4]);
    const first = generateSeating(4, 4, roster, { seed: 12345 });
    const second = generateSeating(4, 4, roster, { seed: 12345 });
    expect(first.ok).toBe(true);
    expect(first.seats.map((cell) => cell?.studentId ?? null)).toEqual(
      second.seats.map((cell) => cell?.studentId ?? null),
    );
  });

  it('gives different results for different seeds', () => {
    const roster = students([6, 6, 4]);
    const first = generateSeating(4, 4, roster, { seed: 1 });
    const second = generateSeating(4, 4, roster, { seed: 2 });
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(first.seats.map((cell) => cell?.studentId ?? null)).not.toEqual(
      second.seats.map((cell) => cell?.studentId ?? null),
    );
  });

  it('handles a single row and a single column', () => {
    const row = generateSeating(1, 6, students([3, 3]), { seed: 71 });
    expect(row.ok).toBe(true);
    expect(adjacentSameGroup(row)).toBe(0);
    const column = generateSeating(6, 1, students([3, 3]), { seed: 72 });
    expect(column.ok).toBe(true);
    expect(adjacentSameGroup(column)).toBe(0);
  });

  it('never places same-group neighbours in 1000 random feasible runs', () => {
    const roster = students([7, 7, 6]);
    let failures = 0;
    for (let seed = 1; seed <= 1000; seed += 1) {
      const result = generateSeating(4, 5, roster, { seed });
      if (
        !result.ok ||
        adjacentSameGroup(result) !== 0 ||
        result.assignments.length !== 20
      ) {
        failures += 1;
      }
    }
    expect(failures).toBe(0);
  });

  it('derives a grid from capacity that fits the seats', () => {
    for (const seats of [1, 6, 20, 30, 42]) {
      const { rows, columns } = deriveGrid(seats);
      expect(rows * columns).toBeGreaterThanOrEqual(seats);
      expect((rows - 1) * columns).toBeLessThan(seats);
    }
  });
});
