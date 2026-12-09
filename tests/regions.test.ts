import { afterEach, describe, expect, it } from 'vitest';
import { parseAmount, rs, setMoneyRegion } from '../lib/money';
import { darazUrls, DEFAULT_REGION, isOrdersList, LOGIN_URL_RE, regionById, regionOfUrl } from '../lib/regions';

afterEach(() => setMoneyRegion(DEFAULT_REGION));

describe('regions', () => {
  it('knows each country from its Daraz address', () => {
    expect(regionOfUrl('https://my.daraz.com.np/customer/order/index')?.id).toBe('np');
    expect(regionOfUrl('https://my.daraz.pk/customer/order/index?spm=x')?.id).toBe('pk');
    expect(regionOfUrl('https://www.daraz.com.bd/')?.id).toBe('bd');
    expect(regionOfUrl('https://my.daraz.lk/customer/order/index/')?.id).toBe('lk');
    expect(regionOfUrl('https://notdaraz.pk/')).toBeNull();
    expect(regionOfUrl('https://evil.com/?u=my.daraz.pk')).toBeNull();
  });

  it('recognises My Orders in every country, and nothing else', () => {
    expect(isOrdersList('https://my.daraz.pk/customer/order/index?spm=a2a0e.x')).toBe(true);
    expect(isOrdersList('https://my.daraz.com.bd/customer/order/index/')).toBe(true);
    expect(isOrdersList('https://my.daraz.lk/customer/order/index')).toBe(true);
    expect(isOrdersList('https://my.daraz.pk/customer/order/view/?tradeOrderId=1')).toBe(false);
    expect(isOrdersList('https://www.daraz.pk/customer/order/index')).toBe(false);
  });

  it('builds each country’s addresses', () => {
    const pk = darazUrls(regionById('pk')!);
    expect(pk.detailUrl('123')).toBe('https://my.daraz.pk/customer/order/view/?tradeOrderId=123');
    expect(LOGIN_URL_RE.test(pk.loginUrl)).toBe(true);
  });

  it('reads amounts in each currency', () => {
    expect(parseAmount('Rs. 1,299')).toBe(129900);
    expect(parseAmount('৳ 1,299.50')).toBe(129950);
    expect(parseAmount('Tk 450')).toBe(45000);
    expect(parseAmount('PKR 2,500')).toBe(250000);
    expect(parseAmount('- ৳ 30')).toBe(-3000);
  });

  it('formats amounts the local way', () => {
    setMoneyRegion(regionById('np'));
    expect(rs(12345600)).toBe('Rs 1,23,456');
    setMoneyRegion(regionById('pk'));
    expect(rs(12345600)).toBe('Rs 123,456');
    setMoneyRegion(regionById('bd'));
    expect(rs(12345600)).toBe('৳ 1,23,456');
  });
});
