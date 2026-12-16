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

  it('loads the saved best score', () => {
    localStorage.setItem('ng2048.best', '512');
    TestBed.configureTestingModule({ providers: [{ provide: RANDOM, useValue: firstCellTwo }] });
    expect(TestBed.inject(GameStore).best()).toBe(512);
  });
});
