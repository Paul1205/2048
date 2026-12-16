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

  const tileValues = (el: HTMLElement) =>
    [...el.querySelectorAll('.tile')].map((t) => Number(t.textContent!.trim()));

  it('renders a 4x4 board with two starting tiles', async () => {
    const { el } = await render();
    expect(el.querySelectorAll('.cell')).toHaveLength(16);
    expect(tileValues(el)).toEqual([2, 2]);
    expect(el.querySelector('[data-testid="score"]')!.textContent).toBe('0');
  });

  it('moves on arrow keys and updates the score', async () => {
    const { fixture, el } = await render();
    // start: 2 at (0,0) and (0,1); pressing left merges them into a 4
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    await fixture.whenStable();
    expect(tileValues(el)).toEqual([4, 2]);
    expect(el.querySelector('[data-testid="score"]')!.textContent).toBe('4');
  });

  it('restarts on "New game"', async () => {
    const { fixture, el } = await render();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    await fixture.whenStable();
    el.querySelector<HTMLButtonElement>('.toolbar .button')!.click();
    await fixture.whenStable();
    expect(tileValues(el)).toEqual([2, 2]);
    expect(el.querySelector('[data-testid="score"]')!.textContent).toBe('0');
  });
});
