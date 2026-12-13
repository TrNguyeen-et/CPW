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
        'Chưa cấu hình GEMINI_API_KEY trên Vercel. Hãy vào Vercel → Settings → Environment Variables để thêm GEMINI_API_KEY.',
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
      res.status(geminiRes.status).json({ error: `Gemini API lỗi: ${errText.slice(0, 160)}` });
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

    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    res.status(200).json({
      durabilityAssessment: parsed.durabilityAssessment || 'Chưa có nhận định từ AI.',
      detectedIssues: Array.isArray(parsed.detectedIssues) ? parsed.detectedIssues : [],
      shippingSeparatedNote:
        parsed.shippingSeparatedNote || 'Không ghi nhận vấn đề giao hàng nổi bật.',
      suggestedWears: Math.max(1, Number(parsed.suggestedWears) || 30),
      wearReason: parsed.wearReason || 'Ước tính dựa trên loại sản phẩm và mức giá.',
      recommendation: parsed.recommendation || 'Nên cân nhắc thêm và so sánh trên các sàn khác.',
      alternativeSearchQuery: parsed.alternativeSearchQuery || productTitle,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Lỗi máy chủ khi gọi AI Agent.',
    });
  }
}
