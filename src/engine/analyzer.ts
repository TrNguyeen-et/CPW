import type {
  AnalysisResult,
  CPWInput,
  ConfidenceLevel,
  KeywordRule,
  KeywordStat,
  Platform,
  RawReview,
  ReviewGroup,
  ScannedProduct,
} from '../types/cpw';

export const SAMPLE_THRESHOLD = 20; // FR-07: đề xuất ngưỡng cỡ mẫu tối thiểu 20

export const DEFAULT_KEYWORD_RULES: KeywordRule[] = [
  // Quality keywords (tính vào điểm chất lượng)
  {
    id: 'thin_fabric',
    label: 'Vải mỏng / xuyên thấu',
    group: 'quality',
    patterns: ['mong', 'xuyen thau', 'nhin xuyen', 'vai mong', 'nhu giay'],
  },
  {
    id: 'pilling',
    label: 'Xù lông / sờn vải',
    group: 'quality',
    patterns: ['xu long', 'xu vai', 'son vai', 'do long', 'xu'],
  },
  {
    id: 'stretching',
    label: 'Giãn / mất phom sau giặt',
    group: 'quality',
    patterns: ['gian', 'chao', 'mat phom', 'mat form', 'nhao', 'bai'],
  },
  {
    id: 'fading',
    label: 'Phai màu / ra màu',
    group: 'quality',
    patterns: ['phai mau', 'ra mau', 'lem mau', 'bac mau', 'doi mau'],
  },
  {
    id: 'wrong_form',
    label: 'Sai phom / lệch size',
    group: 'quality',
    patterns: ['sai phom', 'sai form', 'lech size', 'khong dung size', 'form nho', 'phom nho'],
  },
  {
    id: 'stitching_tear',
    label: 'Đứt chỉ / rách / bung keo',
    group: 'quality',
    patterns: ['dut chi', 'rach', 'bung keo', 'ho keo', 'chi thua', 'tuot chi'],
  },
  // Shipping keywords (BR3: tách riêng, KHÔNG tính vào chất lượng)
  {
    id: 'slow_shipping',
    label: 'Giao hàng chậm',
    group: 'shipping',
    patterns: ['giao cham', 'ship lau', 'giao lau', 'doi lau', 'tre hen'],
  },
  {
    id: 'packaging',
    label: 'Đóng gói / hộp móp',
    group: 'shipping',
    patterns: ['dong goi', 'hop mop', 'goi hang', 'boc hang', 'shipper'],
  },
  // Service keywords (BR3: tách riêng, KHÔNG tính vào chất lượng)
  {
    id: 'shop_service',
    label: 'CSKH / đổi trả / giao nhầm',
    group: 'service',
    patterns: ['rep cham', 'thai do', 'doi tra', 'giao nham', 'thieu hang', 'khong tra loi'],
  },
];

const TEENCODE_MAP: Record<string, string> = {
  ko: 'khong',
  k: 'khong',
  kh: 'khong',
  hok: 'khong',
  dc: 'duoc',
  dk: 'duoc',
  sp: 'san pham',
  sz: 'size',
  ms: 'moi',
  lun: 'luon',
  wa: 'qua',
  nhiu: 'nhieu',
  bik: 'biet',
  ntn: 'nhu the nao',
  j: 'gi',
  v: 'vay',
  form: 'phom',
  ship: 'giao hang',
  rep: 'tra loi',
};

/**
 * FR-04: Chuẩn hóa tiếng Việt có/không dấu, teencode, viết tắt.
 */
export function normalizeVietnameseAndTeencode(input: string): string {
  const lower = input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^\w\s]/g, ' ');

  const tokens = lower.split(/\s+/).filter(Boolean);
  const expanded = tokens.map((token) => TEENCODE_MAP[token] ?? token);
  return expanded.join(' ');
}

/**
 * FR-01: Nhận diện sàn TMĐT và kiểm tra link hợp lệ.
 */
export function detectPlatformFromUrl(rawUrl: string): {
  valid: boolean;
  platform: Platform;
  message: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      valid: false,
      platform: 'manual',
      message: 'Vui lòng dán link sản phẩm hoặc chuyển sang chế độ dán đánh giá thủ công.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
  } catch {
    return {
      valid: false,
      platform: 'manual',
      message: 'Định dạng link chưa hợp lệ. Hãy kiểm tra lại URL hoặc dán đánh giá thủ công.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (host.includes('shopee.vn') || host.includes('shp.ee')) {
    return { valid: true, platform: 'shopee', message: 'Đã nhận diện sàn Shopee' };
  }
  if (host.includes('tiktok.com') || host.includes('vt.tiktok.com')) {
    return { valid: true, platform: 'tiktok', message: 'Đã nhận diện sàn TikTok Shop' };
  }
  if (host.includes('lazada.vn') || host.includes('s.lazada.vn')) {
    return { valid: true, platform: 'lazada', message: 'Đã nhận diện sàn Lazada' };
  }

  return {
    valid: false,
    platform: 'manual',
    message:
      'Hiện hỗ trợ nhận diện link Shopee, TikTok Shop, Lazada. Bạn vẫn có thể dùng chế độ dự phòng (dán đánh giá).',
  };
}

