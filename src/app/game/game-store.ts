import { computed, Injectable, InjectionToken, inject, signal } from '@angular/core';
import { canMove, Cell, Direction, emptyGrid, Grid, hasWon, move, Random, SIZE, spawnTile } from './board';

/** Random source for tile placement; override in tests for deterministic games. */
export const RANDOM = new InjectionToken<Random>('RANDOM', { factory: () => Math.random });

const BEST_KEY = 'ng2048.best';
const GAME_KEY = 'ng2048.game';

/** A point in the game that can be returned to. */
interface Snapshot {
  grid: Grid;
  score: number;
  keepPlaying: boolean;
}

/**
 * What is stored between visits. Bump `version` if the shape changes; older saves are then ignored.
 * `previous` is the position before the last move, for undo; it is optional so saves made before
 * undo existed still load.
 */
interface SavedGame extends Snapshot {
  version: 1;
  previous?: Snapshot | null;
}

export type Status = 'playing' | 'won' | 'over';

/**
 * A tile as the UI draws it. `id` stays the same while a tile slides, so the view keeps its
 * element and can animate the position change.
 */
export interface Tile {
  id: number;
  value: number;
  row: number;
  col: number;
  /** Spawned on this turn: plays the appear animation. */
  isNew: boolean;
  /** Produced by a merge on this turn: plays the pop animation. */
  isMerged: boolean;
  /**
   * Merged away on this turn: still drawn while it slides into its partner,
   * then dropped on the next turn.
   */
  isConsumed: boolean;
}

@Injectable({ providedIn: 'root' })
export class GameStore {
  private readonly random = inject(RANDOM);

  private readonly _grid = signal<Grid>(emptyGrid());
  private readonly _tiles = signal<Tile[]>([]);
  private readonly _score = signal(0);
  private readonly _best = signal(readBest());
  private readonly _keepPlaying = signal(false);
  /** The position before the last move; null when there is nothing to undo. */
  private readonly _previous = signal<Snapshot | null>(null);
  private nextId = 1;

  readonly grid = this._grid.asReadonly();
  readonly tiles = this._tiles.asReadonly();
  readonly score = this._score.asReadonly();
  readonly best = this._best.asReadonly();
  readonly canUndo = computed(() => this._previous() !== null);

  readonly status = computed<Status>(() => {
    const grid = this._grid();
    if (hasWon(grid) && !this._keepPlaying()) return 'won';
    if (!canMove(grid)) return 'over';
    return 'playing';
  });

  constructor() {
    const saved = readGame();
    if (saved) {
      this.restore(saved);
    } else {
      this.newGame();
    }
  }

  newGame(): void {
    let grid = emptyGrid();
    const tiles: Tile[] = [];
    for (let i = 0; i < 2; i++) {
      const spawn = spawnTile(grid, this.random)!;
      grid = spawn.grid;
      tiles.push(this.createTile(grid, spawn.cell, { isNew: true }));
    }
    this._grid.set(grid);
    this._tiles.set(tiles);
    this._score.set(0);
    this._keepPlaying.set(false);
    this._previous.set(null);
    this.save();
  }

  /**
   * Takes back the last move, including the tile it spawned. Only one move can be undone:
   * afterwards there is nothing more to undo until the next move. The best score is kept.
   */
  undo(): boolean {
    const previous = this._previous();
    if (!previous) return false;
    this.load(previous);
    this._previous.set(null);
    this.save();
    return true;
  }

  /** Continue after reaching 2048. */
  continue(): void {
    this._keepPlaying.set(true);
    this.save();
  }

