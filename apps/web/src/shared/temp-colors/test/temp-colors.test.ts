import { pickSmartIconColor } from '../../temp-colors';

/** Texto escuro para fundos claros; claro para fundos escuros. */
const DARK_TEXT = '#0F172A';
const LIGHT_TEXT = '#F8FAFC';

describe('pickSmartIconColor', () => {
  it('returns dark text for a light 3-digit hex', () => {
    expect(pickSmartIconColor('#fff')).toBe(DARK_TEXT);
  });

  it('returns light text for a dark 3-digit hex', () => {
    expect(pickSmartIconColor('#000')).toBe(LIGHT_TEXT);
  });

  it('parses a 6-digit hex without the leading #', () => {
    expect(pickSmartIconColor('ffffff')).toBe(DARK_TEXT);
    expect(pickSmartIconColor('000000')).toBe(LIGHT_TEXT);
  });

  it('parses a 6-digit hex with the leading #', () => {
    expect(pickSmartIconColor('#ffffff')).toBe(DARK_TEXT);
    expect(pickSmartIconColor('#000000')).toBe(LIGHT_TEXT);
  });

  it('handles the alpha of an 8-digit hex by blending over white', () => {
    // preto com alfa 0 é branco puro → texto escuro
    expect(pickSmartIconColor('#00000000')).toBe(DARK_TEXT);
    // preto opaco → texto claro
    expect(pickSmartIconColor('#000000ff')).toBe(LIGHT_TEXT);
  });

  it('handles the alpha of a 4-digit hex', () => {
    expect(pickSmartIconColor('#0000')).toBe(DARK_TEXT);
    expect(pickSmartIconColor('#000f')).toBe(LIGHT_TEXT);
  });

  it('trims surrounding whitespace', () => {
    expect(pickSmartIconColor('  #ffffff  ')).toBe(DARK_TEXT);
  });

  it('falls back to dark text for an unparseable color', () => {
    expect(pickSmartIconColor('#gggggg')).toBe(DARK_TEXT);
    expect(pickSmartIconColor('rgb(0,0,0)')).toBe(DARK_TEXT);
    expect(pickSmartIconColor('#12345')).toBe(DARK_TEXT);
  });

  it('falls back to dark text for an empty or absent color', () => {
    expect(pickSmartIconColor('')).toBe(DARK_TEXT);
    expect(pickSmartIconColor('   ')).toBe(DARK_TEXT);
    expect(pickSmartIconColor(undefined)).toBe(DARK_TEXT);
    expect(pickSmartIconColor(null)).toBe(DARK_TEXT);
  });

  it('switches to light text around the brightness threshold of 160', () => {
    // #a0a0a0 tem luminância 160 → ainda escuro (limiar inclusivo)
    expect(pickSmartIconColor('#a0a0a0')).toBe(DARK_TEXT);
    // #9f9f9f tem luminância 159 → texto claro
    expect(pickSmartIconColor('#9f9f9f')).toBe(LIGHT_TEXT);
  });
});