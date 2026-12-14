import type { Platform, RawReview } from '../src/types/cpw';

export interface ExtractedPageData {
  url: string;
  platform: Platform;
  title: string;
  price: number;
  totalReviews: number;
  reviews: RawReview[];
  note?: string;
}

/**
 * Hàm này được inject vào tab đang mở (Shopee / Lazada / TikTok Shop)
 * để đọc dữ liệu thật đang hiển thị trên DOM, không gọi API ngầm trái phép.
 */
export function extractProductFromActivePage(): ExtractedPageData {
  const url = window.location.href;
  const host = window.location.hostname.toLowerCase();

  let platform: Platform = 'manual';
  if (host.includes('shopee.vn')) platform = 'shopee';
  else if (host.includes('lazada.vn')) platform = 'lazada';
  else if (host.includes('tiktok.com')) platform = 'tiktok';

  const parseVndNumber = (text: string): number => {
    const firstMatch = text.match(/(\d[\d.,]*)/);
    if (!firstMatch) return 0;
    const digits = firstMatch[1].replace(/[^\d]/g, '');
    return digits ? Number(digits) : 0;
  };

  // 1. Lấy tiêu đề sản phẩm
  const titleEl =
    document.querySelector('h1') ||
    document.querySelector('[data-sqe="name"]') ||
    document.querySelector('.pdp-mod-product-badge-title');
  const title = titleEl?.textContent?.trim() || document.title || 'Sản phẩm đang xem';

  // 2. Lấy giá niêm yết thật từ trang (kiểm tra selector và ký tự ₫)
  let price = 0;
  const priceSelectors = [
    '.pqTWkA', // Shopee
    '.G27FPf', // Shopee alt
    '.IZPeGZ', // Shopee 2025/2026
    '.pdp-price_type_normal', // Lazada
    '[class*="price"]',
  ];
  for (const sel of priceSelectors) {
    const el = document.querySelector(sel);
    if (el?.textContent) {
      const parsed = parseVndNumber(el.textContent);
      if (parsed >= 1000 && parsed <= 50000000) {
        price = parsed;
        break;
      }
    }
  }

  // Dự phòng: tìm phần tử hiển thị giá có ký tự ₫ (VD: 75.000₫ hoặc ₫75.000) ở phần trên trang
  if (price === 0) {
    const candidates = Array.from(document.querySelectorAll('div, span')).slice(0, 400);
    for (const node of candidates) {
      const txt = node.textContent?.trim() || '';
      if (txt.includes('₫') && txt.length <= 28 && /\d/.test(txt)) {
        const parsed = parseVndNumber(txt);
        if (parsed >= 1000 && parsed <= 50000000) {
          price = parsed;
          break;
        }
      }
    }
  }

  // 3. Lấy các đoạn đánh giá đang hiển thị trên trang
  const reviewSelectors = [
    '.shopee-product-rating__content', // Shopee
    '[class*="Em3Qhp"]', // Shopee new
    '.item-content .content', // Lazada
    '[data-e2e="review-item"]', // TikTok
    '[class*="review"] [class*="content"]',
  ];

  const collectedTexts = new Set<string>();
  for (const sel of reviewSelectors) {
    document.querySelectorAll(sel).forEach((node) => {
      const txt = node.textContent?.trim();
      if (txt && txt.length >= 6 && txt.length <= 800) {
        collectedTexts.add(txt);
      }
    });
  }

  const reviews: RawReview[] = Array.from(collectedTexts).map((text, idx) => ({
    id: `dom-${idx}`,
    stars: 2,
    text,
    date: new Date().toISOString().slice(0, 10),
  }));

  // 4. Ước lượng tổng số đánh giá N đang hiển thị
  let totalReviews = reviews.length;
  const bodyText = document.body.innerText || '';
  const ratingMatch = bodyText.match(/(\d+(?:[.,]\d+)?[kK]?)\s*(?:đánh giá|Reviews?|ratings?)/i);
  if (ratingMatch) {
    const raw = ratingMatch[1].toLowerCase().replace(',', '.');
    if (raw.endsWith('k')) {
      totalReviews = Math.round(parseFloat(raw) * 1000);
    } else {
      totalReviews = Math.max(totalReviews, Math.round(Number(raw.replace(/\./g, '')) || 0));
    }
  }

  const note =
    reviews.length === 0
      ? 'Chưa thấy nội dung đánh giá trên màn hình. Hãy cuộn xuống phần Đánh giá (nên lọc 1–2 sao) rồi bấm "Quét lại trang".'
      : `Đã đọc ${reviews.length} đánh giá đang hiển thị trên trang.`;

  return {
    url,
    platform,
    title,
    price,
    totalReviews,
    reviews,
    note,
  };
}
