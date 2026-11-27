// Unit test for the R17 WCAG contrast helper (test-utils/contrast.ts), against known values.
import { AA, contrastRatio, parseColour, relativeLuminance } from '../../test-utils/contrast';

describe('WCAG contrast helper', () => {
  it('black on white is 21:1, and the order of the colours does not matter', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
  });

  it('a colour on itself is 1:1', () => {
    expect(contrastRatio('#00668A', '#00668A')).toBeCloseTo(1, 10);
  });

  it('#777777 on white is about 4.48:1 (just under AA for normal text)', () => {
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeLessThan(AA.normal);
  });

  it('relative luminance: black 0, white 1; short hex and rgb() parse like long hex', () => {
    expect(relativeLuminance('#000')).toBe(0);
    expect(relativeLuminance('#fff')).toBeCloseTo(1, 10);
    expect(parseColour('#0af')).toEqual(parseColour('#00AAFF'));
    expect(parseColour('rgb(0, 170, 255)')).toEqual([0, 170, 255]);
    expect(() => parseColour('rgba(0,0,0,0.5)')).toThrow('unsupported');
  });
});
