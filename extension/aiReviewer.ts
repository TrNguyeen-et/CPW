import type { RawReview } from '../src/types/cpw';

export interface AIReviewSummary {
  qualitySummary: string;
  detectedIssues: string[];
  shippingSeparatedNote: string;
  suggestedWears: number;
  wearReason: string;
}

const VERCEL_AI_ENDPOINT = 'https://cpw-scanner.vercel.app/api/analyze';

/**
 * Gọi Gemini API qua endpoint chung trên Vercel (mặc định) hoặc qua API Key riêng.
 * Tuân thủ câu chữ trung tính (BR5) và tách lỗi giao hàng khỏi chất lượng (BR3).
 */
export async function analyzeReviewsWithGemini(params: {
  apiKey: string;
  productTitle: string;
  price: number;
  totalReviews: number;
  reviews: RawReview[];
}): Promise<AIReviewSummary> {
  const { apiKey, productTitle, price, totalReviews, reviews } = params;

  // Nếu không nhập Key riêng -> dùng chung Key đã gắn trên Vercel
  if (!apiKey.trim()) {
    const serverRes = await fetch(VERCEL_AI_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productTitle,
        price,
        totalReviews,
        reviews: reviews.slice(0, 30).map((r) => ({ text: r.text })),
      }),
    });
    const json = (await serverRes.json().catch(() => ({}))) as {
      durabilityAssessment?: string;
      detectedIssues?: string[];
      shippingSeparatedNote?: string;
      suggestedWears?: number;
      wearReason?: string;
      error?: string;
    };
    if (!serverRes.ok) {
      throw new Error(json.error || 'Không thể kết nối AI Server trên Vercel.');
    }
    return {
      qualitySummary: json.durabilityAssessment || 'Chưa có tóm tắt từ AI.',
      detectedIssues: Array.isArray(json.detectedIssues) ? json.detectedIssues : [],
      shippingSeparatedNote:
        json.shippingSeparatedNote || 'Không ghi nhận vấn đề giao hàng nổi bật.',
      suggestedWears: Math.max(1, Number(json.suggestedWears) || 30),
      wearReason: json.wearReason || 'Ước tính từ AI Server.',
    };
  }

  const sampleTexts = reviews
    .slice(0, 30)
    .map((r, i) => `${i + 1}. ${r.text}`)
    .join('\n');

  const prompt = `Bạn là trợ lý phân tích độ bền sản phẩm cho sinh viên TP.HCM (CPW Scanner).
Sản phẩm: "${productTitle}" | Giá: ${price.toLocaleString('vi-VN')}đ | Tổng đánh giá trên sàn: ${totalReviews}.
Dưới đây là ${Math.min(30, reviews.length)} đánh giá người mua đọc được trên trang:
${sampleTexts}

Yêu cầu BẮT BUỘC:
1. Chỉ nhận xét dựa trên dữ liệu trên, dùng câu chữ trung tính ("một số đánh giá nhắc tới..."), KHÔNG phán xét "sản phẩm kém".
2. Tách riêng phàn nàn về giao hàng/đóng gói/shipper khỏi chất lượng vải/độ bền.
3. Trả về JSON thuần (không markdown) theo đúng schema:
{
  "qualitySummary": "Tóm tắt ngắn gọn 2-3 câu về chất liệu/độ bền",
  "detectedIssues": ["tối đa 4 vấn đề chất lượng nổi bật nếu có"],
  "shippingSeparatedNote": "Ghi chú ngắn về giao hàng/CSKH nếu có",
  "suggestedWears": 25,
  "wearReason": "Lý do ước tính số lần mặc"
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
        temperature: 0.2,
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
    throw new Error('AI không trả về nội dung phân tích.');
  }

  const parsed = JSON.parse(rawText) as Partial<AIReviewSummary>;
  return {
    qualitySummary: parsed.qualitySummary || 'Chưa có tóm tắt từ AI.',
    detectedIssues: Array.isArray(parsed.detectedIssues) ? parsed.detectedIssues : [],
    shippingSeparatedNote:
      parsed.shippingSeparatedNote || 'Không ghi nhận vấn đề giao hàng nổi bật trong mẫu.',
    suggestedWears: Math.max(1, Number(parsed.suggestedWears) || 25),
    wearReason: parsed.wearReason || 'Ước tính theo mô tả chất liệu từ đánh giá.',
  };
}
