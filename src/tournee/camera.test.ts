import { describe, expect, it } from 'vitest';
import { cameraMidden, cameraZoom } from './Bord';
import { BORDEN } from './borden';

describe('camera van de tourkaart', () => {
  const kroeg = BORDEN.kroeg;

  it('zoomt in op een telefoon en niet op een breed scherm', () => {
    expect(cameraZoom(820, 340)).toBeGreaterThan(1.5);
    expect(cameraZoom(820, 1200)).toBe(1);
    expect(cameraZoom(820, 0)).toBe(1);
  });

  it('zoomt nooit verder dan het maximum', () => {
    expect(cameraZoom(820, 100)).toBe(2.4);
  });

  it('kijkt nooit buiten het bord', () => {
    const [x0, y0, w, h] = kroeg.viewBox;
    for (const v of kroeg.vakken) {
      const m = cameraMidden(kroeg.viewBox, 2, v);
      expect(m.x - m.b / 2).toBeGreaterThanOrEqual(x0);
      expect(m.x + m.b / 2).toBeLessThanOrEqual(x0 + w);
      expect(m.y - m.h / 2).toBeGreaterThanOrEqual(y0);
      expect(m.y + m.h / 2).toBeLessThanOrEqual(y0 + h);
    }
  });

  it('houdt het vak in beeld', () => {
    for (const v of kroeg.vakken) {
      const m = cameraMidden(kroeg.viewBox, 2, v);
      expect(Math.abs(v.x - m.x)).toBeLessThanOrEqual(m.b / 2);
      expect(Math.abs(v.y - m.y)).toBeLessThanOrEqual(m.h / 2);
    }
  });

  it('toont het hele bord zonder zoom', () => {
    const [x0, y0, w, h] = kroeg.viewBox;
    const m = cameraMidden(kroeg.viewBox, 1, kroeg.vakken[0]);
    expect(m).toEqual({ x: x0 + w / 2, y: y0 + h / 2, b: w, h });
  });
});
