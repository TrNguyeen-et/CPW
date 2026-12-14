import type { RawReview } from '../src/types/cpw';
import type { AIAlternative } from '../src/engine/aiAgent';

export interface AIReviewSummary {
  qualitySummary: string;
  detectedIssues: string[];
  shippingSeparatedNote: string;
  suggestedWears: number;
  wearReason: string;
  alternatives: AIAlternative[];
}

const VERCEL_AI_ENDPOINT = 'https://cpw-scanner.vercel.app/api/analyze';

/**
 * Gọi Gemini AI thông qua endpoint chung trên Vercel (dùng GEMINI_API_KEY phía server).
 */
export async function analyzeReviewsWithGemini(params: {
  productTitle: string;
  price: number;
  totalReviews: number;
  reviews: RawReview[];
}): Promise<AIReviewSummary> {
  const { productTitle, price, totalReviews, reviews } = params;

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
    alternatives?: AIAlternative[];
    error?: string;
  };

  if (!serverRes.ok) {
    throw new Error(
      json.error ||
        `Không thể kết nối AI Server (${serverRes.status}). Hãy Redeploy Vercel sau khi thêm GEMINI_API_KEY.`
    );
  }

  return {
    qualitySummary: json.durabilityAssessment || 'Chưa có tóm tắt từ AI.',
    detectedIssues: Array.isArray(json.detectedIssues) ? json.detectedIssues : [],
    shippingSeparatedNote:
      json.shippingSeparatedNote || 'Không ghi nhận vấn đề giao hàng nổi bật.',
    suggestedWears: Math.max(1, Number(json.suggestedWears) || 30),
    wearReason: json.wearReason || 'Ước tính từ AI Server.',
    alternatives: Array.isArray(json.alternatives) ? json.alternatives : [],
  };
}