  /** Applies a move. Returns false (and changes nothing) if the move is not allowed or does nothing. */
  move(direction: Direction): boolean {
    if (this.status() !== 'playing') return false;

    const result = move(this._grid(), direction);
    if (!result.moved) return false;

    this._previous.set({ grid: this._grid(), score: this._score(), keepPlaying: this._keepPlaying() });

    // Tiles consumed last turn have finished their slide; drop them.
    const byCell = new Map(
      this._tiles()
        .filter((t) => !t.isConsumed)
        .map((t) => [cellKey(t), t] as const),
    );

    const tiles: Tile[] = result.moves.map(({ from, to, merged }) => {
      const tile = byCell.get(cellKey(from)) ?? this.createTile(this._grid(), from);
      return { ...tile, row: to.row, col: to.col, isNew: false, isMerged: false, isConsumed: merged };
    });
    for (const cell of result.merged) {
      tiles.push(this.createTile(result.grid, cell, { isMerged: true }));
    }

    const spawn = spawnTile(result.grid, this.random);
    if (spawn) tiles.push(this.createTile(spawn.grid, spawn.cell, { isNew: true }));

    this._grid.set(spawn ? spawn.grid : result.grid);
    this._tiles.set(tiles);

    if (result.gained > 0) {
      const score = this._score() + result.gained;
      this._score.set(score);
      if (score > this._best()) {
        this._best.set(score);
        writeBest(score);
      }
    }
    this.save();
    return true;
  }

  /** Puts the board in the given position, with tiles in place and no animation. */
  private load(snapshot: Snapshot): void {
    const tiles: Tile[] = [];
    snapshot.grid.forEach((row, r) =>
      row.forEach((value, c) => value && tiles.push(this.createTile(snapshot.grid, { row: r, col: c }))),
    );
    this._grid.set(snapshot.grid);
    this._tiles.set(tiles);
    this._score.set(snapshot.score);
    this._keepPlaying.set(snapshot.keepPlaying);
  }

  private restore(saved: SavedGame): void {
    this.load(saved);
    this._previous.set(saved.previous ?? null);
    // A best score cleared from storage should not be lower than a game still in progress.
    if (saved.score > this._best()) {
      this._best.set(saved.score);
      writeBest(saved.score);
    }
  }

  private save(): void {
    const game: SavedGame = {
      version: 1,
      grid: this._grid(),
      score: this._score(),
      keepPlaying: this._keepPlaying(),
      previous: this._previous(),
    };
    try {
      globalThis.localStorage?.setItem(GAME_KEY, JSON.stringify(game));
    } catch {
      // storage full or disabled: the game just won't survive a reload
    }
  }

  private createTile(grid: Grid, cell: Cell, flags: Partial<Pick<Tile, 'isNew' | 'isMerged'>> = {}): Tile {
    return {
      id: this.nextId++,
      value: grid[cell.row][cell.col],
      row: cell.row,
      col: cell.col,
      isNew: flags.isNew ?? false,
      isMerged: flags.isMerged ?? false,
      isConsumed: false,
    };
  }
}

function cellKey(cell: Cell): string {
  return `${cell.row},${cell.col}`;
}

/** Reads the saved game, or returns null if there is none or it is not a valid board. */
function readGame(): SavedGame | null {
  let data: unknown;
  try {
    const raw = globalThis.localStorage?.getItem(GAME_KEY);
    if (!raw) return null;
    data = JSON.parse(raw);
  } catch {
    return null; // storage disabled or corrupt JSON
  }
  return isSavedGame(data) ? data : null;
}

function isSavedGame(data: unknown): data is SavedGame {
  if (typeof data !== 'object' || data === null) return false;
  const { version, previous } = data as Partial<SavedGame>;
  return (
    version === 1 && isSnapshot(data) && (previous === undefined || previous === null || isSnapshot(previous))
  );
}

function isSnapshot(data: unknown): data is Snapshot {
  if (typeof data !== 'object' || data === null) return false;
  const game = data as Partial<Snapshot>;
  return (
    typeof game.keepPlaying === 'boolean' &&
    Number.isSafeInteger(game.score) &&
    game.score! >= 0 &&
    Array.isArray(game.grid) &&
    game.grid.length === SIZE &&
    game.grid.every(
      (row) => Array.isArray(row) && row.length === SIZE && row.every((v) => v === 0 || isTileValue(v)),
    ) &&
    game.grid.some((row) => row.some((v) => v !== 0))
  );
}

/** A power of two from 2 up. */
function isTileValue(v: unknown): boolean {
  return Number.isSafeInteger(v) && (v as number) >= 2 && Number.isInteger(Math.log2(v as number));
}

function readBest(): number {
  try {
    const n = Number(globalThis.localStorage?.getItem(BEST_KEY));
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0; // storage disabled (e.g. privacy mode)
  }
}

function writeBest(value: number): void {
  try {
    globalThis.localStorage?.setItem(BEST_KEY, String(value));
  } catch {
    // ignore: best score just won't persist
  }
}
