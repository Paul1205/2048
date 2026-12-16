import { canMove, emptyCells, emptyGrid, Grid, hasWon, move, slideLine, spawnTile } from './board';

/** Deterministic random source cycling through the given values. */
function seq(...values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length];
}

describe('slideLine', () => {
  it.each([
    [[0, 0, 0, 0], [0, 0, 0, 0], 0],
    [[0, 2, 0, 2], [4, 0, 0, 0], 4],
    [[2, 2, 2, 2], [4, 4, 0, 0], 8],
    [[2, 2, 2, 0], [4, 2, 0, 0], 4],
    [[4, 4, 8, 0], [8, 8, 0, 0], 8], // a merged tile does not merge again in the same move
    [[2, 2, 4, 4], [4, 8, 0, 0], 12],
    [[2, 4, 2, 4], [2, 4, 2, 4], 0],
    [[0, 0, 0, 2], [2, 0, 0, 0], 0],
    [[8, 0, 8, 16], [16, 16, 0, 0], 16],
  ])('%j -> %j (+%i)', (input, expected, gained) => {
    const result = slideLine(input);
    expect(result.line).toEqual(expected);
    expect(result.gained).toBe(gained);
  });

  it('reports where each tile ends up', () => {
    expect(slideLine([0, 2, 0, 2]).targets).toEqual([-1, 0, -1, 0]);
    expect(slideLine([2, 2, 2, 2]).targets).toEqual([0, 0, 1, 1]);
    expect(slideLine([2, 4, 0, 8]).targets).toEqual([0, 1, -1, 2]);
  });

  it('reports where merges landed', () => {
    expect(slideLine([2, 2, 4, 4]).mergedAt).toEqual([0, 1]);
    expect(slideLine([2, 4, 4, 0]).mergedAt).toEqual([1]);
  });
});

describe('move', () => {
  const grid: Grid = [
    [2, 2, 2, 2],
    [0, 4, 0, 4],
    [2, 0, 0, 0],
    [8, 8, 16, 0],
  ];

  it('moves right', () => {
    const r = move(grid, 'right');
    expect(r.grid).toEqual([
      [0, 0, 4, 4],
      [0, 0, 0, 8],
      [0, 0, 0, 2],
      [0, 0, 16, 16],
    ]);
    expect(r.gained).toBe(4 + 4 + 8 + 16);
    expect(r.moved).toBe(true);
    expect(r.merged).toContainEqual({ row: 0, col: 3 });
    expect(r.merged).toContainEqual({ row: 3, col: 2 });
  });

  it('reports every tile movement in grid coordinates', () => {
    const r = move(
      [
        [2, 0, 2, 4],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 8],
      ],
      'right',
    );
    expect(r.moves).toEqual([
      { from: { row: 0, col: 3 }, to: { row: 0, col: 3 }, merged: false },
      { from: { row: 0, col: 2 }, to: { row: 0, col: 2 }, merged: true },
      { from: { row: 0, col: 0 }, to: { row: 0, col: 2 }, merged: true },
      { from: { row: 3, col: 3 }, to: { row: 3, col: 3 }, merged: false },
    ]);
  });

  it('moves left', () => {
    expect(move(grid, 'left').grid).toEqual([
      [4, 4, 0, 0],
      [8, 0, 0, 0],
      [2, 0, 0, 0],
      [16, 16, 0, 0],
    ]);
  });

  it('moves up', () => {
    expect(move(grid, 'up').grid).toEqual([
      [4, 2, 2, 2],
      [8, 4, 16, 4],
      [0, 8, 0, 0],
      [0, 0, 0, 0],
    ]);
  });

  it('moves down', () => {
    expect(move(grid, 'down').grid).toEqual([
      [0, 0, 0, 0],
      [0, 2, 0, 0],
      [4, 4, 2, 2],
      [8, 8, 16, 4],
    ]);
  });

  it('reports no movement when nothing can slide', () => {
    const stuck: Grid = [
      [2, 4, 0, 0],
      [4, 2, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    const r = move(stuck, 'left');
    expect(r.moved).toBe(false);
    expect(r.grid).toEqual(stuck);
  });

  it('does not mutate its input', () => {
    const copy = grid.map((row) => [...row]);
    move(grid, 'down');
    expect(grid).toEqual(copy);
  });
});

describe('canMove', () => {
  it('is true with an empty cell', () => {
    expect(canMove(emptyGrid())).toBe(true);
  });

  it('is true on a full board with a horizontal or vertical pair', () => {
    expect(
      canMove([
        [2, 4, 2, 4],
        [4, 2, 4, 2],
        [2, 4, 2, 4],
        [4, 2, 4, 4],
      ]),
    ).toBe(true);
    expect(
      canMove([
        [2, 4, 2, 4],
        [4, 2, 4, 2],
        [2, 4, 2, 4],
        [2, 8, 16, 32],
      ]),
    ).toBe(true);
  });

  it('is false on a full board with no pairs', () => {
    expect(
      canMove([
        [2, 4, 2, 4],
        [4, 2, 4, 2],
        [2, 4, 2, 4],
        [4, 2, 4, 2],
      ]),
    ).toBe(false);
  });
});

describe('hasWon', () => {
  it('detects 2048 and above', () => {
    const grid = emptyGrid();
    expect(hasWon(grid)).toBe(false);
    grid[1][2] = 2048;
    expect(hasWon(grid)).toBe(true);
  });
});

describe('spawnTile', () => {
  it('fills an empty cell with 2 or 4 based on the random source', () => {
    const two = spawnTile(emptyGrid(), seq(0, 0.5))!;
    expect(two.cell).toEqual({ row: 0, col: 0 });
    expect(two.grid[0][0]).toBe(2);

    const four = spawnTile(emptyGrid(), seq(0.999, 0.95))!;
    expect(four.cell).toEqual({ row: 3, col: 3 });
    expect(four.grid[3][3]).toBe(4);
  });

  it('only picks empty cells, uniformly', () => {
    const grid: Grid = [
      [2, 2, 2, 2],
      [2, 0, 2, 2],
      [2, 2, 2, 0],
      [2, 2, 2, 2],
    ];
    expect(spawnTile(grid, seq(0.49, 0))!.cell).toEqual({ row: 1, col: 1 });
    expect(spawnTile(grid, seq(0.5, 0))!.cell).toEqual({ row: 2, col: 3 });
  });

  it('returns null on a full grid', () => {
    expect(spawnTile([[2, 4], [4, 2]])).toBeNull();
  });

  it('does not mutate its input', () => {
    const grid = emptyGrid();
    spawnTile(grid);
    expect(emptyCells(grid)).toHaveLength(16);
  });
});
