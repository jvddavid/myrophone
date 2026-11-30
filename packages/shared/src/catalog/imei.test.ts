import { describe, expect, it } from 'bun:test';
import { chooseImei1, extractImeis, isImei, selectImei1 } from './imei';

describe('isImei', () => {
  it('accepts 15 digits with a valid Luhn check digit', () => {
    expect(isImei('356938035643809')).toBe(true);
    expect(isImei('490154203237518')).toBe(true);
    expect(isImei('123456789012347')).toBe(true);
    expect(isImei('990000000000010')).toBe(true);
    expect(isImei('990000000000002')).toBe(true);
    expect(isImei('990000000000036')).toBe(true);
    expect(isImei('990000000000044')).toBe(true);
    expect(isImei('990000000000051')).toBe(true);
    expect(isImei('990000000000069')).toBe(true);
    expect(isImei('990000000000077')).toBe(true);
  });

  it('rejects the wrong length, letters and a failed check digit', () => {
    expect(isImei('35693803564380')).toBe(false);
    expect(isImei('3569380356438091')).toBe(false);
    expect(isImei('35693803564380A')).toBe(false);
    expect(isImei('35693 8035643809')).toBe(false);
    expect(isImei('356938035643808')).toBe(false);
    expect(isImei('990000000000001')).toBe(false);
    expect(isImei('990000000000003')).toBe(false);
  });
});

describe('selectImei1', () => {
  it('reads one IMEI from surrounding text', () => {
    expect(selectImei1('pedido 42 IMEI 490154203237518 lote 7')).toEqual({
      imei: '490154203237518',
      ignored: [],
    });
  });

  it('keeps the IMEI whose last four digits are the smaller number', () => {
    const selection = selectImei1(
      'IMEI 490154203237518 IMEI2 356938035643809 SN 12345678901234',
    );

    expect(selection).toEqual({
      imei: '356938035643809',
      ignored: ['490154203237518'],
    });
  });

  it('reads two IMEIs glued inside a longer digit run', () => {
    expect(extractImeis('356938035643809490154203237518')).toEqual([
      '356938035643809',
      '490154203237518',
    ]);
    expect(selectImei1('01 12335693803564380999')).toEqual({
      imei: '356938035643809',
      ignored: [],
    });
  });

  it('keeps the first IMEI when the last four digits tie', () => {
    expect(chooseImei1(['100000000063809', '356938035643809'])).toEqual({
      imei: '100000000063809',
      ignored: ['356938035643809'],
    });
  });

  it('ignores numbers that are not 15 digits or that fail Luhn', () => {
    expect(
      extractImeis(
        '356938035643808 12345678901234 1234567890123456 490154203237518',
      ),
    ).toEqual(['490154203237518']);
    expect(selectImei1('sem aparelho 12345')).toBeNull();
  });
});
