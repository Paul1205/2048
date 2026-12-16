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

  it('loads the saved best score', () => {
    localStorage.setItem('ng2048.best', '512');
    TestBed.configureTestingModule({ providers: [{ provide: RANDOM, useValue: firstCellTwo }] });
    expect(TestBed.inject(GameStore).best()).toBe(512);
  });
});
