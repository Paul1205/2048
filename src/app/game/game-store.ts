import { computed, Injectable, InjectionToken, inject, signal } from '@angular/core';
import { canMove, Cell, Direction, emptyGrid, Grid, hasWon, move, Random, spawnTile } from './board';

/** Random source for tile placement; override in tests for deterministic games. */
export const RANDOM = new InjectionToken<Random>('RANDOM', { factory: () => Math.random });

const BEST_KEY = 'ng2048.best';

export type Status = 'playing' | 'won' | 'over';

@Injectable({ providedIn: 'root' })
export class GameStore {
  private readonly random = inject(RANDOM);

  private readonly _grid = signal<Grid>(emptyGrid());
  private readonly _score = signal(0);
  private readonly _best = signal(readBest());
  private readonly _keepPlaying = signal(false);
  /** Incremented on every successful move; used to replay tile animations. */
  private readonly _turn = signal(0);
  private readonly _spawned = signal<Cell | null>(null);
  private readonly _merged = signal<Cell[]>([]);

  readonly grid = this._grid.asReadonly();
  readonly score = this._score.asReadonly();
  readonly best = this._best.asReadonly();
  readonly turn = this._turn.asReadonly();
  readonly spawned = this._spawned.asReadonly();
  readonly merged = this._merged.asReadonly();

  readonly status = computed<Status>(() => {
    const grid = this._grid();
    if (hasWon(grid) && !this._keepPlaying()) return 'won';
    if (!canMove(grid)) return 'over';
    return 'playing';
  });

  constructor() {
    this.newGame();
  }

  newGame(): void {
    let grid = emptyGrid();
    let last: Cell | null = null;
    for (let i = 0; i < 2; i++) {
      const spawn = spawnTile(grid, this.random)!;
      grid = spawn.grid;
      last = spawn.cell;
    }
    this._grid.set(grid);
    this._score.set(0);
    this._keepPlaying.set(false);
    this._merged.set([]);
    this._spawned.set(last);
    this._turn.update((t) => t + 1);
  }

  /** Continue after reaching 2048. */
  continue(): void {
    this._keepPlaying.set(true);
  }

  /** Applies a move. Returns false (and changes nothing) if the move is not allowed or does nothing. */
  move(direction: Direction): boolean {
    if (this.status() !== 'playing') return false;

    const result = move(this._grid(), direction);
    if (!result.moved) return false;

    const spawn = spawnTile(result.grid, this.random);
    this._grid.set(spawn ? spawn.grid : result.grid);
    this._spawned.set(spawn?.cell ?? null);
    this._merged.set(result.merged);
    this._turn.update((t) => t + 1);

    if (result.gained > 0) {
      const score = this._score() + result.gained;
      this._score.set(score);
      if (score > this._best()) {
        this._best.set(score);
        writeBest(score);
      }
    }
    return true;
  }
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
