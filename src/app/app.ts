import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';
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

/** Joins numbers for speech: [16] -> "16", [16, 8, 4] -> "16, 8 and 4". */
function listOf(values: number[]): string {
  return values.length === 1 ? `${values[0]}` : `${values.slice(0, -1).join(', ')} and ${values.at(-1)}`;
}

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

  /**
   * The board as screen readers see it: rows of cells, each labelled with its position and tile.
   * The visible tiles are drawn in a separate layer that is hidden from assistive technology.
   */
  protected readonly rows = computed(() =>
    this.game.grid().map((row, r) =>
      row.map((value, c) => `Row ${r + 1}, column ${c + 1}: ${value ? value : 'empty'}`),
    ),
  );

  private readonly swUpdate = inject(SwUpdate, { optional: true });
  /** Set when the service worker has downloaded a newer version of the app. */
  protected readonly updateReady = signal(false);

  constructor() {
    // Installed copies keep running the cached version; offer the newer one once it has downloaded.
    if (this.swUpdate?.isEnabled) {
      this.swUpdate.versionUpdates.subscribe((event) => {
        if (event.type === 'VERSION_READY') this.updateReady.set(true);
      });
    }
  }

  protected reloadForUpdate(): void {
    document.location.reload();
  }

  /** Text for the polite live region, read out after each action. */
  protected readonly announcement = signal('');
  /** Alternates so that announcing the same text twice still counts as a change. */
  private announceToggle = false;

  private swipeStart: { x: number; y: number } | null = null;

  protected onKeydown(event: KeyboardEvent): void {
    if (isUndoKey(event)) {
      event.preventDefault();
      this.undo();
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const direction = KEY_DIRECTIONS[event.key] ?? KEY_DIRECTIONS[event.key.toLowerCase()];
    if (!direction) return;
    event.preventDefault(); // stop arrow keys from scrolling the page
    this.move(direction);
  }

  protected move(direction: Direction): void {
    if (!this.game.move(direction)) return;
    const merges = this.game
      .tiles()
      .filter((t) => t.isMerged)
      .map((t) => t.value)
      .sort((a, b) => b - a);
    const merged = merges.length ? ` Merged ${listOf(merges)}.` : '';
    this.announce(`Moved ${direction}.${merged} Score ${this.game.score()}.`);
  }

  protected undo(): void {
    if (this.game.undo()) this.announce(`Move undone. Score ${this.game.score()}.`);
  }

  protected newGame(): void {
    this.game.newGame();
    this.announce('New game started.');
  }

  protected continueGame(): void {
    this.game.continue();
    this.announce('Keep going. Try for a bigger tile.');
  }

  private announce(text: string): void {
    this.announceToggle = !this.announceToggle;
    this.announcement.set(this.announceToggle ? text : `${text}\u00a0`);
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
      this.move(dx > 0 ? 'right' : 'left');
    } else {
      this.move(dy > 0 ? 'down' : 'up');
    }
  }

  protected onPointerCancel(): void {
    this.swipeStart = null;
  }

  /** Number of digits in a tile's value; the stylesheet shrinks the text for longer numbers. */
  protected digits(value: number): number {
    return String(value).length;
  }

  /** Tiles above 2048 share one "super" colour. */
  protected tileClass(value: number): string {
    return value > 2048 ? 'tile-super' : `tile-${value}`;
  }
}
