import { TestBed } from '@angular/core/testing';
import { Grid } from './board';
import { GameStore, RANDOM } from './game-store';

/** Always picks the first empty cell and spawns a 2. */
const firstCellTwo = () => 0;

function setup(): GameStore {
  localStorage.clear();
  TestBed.configureTestingModule({ providers: [{ provide: RANDOM, useValue: firstCellTwo }] });
  return TestBed.inject(GameStore);
}

/** Replaces the board, bypassing the store's public API. Test-only. */
function load(store: GameStore, grid: Grid): void {
  (store as unknown as { _grid: { set(g: Grid): void } })._grid.set(grid);
}

describe('GameStore', () => {
  afterEach(() => localStorage.clear());

  it('starts with two tiles and a zero score', () => {
    const store = setup();
    expect(store.grid().flat().filter((v) => v !== 0)).toEqual([2, 2]);
    expect(store.score()).toBe(0);
    expect(store.status()).toBe('playing');
  });

  it('scores merges, spawns one tile and saves the best score', () => {
    const store = setup();
    load(store, [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [4, 4, 0, 0],
    ]);
    expect(store.move('right')).toBe(true);
    expect(store.grid()).toEqual([
      [2, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 8],
    ]);
    expect(store.score()).toBe(8);
    expect(store.best()).toBe(8);
    expect(localStorage.getItem('ng2048.best')).toBe('8');
  });

  it('ignores moves that change nothing (no new tile)', () => {
    const store = setup();
    const grid: Grid = [
      [2, 4, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    load(store, grid);
    expect(store.move('left')).toBe(false);
    expect(store.move('up')).toBe(false);
    expect(store.grid()).toEqual(grid);
  });

  it('ends the game only when no merge is left', () => {
    const store = setup();
    load(store, [
      [2, 4, 2, 4],
      [4, 2, 4, 2],
      [2, 4, 2, 4],
      [4, 2, 4, 4],
    ]);
    expect(store.status()).toBe('playing');
    load(store, [
      [2, 4, 2, 4],
      [4, 2, 4, 2],
      [2, 4, 2, 4],
      [4, 2, 4, 2],
    ]);
    expect(store.status()).toBe('over');
    expect(store.move('left')).toBe(false);
  });

  it('wins at 2048 and can keep playing', () => {
    const store = setup();
    load(store, [
      [1024, 1024, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    store.move('left');
    expect(store.status()).toBe('won');
    expect(store.move('right')).toBe(false);
    store.continue();
    expect(store.status()).toBe('playing');
    expect(store.move('right')).toBe(true);
  });

  it('new game resets the score but keeps the best', () => {
    const store = setup();
    load(store, [
      [2, 2, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    store.move('left');
    store.newGame();
    expect(store.score()).toBe(0);
    expect(store.best()).toBe(4);
  });

  it('keeps tile identity across a slide so the view can animate it', () => {
    const store = setup();
    // start: 2s at (0,0) and (0,1)
    const [a, b] = store.tiles();
    expect(store.tiles().every((t) => t.isNew)).toBe(true);

    store.move('down');
    const tiles = store.tiles();
    expect(tiles.find((t) => t.id === a.id)).toMatchObject({ row: 3, col: 0, isNew: false, isConsumed: false });
    expect(tiles.find((t) => t.id === b.id)).toMatchObject({ row: 3, col: 1, isNew: false, isConsumed: false });
    // the spawned tile is new and goes into the first empty cell
    expect(tiles.filter((t) => t.isNew)).toMatchObject([{ row: 0, col: 0, value: 2 }]);
  });

  it('slides merging tiles into one cell, adds the merged tile, and drops the halves next turn', () => {
    const store = setup();
    // start: 2s at (0,0) and (0,1)
    const [a, b] = store.tiles();

    store.move('left');
    let tiles = store.tiles();
    const consumed = tiles.filter((t) => t.isConsumed);
    expect(consumed.map((t) => t.id).sort()).toEqual([a.id, b.id].sort());
    expect(consumed.every((t) => t.row === 0 && t.col === 0)).toBe(true);
    const merged = tiles.find((t) => t.isMerged)!;
    expect(merged).toMatchObject({ row: 0, col: 0, value: 4 });
    expect(merged.id).not.toBe(a.id);
    expect(merged.id).not.toBe(b.id);

    store.move('down');
    tiles = store.tiles();
    expect(tiles.some((t) => t.id === a.id || t.id === b.id)).toBe(false);
    expect(tiles.find((t) => t.id === merged.id)).toMatchObject({ row: 3, col: 0, value: 4, isMerged: false });
  });

  it('keeps the tiles in step with the grid', () => {
    const store = setup();
    const dirs = ['left', 'down', 'right', 'up'] as const;
    for (let i = 0; i < 40; i++) {
      store.move(dirs[i % 4]);
      const fromTiles = Array.from({ length: 4 }, () => Array<number>(4).fill(0));
      for (const t of store.tiles().filter((t) => !t.isConsumed)) {
        expect(fromTiles[t.row][t.col]).toBe(0); // one live tile per cell
        fromTiles[t.row][t.col] = t.value;
      }
      expect(fromTiles).toEqual(store.grid());
    }
  });

  describe('undo', () => {
    it('has nothing to undo at the start of a game', () => {
      const store = setup();
      expect(store.canUndo()).toBe(false);
      expect(store.undo()).toBe(false);
    });

    it('takes back the last move, its score and the tile it spawned', () => {
      const store = setup();
      const start: Grid = [
        [4, 4, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ];
      load(store, start);
      store.move('right');
      expect(store.score()).toBe(8);

      expect(store.undo()).toBe(true);
      expect(store.grid()).toEqual(start);
      expect(store.score()).toBe(0);
      expect(store.tiles().map((t) => [t.row, t.col, t.value])).toEqual([
        [0, 0, 4],
        [0, 1, 4],
      ]);
    });

    it('undoes only one move', () => {
      const store = setup();
      store.move('down');
      store.move('right');
      expect(store.undo()).toBe(true);
      expect(store.canUndo()).toBe(false);
      expect(store.undo()).toBe(false);
    });

    it('keeps the best score', () => {
      const store = setup();
      load(store, [
        [4, 4, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ]);
      store.move('left');
      store.undo();
      expect(store.best()).toBe(8);
    });

    it('can take back the move that ended the game', () => {
      const store = setup();
      const before: Grid = [
        [4, 8, 16, 0],
        [4, 2, 4, 2],
        [2, 4, 2, 4],
        [4, 2, 4, 2],
      ];
      load(store, before);
      // moving right leaves (0,0) as the only empty cell; the spawned 2 there leaves no move
      store.move('right');
      expect(store.status()).toBe('over');
      store.undo();
      expect(store.grid()).toEqual(before);
      expect(store.status()).toBe('playing');
    });

    it('is cleared by a new game', () => {
      const store = setup();
      store.move('down');
      store.newGame();
      expect(store.canUndo()).toBe(false);
    });
  });

  describe('saving the game between visits', () => {
    const saved = (overrides: object = {}) =>
      JSON.stringify({
        version: 1,
        grid: [
          [2, 4, 8, 16],
          [0, 0, 0, 0],
          [0, 0, 32, 0],
          [0, 0, 0, 2],
        ],
        score: 120,
        keepPlaying: false,
        ...overrides,
      });

    function restoreFrom(json: string): GameStore {
      localStorage.clear();
      localStorage.setItem('ng2048.game', json);
      TestBed.configureTestingModule({ providers: [{ provide: RANDOM, useValue: firstCellTwo }] });
      return TestBed.inject(GameStore);
    }

    it('saves after every move', () => {
      const store = setup();
      load(store, [
        [2, 2, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ]);
      store.move('left');
      expect(JSON.parse(localStorage.getItem('ng2048.game')!)).toEqual({
        version: 1,
        grid: store.grid(),
        score: 4,
        keepPlaying: false,
        previous: {
          grid: [
            [2, 2, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
          ],
          score: 0,
          keepPlaying: false,
        },
      });
    });

    it('saves a new game straight away', () => {
      const store = setup();
      store.newGame();
      expect(JSON.parse(localStorage.getItem('ng2048.game')!)).toMatchObject({ grid: store.grid(), score: 0 });
    });

    it('restores the board, score and tiles', () => {
      const store = restoreFrom(saved());
      expect(store.grid()).toEqual(JSON.parse(saved()).grid);
      expect(store.score()).toBe(120);
      expect(store.status()).toBe('playing');
      expect(store.tiles().map((t) => [t.row, t.col, t.value])).toEqual([
        [0, 0, 2],
        [0, 1, 4],
        [0, 2, 8],
        [0, 3, 16],
        [2, 2, 32],
        [3, 3, 2],
      ]);
      expect(store.tiles().some((t) => t.isNew || t.isMerged || t.isConsumed)).toBe(false);
    });

    it('carries on from the restored game', () => {
      const store = restoreFrom(saved());
      expect(store.move('down')).toBe(true);
      expect(store.grid()[2]).toEqual([0, 0, 8, 16]);
      expect(store.grid()[3]).toEqual([2, 4, 32, 2]);
    });

    const wonGrid = [
      [2048, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];

    it('restores a won game as won', () => {
      expect(restoreFrom(saved({ grid: wonGrid })).status()).toBe('won');
    });

    it('remembers "keep going" after a win', () => {
      expect(restoreFrom(saved({ grid: wonGrid, keepPlaying: true })).status()).toBe('playing');
    });

    it('restores a finished game as game over', () => {
      const store = restoreFrom(
        saved({
          grid: [
            [2, 4, 2, 4],
            [4, 2, 4, 2],
            [2, 4, 2, 4],
            [4, 2, 4, 2],
          ],
        }),
      );
      expect(store.status()).toBe('over');
    });

    it('raises the best score to the restored score', () => {
      const store = restoreFrom(saved());
      expect(store.best()).toBe(120);
    });

    it('restores the undo step', () => {
      const previous = { grid: JSON.parse(saved()).grid, score: 100, keepPlaying: false };
      previous.grid[1][0] = 4;
      const store = restoreFrom(saved({ previous }));
      expect(store.canUndo()).toBe(true);
      store.undo();
      expect(store.score()).toBe(100);
      expect(store.grid()[1][0]).toBe(4);
    });

    it('loads saves made before undo existed', () => {
      const store = restoreFrom(saved({ previous: undefined }));
      expect(store.score()).toBe(120);
      expect(store.canUndo()).toBe(false);
    });

    it.each([
      ['an invalid undo step', saved({ previous: { grid: [[2]], score: 0, keepPlaying: false } })],
      ['corrupt JSON', '{not json'],
      ['a different version', saved({ version: 2 })],
      ['a wrong-sized board', saved({ grid: [[2, 0], [0, 0]] })],
      ['a value that is not a tile', saved({ grid: [[3, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]] })],
      ['a value that is not a number', saved({ grid: [['2', 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]] })],
      ['an empty board', saved({ grid: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]] })],
      ['a negative score', saved({ score: -5 })],
      ['a missing field', saved({ keepPlaying: undefined })],
      ['null', 'null'],
    ])('starts a new game when the save has %s', (_, json) => {
      const store = restoreFrom(json);
      expect(store.score()).toBe(0);
      expect(store.grid().flat().filter((v) => v !== 0)).toEqual([2, 2]);
    });
  });

  it('loads the saved best score', () => {
    localStorage.setItem('ng2048.best', '512');
    TestBed.configureTestingModule({ providers: [{ provide: RANDOM, useValue: firstCellTwo }] });
    expect(TestBed.inject(GameStore).best()).toBe(512);
  });
});
