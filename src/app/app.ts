import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Direction, SIZE } from './game/board';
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

/** Ctrl+Z / Cmd+Z, or U on its own. */
function isUndoKey(event: KeyboardEvent): boolean {
  const key = event.key.toLowerCase();
  if (event.altKey || event.shiftKey) return false;
  if (key === 'z') return event.ctrlKey || event.metaKey;
  return key === 'u' && !event.ctrlKey && !event.metaKey;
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

  /** The 16 empty background cells; tiles are drawn in a layer above them. */
  protected readonly cells = Array.from({ length: SIZE * SIZE }, (_, i) => i);

  private swipeStart: { x: number; y: number } | null = null;

  protected onKeydown(event: KeyboardEvent): void {
    if (isUndoKey(event)) {
      event.preventDefault();
      this.game.undo();
      return;
    }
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
