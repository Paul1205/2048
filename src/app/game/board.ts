/** Pure, framework-free 2048 rules. Every function returns new arrays; inputs are never mutated. */

export const SIZE = 4;
export const WIN_VALUE = 2048;

export type Grid = number[][];
export type Direction = 'up' | 'down' | 'left' | 'right';

/** A random source returning a float in [0, 1), like Math.random. */
export type Random = () => number;

export interface Cell {
  row: number;
  col: number;
}

export interface MoveResult {
  grid: Grid;
  moved: boolean;
  /** Sum of the tiles created by merges in this move. */
  gained: number;
  /** Cells that hold a tile produced by a merge in this move. */
  merged: Cell[];
}

export function emptyGrid(size = SIZE): Grid {
  return Array.from({ length: size }, () => Array<number>(size).fill(0));
}

export function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => [...row]);
}

/**
 * Slides one line towards index 0 and merges equal neighbours.
 * Each tile merges at most once per move: [2, 2, 2, 2] -> [4, 4, 0, 0], [4, 4, 8, 0] -> [8, 8, 0, 0].
 */
export function slideLine(line: readonly number[]): { line: number[]; gained: number; mergedAt: number[] } {
  const tiles = line.filter((v) => v !== 0);
  const out: number[] = [];
  const mergedAt: number[] = [];
  let gained = 0;

  for (let i = 0; i < tiles.length; i++) {
    if (i + 1 < tiles.length && tiles[i] === tiles[i + 1]) {
      const value = tiles[i] * 2;
      mergedAt.push(out.length);
      out.push(value);
      gained += value;
      i++; // the partner tile is consumed
    } else {
      out.push(tiles[i]);
    }
  }

  while (out.length < line.length) out.push(0);
  return { line: out, gained, mergedAt };
}

/** Maps position k along the movement line (k = 0 is the edge tiles move towards) to grid coordinates. */
function cellAt(direction: Direction, lineIndex: number, k: number, size: number): Cell {
  switch (direction) {
    case 'left':
      return { row: lineIndex, col: k };
    case 'right':
      return { row: lineIndex, col: size - 1 - k };
    case 'up':
      return { row: k, col: lineIndex };
    case 'down':
      return { row: size - 1 - k, col: lineIndex };
  }
}

export function move(grid: Grid, direction: Direction): MoveResult {
  const size = grid.length;
  const next = emptyGrid(size);
  const merged: Cell[] = [];
  let gained = 0;
  let moved = false;

  for (let lineIndex = 0; lineIndex < size; lineIndex++) {
    const cells = Array.from({ length: size }, (_, k) => cellAt(direction, lineIndex, k, size));
    const before = cells.map(({ row, col }) => grid[row][col]);
    const result = slideLine(before);

    gained += result.gained;
    result.mergedAt.forEach((k) => merged.push(cells[k]));
    cells.forEach(({ row, col }, k) => {
      next[row][col] = result.line[k];
      if (result.line[k] !== before[k]) moved = true;
    });
  }

  return { grid: next, moved, gained, merged };
}

export function emptyCells(grid: Grid): Cell[] {
  const cells: Cell[] = [];
  grid.forEach((row, r) => row.forEach((v, c) => v === 0 && cells.push({ row: r, col: c })));
  return cells;
}

/** True if any move would change the grid: an empty cell or two equal orthogonal neighbours. */
export function canMove(grid: Grid): boolean {
  const size = grid.length;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const v = grid[r][c];
      if (v === 0) return true;
      if (c + 1 < size && grid[r][c + 1] === v) return true;
      if (r + 1 < size && grid[r + 1][c] === v) return true;
    }
  }
  return false;
}

export function hasWon(grid: Grid, target = WIN_VALUE): boolean {
  return grid.some((row) => row.some((v) => v >= target));
}

/**
 * Places a 2 (90%) or a 4 (10%) on a uniformly chosen empty cell.
 * Returns the new grid and the cell used, or null if the grid is full.
 */
export function spawnTile(grid: Grid, random: Random = Math.random): { grid: Grid; cell: Cell } | null {
  const empty = emptyCells(grid);
  if (empty.length === 0) return null;
  const cell = empty[Math.floor(random() * empty.length)];
  const next = cloneGrid(grid);
  next[cell.row][cell.col] = random() < 0.9 ? 2 : 4;
  return { grid: next, cell };
}
