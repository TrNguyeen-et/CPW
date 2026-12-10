import { describe, expect, it } from 'vitest';
import {
  SAMPLE_THRESHOLD,
  analyzeProductReviews,
  calculateCPW,
  detectPlatformFromUrl,
  normalizeVietnameseAndTeencode,
} from './analyzer';
import type { ScannedProduct } from '../types/cpw';

describe('CPW Scanner Engine', () => {
  it('chuẩn hóa tiếng Việt có dấu, không dấu và teencode (FR-04)', () => {
    const normalized = normalizeVietnameseAndTeencode('Vải mong wa, ko dc bền, giat ms 2 lần bị xu long');
    expect(normalized).toContain('mong');
    expect(normalized).toContain('khong duoc');
    expect(normalized).toContain('moi');
    expect(normalized).toContain('xu long');
  });

  it('nhận diện đúng sàn Shopee, TikTok Shop, Lazada (FR-01)', () => {
    expect(detectPlatformFromUrl('https://shopee.vn/product/123').platform).toBe('shopee');
    expect(detectPlatformFromUrl('https://vt.tiktok.com/ZS12345').platform).toBe('tiktok');
    expect(detectPlatformFromUrl('https://www.lazada.vn/products/abc.html').platform).toBe('lazada');
    expect(detectPlatformFromUrl('https://example.com/item').valid).toBe(false);
  });

  it('tách đánh giá giao hàng khỏi chất lượng (BR3) và tính tỷ lệ trên tổng N (BR2)', () => {
    const mock: ScannedProduct = {
      id: 'test-1',
      url: 'https://shopee.vn/item/1',
      platform: 'shopee',
      title: 'Áo test',
      shopName: 'Shop test',
      price: 100000,
      category: 'ao_thun',
      totalReviews: 100,
      lowStarCount: 10,
      cachedAt: '2026-12-09T12:00:00Z',
      reviews: [
        { id: '1', stars: 1, text: 'Vải quá mỏng', date: '2026-12-01' },
        { id: '2', stars: 1, text: 'Giao hàng chậm quá, shipper thái độ', date: '2026-12-02' },
      ],
    };

    const result = analyzeProductReviews(mock);
    expect(result.conclusionHidden).toBe(false);
    expect(result.qualityStats.length).toBe(1);
    expect(result.qualityStats[0].count).toBe(1);
    expect(result.qualityStats[0].percentage).toBe(1); // 1/100 = 1% (BR2)
    expect(result.shippingStats.length).toBe(1);
    expect(result.qualityIssueRate).toBe(1);
  });

  it('ẩn kết luận khi cỡ mẫu dưới ngưỡng 20 (FR-07, BR1)', () => {
    const smallSample: ScannedProduct = {
      id: 'test-small',
      url: 'https://shopee.vn/item/2',
      platform: 'shopee',
      title: 'Áo mới bán',
      shopName: 'Shop mới',
      price: 120000,
      category: 'ao_thun',
      totalReviews: SAMPLE_THRESHOLD - 5,
      lowStarCount: 2,
      cachedAt: '2026-12-09T12:00:00Z',
      reviews: [{ id: '1', stars: 1, text: 'Vải mỏng', date: '2026-12-01' }],
    };

    const result = analyzeProductReviews(smallSample);
    expect(result.confidence).toBe('insufficient');
    expect(result.conclusionHidden).toBe(true);
  });

  it('tính chính xác Cost-Per-Wear theo công thức FR-08', () => {
    // (200.000 + 20.000 - 40.000) / 30 = 6.000
    const cpw = calculateCPW({
      price: 200000,
      laundryAndRepairFee: 20000,
      resaleValue: 40000,
      expectedWears: 30,
    });
    expect(cpw).toBe(6000);
  });
});
