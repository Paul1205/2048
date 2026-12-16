import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Direction } from './game/board';
import { GameStore } from './game/game-store';

const KEY_DIRECTIONS: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
};

/** Minimum swipe distance in CSS pixels. */
const SWIPE_THRESHOLD = 24;

interface TileView {
  /** Changes when a tile should replay its appear/merge animation, so @for recreates the element. */
  key: string;
  value: number;
  isNew: boolean;
  isMerged: boolean;
}

@Component({
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
})
export class App {
  protected readonly game = inject(GameStore);

  protected readonly tiles = computed<TileView[]>(() => {
    const grid = this.game.grid();
    const turn = this.game.turn();
    const spawned = this.game.spawned();
    const merged = this.game.merged();

    return grid.flatMap((row, r) =>
      row.map((value, c) => {
        const isNew = spawned?.row === r && spawned?.col === c;
        const isMerged = merged.some((m) => m.row === r && m.col === c);
        return {
          key: isNew || isMerged ? `${r}-${c}-${turn}` : `${r}-${c}`,
          value,
          isNew,
          isMerged,
        };
      }),
    );
  });

  private swipeStart: { x: number; y: number } | null = null;

  protected onKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const direction = KEY_DIRECTIONS[event.key] ?? KEY_DIRECTIONS[event.key.toLowerCase()];
    if (!direction) return;
    event.preventDefault(); // stop arrow keys from scrolling the page
    this.game.move(direction);
  }

  protected onPointerDown(event: PointerEvent): void {
    this.swipeStart = { x: event.clientX, y: event.clientY };
  }

  protected onPointerUp(event: PointerEvent): void {
    if (!this.swipeStart) return;
    const dx = event.clientX - this.swipeStart.x;
    const dy = event.clientY - this.swipeStart.y;
    this.swipeStart = null;

    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_THRESHOLD) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      this.game.move(dx > 0 ? 'right' : 'left');
    } else {
      this.game.move(dy > 0 ? 'down' : 'up');
    }
  }

  protected onPointerCancel(): void {
    this.swipeStart = null;
  }

  /** Tiles above 2048 share one "super" colour. */
  protected tileClass(value: number): string {
    return value > 2048 ? 'tile-super' : `tile-${value}`;
  }
}
