interface AnalyzeRequestBody {
  productTitle?: string;
  price?: number;
  totalReviews?: number;
  reviews?: Array<{ text?: string }>;
}

interface VercelRequest {
  method?: string;
  body?: AnalyzeRequestBody | string;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (data: unknown) => void;
  setHeader: (name: string, value: string) => void;
  end: () => void;
}

interface RawAlternative {
  name?: string;
  platform?: string;
  estimatedPrice?: number;
  estimatedWears?: number;
  evaluation?: string;
  searchQuery?: string;
}

function buildSafeSearchUrl(platform: string, query: string): string {
  const q = encodeURIComponent(query.trim() || 'san pham ben vung');
  const p = platform.toLowerCase();
  if (p.includes('lazada')) return `https://www.lazada.vn/catalog/?q=${q}`;
  if (p.includes('tiki')) return `https://tiki.vn/search?q=${q}`;
  if (p.includes('tiktok')) return `https://www.tiktok.com/search?q=${q}`;
  return `https://shopee.vn/search?keyword=${q}&sortBy=sales`;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({
      error:
        'Chưa thấy GEMINI_API_KEY trên Vercel. Hãy kiểm tra Settings → Environment Variables (chọn cả Production & Preview) rồi Redeploy.',
    });
    return;
  }

  let body: AnalyzeRequestBody = {};
  try {
    body = typeof req.body === 'string' ? (JSON.parse(req.body) as AnalyzeRequestBody) : req.body || {};
  } catch {
    res.status(400).json({ error: 'Dữ liệu gửi lên không hợp lệ.' });
    return;
  }

  const productTitle = (body.productTitle || 'Sản phẩm').trim();
  const price = Number(body.price) || 0;
  const totalReviews = Number(body.totalReviews) || 0;
  const reviews = Array.isArray(body.reviews) ? body.reviews : [];

  const reviewLines =
    reviews.length > 0
      ? reviews
          .slice(0, 30)
          .map((r, i) => `${i + 1}. ${r.text || ''}`)
          .join('\n')
      : '(Chưa có bình luận đính kèm — hãy đánh giá thận trọng dựa trên tên sản phẩm và mức giá.)';

  const prompt = `Bạn là AI Agent tư vấn mua sắm bền vững cho sinh viên TP.HCM (CPW Scanner).
Sản phẩm đang xem: "${productTitle}"
Giá niêm yết: ${price > 0 ? price.toLocaleString('vi-VN') + 'đ' : 'Chưa rõ'}
Tổng số đánh giá trên sàn: ${totalReviews}
Các đánh giá thu thập được:
${reviewLines}

Nhiệm vụ:
1. Đánh giá khách quan, trung tính (BR5: dùng câu chữ "dữ liệu/đánh giá cho thấy...", không phán "sản phẩm kém").
2. Tách riêng phàn nàn giao hàng/đóng gói/CSKH khỏi chất lượng sản phẩm (BR3).
3. Ước tính số lần mặc / số lần sử dụng hợp lý (suggestedWears) để tính Cost-Per-Wear.
4. Đề xuất 2-3 phương án thay thế CỤ THỂ (dòng sản phẩm/thương hiệu uy tín hơn, bền hơn hoặc giá trị tốt hơn) trên các sàn/trang web (Shopee Mall, Lazada/LazMall, Tiki Trading, TikTok Shop) kèm đánh giá vì sao lựa chọn đó có giá trị/CPW tốt hơn.

Trả về JSON thuần (không markdown) theo đúng schema:
{
  "durabilityAssessment": "Nhận định ngắn gọn 2-3 câu về độ bền và mức độ hợp lý của giá",
  "detectedIssues": ["tối đa 4 vấn đề chất lượng nếu có"],
  "shippingSeparatedNote": "Ghi chú tách riêng giao hàng/CSKH nếu có",
  "suggestedWears": 30,
  "wearReason": "Giải thích ngắn vì sao ước tính số lần dùng này",
  "recommendation": "Lời khuyên cân nhắc trước khi mua",
  "alternativeSearchQuery": "cụm từ khóa tìm kiếm thay thế bền hơn",
  "alternatives": [
    {
      "name": "Tên sản phẩm / dòng thay thế cụ thể",
      "platform": "Lazada / Tiki / Shopee Mall / TikTok Shop",
      "estimatedPrice": 180000,
      "estimatedWears": 80,
      "evaluation": "Đánh giá ngắn vì sao lựa chọn này bền hơn và đáng tiền hơn",
      "searchQuery": "từ khóa tìm đúng sản phẩm này"
    }
  ]
}`;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      apiKey.trim()
    )}`;

    const geminiRes = await fetch(endpoint, {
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

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      res.status(geminiRes.status).json({ error: `Gemini API lỗi: ${errText.slice(0, 200)}` });
      return;
    }

    const data = (await geminiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      res.status(502).json({ error: 'AI Agent không trả về dữ liệu.' });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      durabilityAssessment?: string;
      detectedIssues?: string[];
      shippingSeparatedNote?: string;
      suggestedWears?: number;
      wearReason?: string;
      recommendation?: string;
      alternativeSearchQuery?: string;
      alternatives?: RawAlternative[];
    };

    const alternatives = Array.isArray(parsed.alternatives)
      ? parsed.alternatives.slice(0, 3).map((alt) => {
          const platform = alt.platform || 'Shopee Mall';
          const searchQuery = alt.searchQuery || alt.name || productTitle;
          return {
            name: alt.name || 'Lựa chọn thay thế bền hơn',
            platform,
            estimatedPrice: Math.max(0, Number(alt.estimatedPrice) || 0),
            estimatedWears: Math.max(1, Number(alt.estimatedWears) || 30),
            evaluation: alt.evaluation || 'Chất lượng ổn định và đánh giá tốt hơn.',
            searchQuery,
            url: buildSafeSearchUrl(platform, searchQuery),
          };
        })
      : [];

    res.status(200).json({
      durabilityAssessment: parsed.durabilityAssessment || 'Chưa có nhận định từ AI.',
      detectedIssues: Array.isArray(parsed.detectedIssues) ? parsed.detectedIssues : [],
      shippingSeparatedNote:
        parsed.shippingSeparatedNote || 'Không ghi nhận vấn đề giao hàng nổi bật.',
      suggestedWears: Math.max(1, Number(parsed.suggestedWears) || 30),
      wearReason: parsed.wearReason || 'Ước tính dựa trên loại sản phẩm và mức giá.',
      recommendation: parsed.recommendation || 'Nên cân nhắc thêm và so sánh trên các sàn khác.',
      alternativeSearchQuery: parsed.alternativeSearchQuery || productTitle,
      alternatives,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Lỗi máy chủ khi gọi AI Agent.',
    });
  }
}
