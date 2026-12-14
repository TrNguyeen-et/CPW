import type { Platform, RawReview } from '../types/cpw';

export interface CrossPlatformLink {
  platform: 'Shopee' | 'Lazada' | 'TikTok Shop' | 'Tiki';
  label: string;
  url: string;
  note: string;
}

export interface AIAlternative {
  name: string;
  platform: string;
  estimatedPrice: number;
  estimatedWears: number;
  evaluation: string;
  searchQuery: string;
  url: string;
}

export interface AIAgentResult {
  durabilityAssessment: string;
  detectedIssues: string[];
  shippingSeparatedNote: string;
  suggestedWears: number;
  wearReason: string;
  recommendation: string;
  alternativeSearchQuery: string;
  alternatives: AIAlternative[];
}

/**
 * Tạo link tìm kiếm trực tiếp trên các sàn TMĐT khác dựa theo tên sản phẩm đang quét.
 */
export function buildCrossPlatformSearchLinks(
  productTitle: string,
  currentPlatform: Platform
): CrossPlatformLink[] {
  const cleanedQuery = productTitle
    .replace(/[()[\]{}|/\\]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6)
    .join(' ')
    .trim();

  const q = encodeURIComponent(cleanedQuery || 'san pham ben vung');

  const all: CrossPlatformLink[] = [
    {
      platform: 'Shopee',
      label: `Tìm "${cleanedQuery}" trên Shopee (Bán chạy / Mall)`,
      url: `https://shopee.vn/search?keyword=${q}&sortBy=sales`,
      note: 'Kiểm tra thêm đánh giá 1–2 sao từ các shop khác hoặc Shopee Mall.',
    },
    {
      platform: 'Lazada',
      label: `So sánh "${cleanedQuery}" trên Lazada / LazMall`,
      url: `https://www.lazada.vn/catalog/?q=${q}`,
      note: 'Đối chiếu giá và chế độ bảo hành/chính hãng trên LazMall.',
    },
    {
      platform: 'TikTok Shop',
      label: `Tìm "${cleanedQuery}" trên TikTok Shop`,
      url: `https://www.tiktok.com/search?q=${q}`,
      note: 'Xem video review thực tế (ưu tiên video có quay cận chất liệu/ánh sáng thật).',
    },
    {
      platform: 'Tiki',
      label: `Tìm "${cleanedQuery}" chính hãng trên Tiki`,
      url: `https://tiki.vn/search?q=${q}`,
      note: 'Tham khảo hàng chính hãng Tiki Trading để so sánh độ bền & bảo hành.',
    },
  ];

  return all.sort((a, b) => {
    const aIsCurrent = a.platform.toLowerCase().includes(currentPlatform);
    const bIsCurrent = b.platform.toLowerCase().includes(currentPlatform);
    if (aIsCurrent === bIsCurrent) return 0;
    return aIsCurrent ? 1 : -1;
  });
}

/**
 * Gọi AI Agent qua endpoint chung /api/analyze trên Vercel (dùng GEMINI_API_KEY phía server).
 */
export async function runCpwAiAgent(params: {
  productTitle: string;
  price: number;
  totalReviews: number;
  reviews: RawReview[];
}): Promise<AIAgentResult> {
  const { productTitle, price, totalReviews, reviews } = params;

  const serverRes = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      productTitle,
      price,
      totalReviews,
      reviews: reviews.slice(0, 30).map((r) => ({ text: r.text })),
    }),
  });

  const json = (await serverRes.json().catch(() => ({}))) as Partial<AIAgentResult> & {
    error?: string;
  };

  if (!serverRes.ok) {
    throw new Error(
      json.error ||
        `Lỗi gọi AI Server (${serverRes.status}). Hãy đảm bảo đã Redeploy Vercel sau khi thêm GEMINI_API_KEY.`
    );
  }

  return {
    durabilityAssessment: json.durabilityAssessment || 'Chưa có nhận định từ AI.',
    detectedIssues: Array.isArray(json.detectedIssues) ? json.detectedIssues : [],
    shippingSeparatedNote:
      json.shippingSeparatedNote || 'Không ghi nhận vấn đề giao hàng nổi bật.',
    suggestedWears: Math.max(1, Number(json.suggestedWears) || 30),
    wearReason: json.wearReason || 'Ước tính dựa trên loại sản phẩm và mức giá.',
    recommendation: json.recommendation || 'Nên cân nhắc thêm và so sánh trên các sàn khác.',
    alternativeSearchQuery: json.alternativeSearchQuery || productTitle,
    alternatives: Array.isArray(json.alternatives) ? json.alternatives : [],
  };
}
