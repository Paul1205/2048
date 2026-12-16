import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { RANDOM } from './game/game-store';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [{ provide: RANDOM, useValue: () => 0 }],
    }).compileComponents();
  });

  async function render() {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  /** Values of the tiles on the board, excluding halves of a merge that are still sliding. */
  const tileValues = (el: HTMLElement) =>
    [...el.querySelectorAll('.tile-position:not(.tile-consumed) .tile')].map((t) => Number(t.textContent!.trim()));

  it('renders a 4x4 board with two starting tiles', async () => {
    const { el } = await render();
    expect(el.querySelectorAll('.cell')).toHaveLength(16);
    expect(tileValues(el)).toEqual([2, 2]);
    expect(el.querySelector('[data-testid="score"]')!.textContent).toBe('0');
  });

  it('positions each tile by row and column', async () => {
    const { el } = await render();
    const positions = [...el.querySelectorAll<HTMLElement>('.tile-position')].map((t) => [
      t.style.getPropertyValue('--row'),
      t.style.getPropertyValue('--col'),
    ]);
    expect(positions).toEqual([
      ['0', '0'],
      ['0', '1'],
    ]);
  });

  it('keeps the same element for a sliding tile', async () => {
    const { fixture, el } = await render();
    const before = el.querySelectorAll('.tile-position')[1];
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    await fixture.whenStable();
    expect(el.querySelectorAll('.tile-position')[1]).toBe(before);
    expect((before as HTMLElement).style.getPropertyValue('--row')).toBe('3');
  });

  it('moves on arrow keys and updates the score', async () => {
    const { fixture, el } = await render();
    // start: 2 at (0,0) and (0,1); pressing left merges them into a 4
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    await fixture.whenStable();
    expect(tileValues(el)).toEqual([4, 2]);
    expect(el.querySelector('[data-testid="score"]')!.textContent).toBe('4');
  });

  it('undoes the last move from the button and from Ctrl+Z / U', async () => {
    const { fixture, el } = await render();
    const undo = el.querySelector<HTMLButtonElement>('[data-testid="undo"]')!;
    const score = () => el.querySelector('[data-testid="score"]')!.textContent;
    expect(undo.disabled).toBe(true);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    await fixture.whenStable();
    expect(score()).toBe('4');
    expect(undo.disabled).toBe(false);

    undo.click();
    await fixture.whenStable();
    expect(score()).toBe('0');
    expect(tileValues(el)).toEqual([2, 2]);
    expect(undo.disabled).toBe(true);

    for (const init of [{ key: 'z', ctrlKey: true }, { key: 'z', metaKey: true }, { key: 'u' }]) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
      await fixture.whenStable();
      expect(score()).toBe('4');
      document.dispatchEvent(new KeyboardEvent('keydown', init));
      await fixture.whenStable();
      expect(score()).toBe('0');
    }
  });

  describe('accessibility', () => {
    const announced = (el: HTMLElement) =>
      el.querySelector('[data-testid="announcer"]')!.textContent!.replace(/\u00a0/g, '').trim();

    it('exposes the board as a grid of labelled cells and hides the drawn tiles', async () => {
      const { el } = await render();
      const board = el.querySelector('.board')!;
      expect(board.getAttribute('role')).toBe('grid');
      expect(board.getAttribute('tabindex')).toBe('0');
      expect(el.querySelectorAll('[role="row"]')).toHaveLength(4);
      const labels = [...el.querySelectorAll('[role="gridcell"]')].map((c) => c.getAttribute('aria-label'));
      expect(labels).toHaveLength(16);
      expect(labels.slice(0, 3)).toEqual(['Row 1, column 1: 2', 'Row 1, column 2: 2', 'Row 1, column 3: empty']);
      expect(el.querySelector('.tiles')!.getAttribute('aria-hidden')).toBe('true');
    });

    it('announces moves, merges, undo and new games', async () => {
      const { fixture, el } = await render();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
      await fixture.whenStable();
      expect(announced(el)).toBe('Moved left. Merged 4. Score 4.');

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
      await fixture.whenStable();
      expect(announced(el)).toBe('Moved down. Score 4.');

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'u' }));
      await fixture.whenStable();
      expect(announced(el)).toBe('Move undone. Score 4.');

      el.querySelector<HTMLButtonElement>('[data-testid="new-game"]')!.click();
      await fixture.whenStable();
      expect(announced(el)).toBe('New game started.');
    });

    it('re-announces identical text', async () => {
      const { fixture, el } = await render();
      const raw = () => el.querySelector('[data-testid="announcer"]')!.textContent;
      el.querySelector<HTMLButtonElement>('[data-testid="new-game"]')!.click();
      await fixture.whenStable();
      const first = raw();
      el.querySelector<HTMLButtonElement>('[data-testid="new-game"]')!.click();
      await fixture.whenStable();
      expect(raw()).not.toBe(first);
    });

    it('says nothing when a move does nothing', async () => {
      const { fixture, el } = await render();
      // start: 2s at (0,0) and (0,1); up changes nothing
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
      await fixture.whenStable();
      expect(announced(el)).toBe('');
    });
  });

  it('restarts on "New game"', async () => {
    const { fixture, el } = await render();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    await fixture.whenStable();
    el.querySelector<HTMLButtonElement>('[data-testid="new-game"]')!.click();
    await fixture.whenStable();
    expect(tileValues(el)).toEqual([2, 2]);
    expect(el.querySelector('[data-testid="score"]')!.textContent).toBe('0');
  });
});
