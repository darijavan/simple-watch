import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Watch } from './watch';

/** Reads the angle in radians from a `rotateZ(<n>rad)` transform. */
function angleOf(el: Element | null): number {
  const match = /rotateZ\((-?[\d.e-]+)rad\)/.exec((el as HTMLElement).style.transform);
  if (!match) throw new Error(`No rotateZ transform on ${el?.className}`);
  return Number(match[1]);
}

function hands(container: HTMLElement) {
  return {
    hour: container.querySelector('.ph'),
    minute: container.querySelector('.pm'),
    second: container.querySelector('.ps'),
  };
}

describe('Watch', () => {
  let watch: Watch | undefined;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'requestAnimationFrame', 'cancelAnimationFrame'] });
  });

  afterEach(() => {
    watch?.suspend();
    watch = undefined;
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  describe('attach', () => {
    it('creates a container in document.body when no element is given', () => {
      watch = new Watch();
      watch.attach();

      const container = document.body.querySelector<HTMLElement>('.watch');
      expect(container).not.toBeNull();
      expect(container!.classList.contains('light')).toBe(true);
      expect(container!.style.width).toBe('300px');
      expect(container!.style.height).toBe('300px');
    });

    it('renders the face into the given element', () => {
      const el = document.createElement('section');
      watch = new Watch({ size: 200, theme: 'dark' });
      watch.attach(el);

      expect(el.classList.contains('watch')).toBe(true);
      expect(el.classList.contains('dark')).toBe(true);
      expect(el.style.width).toBe('200px');
      expect(el.querySelectorAll('.center, .ph, .pm, .ps')).toHaveLength(4);
      expect(el.querySelectorAll('.big-dash')).toHaveLength(12);
      expect(el.querySelectorAll('.small-dash')).toHaveLength(48);
      expect(el.querySelector('.digits')).toBeNull();
    });

    it('renders hour labels 1 to 12 when showDigits is set', () => {
      const el = document.createElement('div');
      watch = new Watch({ showDigits: true, size: 360 });
      watch.attach(el);

      const digits = [...el.querySelectorAll<HTMLElement>('.digits > *')];
      expect(digits.map((d) => d.innerText)).toEqual(
        Array.from({ length: 12 }, (_, i) => `${i + 1}`)
      );
      expect(digits.every((d) => d.style.fontSize === '20px')).toBe(true);
    });

    it('is a no-op while already running', () => {
      const el = document.createElement('div');
      watch = new Watch();
      watch.attach(el);
      watch.attach(el);

      expect(el.querySelectorAll('.dash-container')).toHaveLength(1);
    });
  });

  describe('setSize', () => {
    it('throws before attach', () => {
      expect(() => new Watch().setSize(100)).toThrow('Watch has not been attached');
    });

    it('resizes the face and its hour labels', () => {
      const el = document.createElement('div');
      watch = new Watch({ showDigits: true });
      watch.attach(el);
      watch.setSize(180);

      expect(el.style.width).toBe('180px');
      expect(el.style.height).toBe('180px');
      const digits = [...el.querySelectorAll<HTMLElement>('.digits > *')];
      expect(digits.every((d) => d.style.fontSize === '10px')).toBe(true);
    });
  });

  describe('hands', () => {
    it('point at the current time on the next frame', () => {
      vi.setSystemTime(new Date(2026, 0, 1, 3, 0, 0));
      const el = document.createElement('div');
      watch = new Watch();
      watch.attach(el);
      vi.advanceTimersToNextFrame();

      const { hour, minute, second } = hands(el);
      expect(angleOf(hour)).toBeCloseTo(0); // 3 o'clock: pointing right
      expect(angleOf(minute)).toBeCloseTo(-Math.PI / 2); // 12: pointing up
      expect(angleOf(second)).toBeCloseTo(-Math.PI / 2);
    });

    it('move the minute hand partway with the seconds', () => {
      vi.setSystemTime(new Date(2026, 0, 1, 9, 30, 30));
      const el = document.createElement('div');
      watch = new Watch();
      watch.attach(el);
      vi.advanceTimersToNextFrame();

      const { hour, minute, second } = hands(el);
      expect(angleOf(hour)).toBeCloseTo(((9 - 3 + 0.5) * Math.PI) / 6);
      expect(angleOf(minute)).toBeCloseTo(((30.5 - 15) * Math.PI) / 30);
      expect(angleOf(second)).toBeCloseTo(((30 - 15) * Math.PI) / 30);
    });

    it('interpolate the second hand by milliseconds only when smooth', () => {
      vi.setSystemTime(new Date(2026, 0, 1, 12, 0, 10, 500));
      const ticking = document.createElement('div');
      const smooth = document.createElement('div');
      const a = new Watch();
      const b = new Watch({ smooth: true });
      a.attach(ticking);
      b.attach(smooth);
      vi.advanceTimersToNextFrame();

      expect(angleOf(hands(ticking).second)).toBeCloseTo(((10 - 15) * Math.PI) / 30);
      expect(angleOf(hands(smooth).second)).toBeCloseTo(((10.5 - 15) * Math.PI) / 30);
      a.suspend();
      b.suspend();
    });
  });

  describe('suspend and resume', () => {
    it('stop and restart the hands', () => {
      vi.setSystemTime(new Date(2026, 0, 1, 12, 0, 0));
      const el = document.createElement('div');
      watch = new Watch();
      watch.attach(el);
      vi.advanceTimersToNextFrame();
      const { second } = hands(el);
      const before = angleOf(second);

      watch.suspend();
      vi.advanceTimersByTime(5000);
      expect(angleOf(second)).toBe(before);

      watch.resume();
      vi.advanceTimersToNextFrame();
      expect(angleOf(second)).toBeCloseTo(((5 - 15) * Math.PI) / 30);
    });
  });
});
