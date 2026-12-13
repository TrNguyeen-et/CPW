import type { Platform, RawReview } from '../types/cpw';

export interface CrossPlatformLink {
  platform: 'Shopee' | 'Lazada' | 'TikTok Shop' | 'Tiki';
  label: string;
  url: string;
  note: string;
}

export interface AIAgentResult {
  durabilityAssessment: string;
  detectedIssues: string[];
  shippingSeparatedNote: string;
  suggestedWears: number;
  wearReason: string;
  recommendation: string;
  alternativeSearchQuery: string;
}

/**
 * Tạo link tìm kiếm trực tiếp trên các sàn TMĐT khác dựa theo tên sản phẩm đang quét.
 */
export function buildCrossPlatformSearchLinks(
  productTitle: string,
  currentPlatform: Platform
): CrossPlatformLink[] {
  // Rút gọn còn 5-6 từ khóa chính để tìm kiếm chính xác hơn trên các sàn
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
      label: `Tìm "${cleanedQuery}" trên Shopee (lọc Bán chạy / Mall)`,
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

  // Ưu tiên hiển thị các sàn KHÁC với sàn hiện tại lên trước
  return all.sort((a, b) => {
    const aIsCurrent = a.platform.toLowerCase().includes(currentPlatform);
    const bIsCurrent = b.platform.toLowerCase().includes(currentPlatform);
    if (aIsCurrent === bIsCurrent) return 0;
    return aIsCurrent ? 1 : -1;
  });
}

/**
 * AI Agent (Gemini 2.5 Flash) xem xét thông tin sản phẩm + đánh giá,
 * ước tính độ bền / số lần dùng hợp lý, tính CPW và đề xuất từ khóa tìm thay thế.
 */
export async function runCpwAiAgent(params: {
  apiKey: string;
  productTitle: string;
  price: number;
  totalReviews: number;
  reviews: RawReview[];
}): Promise<AIAgentResult> {
  const { apiKey, productTitle, price, totalReviews, reviews } = params;

  // Nếu người dùng không nhập key riêng -> gọi endpoint chung /api/analyze trên Vercel
  if (!apiKey.trim()) {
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

    const serverJson = (await serverRes.json().catch(() => ({}))) as Partial<AIAgentResult> & {
      error?: string;
    };

    if (!serverRes.ok) {
      throw new Error(
        serverJson.error ||
          'Chưa kết nối được AI Server (/api/analyze). Hãy kiểm tra GEMINI_API_KEY trên Vercel hoặc nhập Key riêng.'
      );
    }

    return {
      durabilityAssessment: serverJson.durabilityAssessment || 'Chưa có nhận định từ AI.',
      detectedIssues: Array.isArray(serverJson.detectedIssues) ? serverJson.detectedIssues : [],
      shippingSeparatedNote:
        serverJson.shippingSeparatedNote || 'Không ghi nhận vấn đề giao hàng nổi bật.',
      suggestedWears: Math.max(1, Number(serverJson.suggestedWears) || 30),
      wearReason: serverJson.wearReason || 'Ước tính dựa trên loại sản phẩm và mức giá.',
      recommendation: serverJson.recommendation || 'Nên cân nhắc thêm và so sánh trên các sàn khác.',
      alternativeSearchQuery: serverJson.alternativeSearchQuery || productTitle,
    };
  }

  const reviewLines =
    reviews.length > 0
      ? reviews
          .slice(0, 30)
          .map((r, i) => `${i + 1}. ${r.text}`)
          .join('\n')
      : '(Chưa có đánh giá dán kèm — hãy ước tính thận trọng dựa trên tên sản phẩm và mức giá.)';

  const prompt = `Bạn là AI Agent tư vấn mua sắm bền vững cho sinh viên TP.HCM (CPW Scanner).
Sản phẩm: "${productTitle}"
Giá niêm yết: ${price.toLocaleString('vi-VN')}đ
Tổng số đánh giá trên sàn: ${totalReviews}
Các đánh giá thu thập được:
${reviewLines}

Nhiệm vụ:
1. Đánh giá khách quan, trung tính (BR5: dùng câu chữ "dữ liệu/đánh giá cho thấy...", không phán "sản phẩm kém").
2. Tách riêng phàn nàn giao hàng/đóng gói/CSKH khỏi chất lượng sản phẩm (BR3).
3. Ước tính số lần mặc / số lần sử dụng hợp lý (suggestedWears) để người dùng tham khảo tính Cost-Per-Wear.
4. Gợi ý 1 cụm từ khóa ngắn (3-5 từ) để tìm phương án thay thế bền hơn/chính hãng trên các sàn TMĐT khác.

Trả về JSON thuần (không markdown) theo schema:
{
  "durabilityAssessment": "Nhận định ngắn gọn 2-3 câu về độ bền và mức độ hợp lý của giá",
  "detectedIssues": ["tối đa 4 vấn đề chất lượng nếu có"],
  "shippingSeparatedNote": "Ghi chú tách riêng giao hàng/CSKH nếu có",
  "suggestedWears": 30,
  "wearReason": "Giải thích ngắn vì sao ước tính số lần dùng này",
  "recommendation": "Lời khuyên cân nhắc trước khi mua (Mua / Chờ 24h / Tìm mẫu bền hơn)",
  "alternativeSearchQuery": "cụm từ khóa tìm kiếm thay thế bền hơn"
}`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey.trim()
  )}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.25,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Lỗi Gemini API (${response.status}): ${errText.slice(0, 160)}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('AI Agent không trả về dữ liệu.');
  }

  const parsed = JSON.parse(rawText) as Partial<AIAgentResult>;
  return {
    durabilityAssessment: parsed.durabilityAssessment || 'Chưa có nhận định từ AI.',
    detectedIssues: Array.isArray(parsed.detectedIssues) ? parsed.detectedIssues : [],
    shippingSeparatedNote:
      parsed.shippingSeparatedNote || 'Không ghi nhận vấn đề giao hàng nổi bật.',
    suggestedWears: Math.max(1, Number(parsed.suggestedWears) || 30),
    wearReason: parsed.wearReason || 'Ước tính dựa trên loại sản phẩm và mức giá.',
    recommendation: parsed.recommendation || 'Nên cân nhắc thêm và so sánh trên các sàn khác.',
    alternativeSearchQuery: parsed.alternativeSearchQuery || productTitle,
  };
}