/**
 * FR-05 & BR3: Phân loại từng đánh giá theo nhóm (chất lượng / giao hàng / dịch vụ / khác).
 */
export function classifyReview(
  review: RawReview,
  rules: KeywordRule[] = DEFAULT_KEYWORD_RULES
): { matchedRules: KeywordRule[]; primaryGroup: ReviewGroup } {
  const normalized = normalizeVietnameseAndTeencode(review.text);
  const matchedRules = rules.filter((rule) =>
    rule.patterns.some((pattern) => normalized.includes(pattern))
  );

  if (matchedRules.some((r) => r.group === 'quality')) {
    return { matchedRules, primaryGroup: 'quality' };
  }
  if (matchedRules.some((r) => r.group === 'shipping')) {
    return { matchedRules, primaryGroup: 'shipping' };
  }
  if (matchedRules.some((r) => r.group === 'service')) {
    return { matchedRules, primaryGroup: 'service' };
  }
  return { matchedRules, primaryGroup: 'other' };
}

/**
 * FR-06, FR-07, BR1, BR2, BR3, BR5:
 * Phân tích đánh giá, đếm n/N trên TỔNG đánh giá N, ẩn kết luận nếu N < 20, dùng câu chữ trung tính.
 */
export function analyzeProductReviews(
  product: ScannedProduct,
  rules: KeywordRule[] = DEFAULT_KEYWORD_RULES
): AnalysisResult {
  const N = Math.max(0, product.totalReviews);
  const confidence: ConfidenceLevel =
    N < SAMPLE_THRESHOLD ? 'insufficient' : N < 100 ? 'medium' : 'high';
  const conclusionHidden = N < SAMPLE_THRESHOLD;

  const counts = new Map<string, { count: number; examples: string[] }>();
  for (const rule of rules) {
    counts.set(rule.id, { count: 0, examples: [] });
  }

  let qualityMentionReviews = 0;

  for (const review of product.reviews) {
    const { matchedRules } = classifyReview(review, rules);
    const hasQuality = matchedRules.some((r) => r.group === 'quality');
    if (hasQuality) {
      qualityMentionReviews += 1;
    }

    for (const rule of matchedRules) {
      const entry = counts.get(rule.id);
      if (entry) {
        entry.count += 1;
        if (entry.examples.length < 2) {
          entry.examples.push(review.text);
        }
      }
    }
  }

  const buildStats = (group: ReviewGroup): KeywordStat[] =>
    rules
      .filter((r) => r.group === group)
      .map((rule) => {
        const entry = counts.get(rule.id) ?? { count: 0, examples: [] };
        // BR2: Tỷ lệ tính trên tổng đánh giá N, không chỉ trong nhóm 1-2 sao
        const percentage = N > 0 ? Number(((entry.count / N) * 100).toFixed(1)) : 0;
        return {
          id: rule.id,
          label: rule.label,
          group,
          count: entry.count,
          totalReviews: N,
          percentage,
          examples: entry.examples,
        };
      })
      .filter((stat) => stat.count > 0)
      .sort((a, b) => b.count - a.count);

  const qualityStats = buildStats('quality');
  const shippingStats = buildStats('shipping');
  const serviceStats = buildStats('service');

  const qualityIssueRate =
    N > 0 ? Number(((qualityMentionReviews / N) * 100).toFixed(1)) : 0;

  // BR5: Câu chữ trung tính, không phán "sản phẩm kém"
  let neutralSummary: string;
  if (conclusionHidden) {
    neutralSummary = `Cỡ mẫu hiện tại (${N} đánh giá) chưa đạt ngưỡng tối thiểu ${SAMPLE_THRESHOLD} đánh giá để rút ra xu hướng chất lượng. Hệ thống chỉ hiển thị số liệu thô để bạn tự tham khảo.`;
  } else if (qualityStats.length === 0) {
    neutralSummary = `Trong ${N.toLocaleString('vi-VN')} đánh giá, chưa ghi nhận từ khóa phàn nàn nổi bật về chất lượng trong mẫu 1–2 sao đã phân tích.`;
  } else {
    const top = qualityStats[0];
    neutralSummary = `Trong ${N.toLocaleString('vi-VN')} đánh giá của sản phẩm, có ${top.count}/${N.toLocaleString('vi-VN')} đánh giá (${top.percentage}%) nhắc tới "${top.label.toLowerCase()}". Các phản hồi về giao hàng và đóng gói được tách riêng, không tính vào nhóm chất lượng.`;
  }

  return {
    totalReviews: N,
    lowStarCount: product.lowStarCount,
    analyzedLowStarCount: product.reviews.length,
    confidence,
    conclusionHidden,
    sampleThreshold: SAMPLE_THRESHOLD,
    qualityStats,
    shippingStats,
    serviceStats,
    neutralSummary,
    qualityIssueRate,
  };
}

/**
 * FR-08: Cost-Per-Wear = (giá + phí giặt/sửa - giá bán lại) / số lần mặc
 */
export function calculateCPW(input: CPWInput): number {
  const wears = Math.max(1, Math.round(input.expectedWears));
  const netCost = Math.max(0, input.price + input.laundryAndRepairFee - input.resaleValue);
  return Math.round(netCost / wears);
}

export function formatVND(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}
