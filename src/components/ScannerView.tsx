import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Calculator,
  CheckCircle2,
  Clock,
  ExternalLink,
  Info,
  KeyRound,
  Link2,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  analyzeProductReviews,
  calculateCPW,
  detectPlatformFromUrl,
  formatVND,
} from '../engine/analyzer';
import {
  buildCrossPlatformSearchLinks,
  runCpwAiAgent,
  type AIAgentResult,
} from '../engine/aiAgent';
import {
  ALTERNATIVE_PRODUCTS,
  CATEGORY_DEFAULTS,
} from '../data/mockProducts';
import type {
  AlternativeSource,
  CPWInput,
  DecisionType,
  ProductCategory,
  SavedReport,
  ScannedProduct,
} from '../types/cpw';

interface ScannerViewProps {
  onSaveDecision: (report: SavedReport) => void;
  onAddToCompare: (report: SavedReport) => void;
}

const SOURCE_LABELS: Record<AlternativeSource, { text: string; cls: string }> = {
  curated: { text: 'Tự chọn độc lập', cls: 'badge-green' },
  affiliate: { text: 'Affiliate (có hoa hồng)', cls: 'badge-amber' },
  sponsored: { text: 'Đối tác tài trợ', cls: 'badge-amber' },
};

export const ScannerView: React.FC<ScannerViewProps> = ({
  onSaveDecision,
  onAddToCompare,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [activeProduct, setActiveProduct] = useState<ScannedProduct | null>(null);
  const [fallbackOpen, setFallbackOpen] = useState(false);

  // Chế độ dự phòng FR-02: tự dán đánh giá
  const [manualTitle, setManualTitle] = useState('');
  const [manualPrice, setManualPrice] = useState('');
  const [manualTotalReviews, setManualTotalReviews] = useState('');
  const [manualCategory, setManualCategory] = useState<ProductCategory>('khac');
  const [manualReviewsText, setManualReviewsText] = useState('');

  const [cpwInput, setCpwInput] = useState<CPWInput>({
    price: 0,
    laundryAndRepairFee: CATEGORY_DEFAULTS.khac.defaultLaundryFee,
    resaleValue: CATEGORY_DEFAULTS.khac.defaultResaleValue,
    expectedWears: CATEGORY_DEFAULTS.khac.defaultWears,
  });

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [shareToast, setShareToast] = useState<string | null>(null);

  // Tự động nhận dữ liệu thật đẩy sang từ Chrome Extension (#import=...)
  useEffect(() => {
    try {
      const hash = window.location.hash;
      if (!hash.startsWith('#import=')) return;
      const b64 = hash.slice('#import='.length);
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const jsonStr = new TextDecoder().decode(bytes);
      const imported = JSON.parse(jsonStr) as Partial<ScannedProduct>;
      if (!imported.title) return;

      const cat: ProductCategory = imported.category || 'khac';
      const price = imported.price && imported.price > 0 ? imported.price : 0;
      const fullProduct: ScannedProduct = {
        id: `ext-import-${Date.now()}`,
        url: imported.url || '',
        platform: imported.platform || 'manual',
        title: imported.title,
        shopName: imported.shopName || 'Đọc trực tiếp từ Extension',
        price,
        category: cat,
        totalReviews: imported.totalReviews ?? (imported.reviews?.length || 0),
        lowStarCount: imported.reviews?.length || 0,
        reviews: imported.reviews || [],
        cachedAt: new Date().toISOString(),
      };

      setActiveProduct(fullProduct);
      setUrlInput(fullProduct.url);
      const defaults = CATEGORY_DEFAULTS[cat];
      setCpwInput({
        price,
        laundryAndRepairFee: defaults.defaultLaundryFee,
        resaleValue: defaults.defaultResaleValue,
        expectedWears: defaults.defaultWears,
      });
      setStatusMessage(
        `Đã nhận dữ liệu thật từ Extension (${fullProduct.reviews.length} đánh giá đọc từ trang ${fullProduct.platform.toUpperCase()}). Bạn có thể bấm "Chạy AI Agent" ngay bên dưới!`
      );
      window.history.replaceState(null, '', window.location.pathname);
    } catch {
      // ignore invalid import hash
    }
  }, []);

  // AI Agent state (Web App)
  const [aiApiKey, setAiApiKey] = useState<string>(() => {
    try {
      return localStorage.getItem('cpw_gemini_key') || '';
    } catch {
      return '';
    }
  });
  const [showAiKeyInput, setShowAiKeyInput] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AIAgentResult | null>(null);

  const urlCheck = useMemo(() => detectPlatformFromUrl(urlInput), [urlInput]);
  const analysis = useMemo(
    () => (activeProduct ? analyzeProductReviews(activeProduct) : null),
    [activeProduct]
  );
  const cpwValue = useMemo(() => calculateCPW(cpwInput), [cpwInput]);

  const crossPlatformLinks = useMemo(() => {
    if (!activeProduct) return [];
    const query = aiResult?.alternativeSearchQuery || activeProduct.title;
    return buildCrossPlatformSearchLinks(query, activeProduct.platform);
  }, [aiResult?.alternativeSearchQuery, activeProduct]);

  const alternatives = useMemo(() => {
    if (!activeProduct || activeProduct.category === 'khac') return [];
    const byCategory = ALTERNATIVE_PRODUCTS.filter(
      (item) => item.category === activeProduct.category
    );
    return byCategory.slice(0, 3);
  }, [activeProduct]);

  const selectProduct = (product: ScannedProduct) => {
    setActiveProduct(product);
    setUrlInput(product.url);
    const defaults = CATEGORY_DEFAULTS[product.category];
    setCpwInput({
      price: product.price,
      laundryAndRepairFee: defaults.defaultLaundryFee,
      resaleValue: defaults.defaultResaleValue,
      expectedWears: defaults.defaultWears,
    });
    setStatusMessage(null);
    setAiResult(null);
    setAiError(null);
  };

  const handleSaveAiKey = (val: string) => {
    setAiApiKey(val);
    try {
      localStorage.setItem('cpw_gemini_key', val);
    } catch {
      // ignore
    }
  };

  const handleRunAiAgent = async () => {
    if (!activeProduct) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await runCpwAiAgent({
        apiKey: aiApiKey,
        productTitle: activeProduct.title,
        price: cpwInput.price,
        totalReviews: activeProduct.totalReviews,
        reviews: activeProduct.reviews,
      });
      setAiResult(result);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Không thể gọi AI Agent.');
    } finally {
      setAiLoading(false);
    }
  };

  const extractTitleFromUrl = (rawUrl: string): string => {
    try {
      const parsed = new URL(rawUrl.trim().startsWith('http') ? rawUrl.trim() : `https://${rawUrl.trim()}`);
      const slug = decodeURIComponent(parsed.pathname)
        .replace(/^\/+/, '')
        .replace(/-i\.\d+\.\d+.*$/, '')
        .replace(/\.html.*$/, '')
        .replace(/[-_]+/g, ' ')
        .trim();
      if (slug && slug.length >= 4 && !slug.startsWith('product')) {
        return slug.slice(0, 100);
      }
    } catch {
      // ignore
    }
    return '';
  };

  const handleScanUrl = () => {
    const detected = detectPlatformFromUrl(urlInput);
    if (!detected.valid) {
      setStatusMessage(detected.message);
      setFallbackOpen(true);
      return;
    }

    const inferredTitle = extractTitleFromUrl(urlInput);
    if (inferredTitle) {
      setManualTitle(inferredTitle);
    }
    setManualPrice('');
    setManualTotalReviews('');
    setManualReviewsText('');
    setFallbackOpen(true);
    setStatusMessage(
      `${detected.message}. Vì trình duyệt chặn web tự đọc ngầm dữ liệu từ link sàn, hãy mở trang sản phẩm này bằng Extension CPW Scanner (nút Cài đặt ở trên) hoặc dán giá & đánh giá thật vào khung bên dưới.`
    );
  };

  const handleRunManualFallback = () => {
    if (!manualPrice.trim() || Number(manualPrice) <= 0) {
      setStatusMessage('Vui lòng nhập Giá sản phẩm thực tế (VD: 75000) để tính đúng Cost-Per-Wear.');
      return;
    }
    const lines = manualReviewsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const total = Math.max(lines.length, Number(manualTotalReviews) || lines.length);
    const price = Number(manualPrice);

    const customProduct: ScannedProduct = {
      id: `manual-${Date.now()}`,
      url: urlInput.trim() || 'manual://dan-danh-gia',
      platform: 'manual',
      title: manualTitle.trim() || 'Sản phẩm kiểm tra thủ công',
      shopName: 'Dữ liệu người dùng tự dán (FR-02)',
      price,
      category: manualCategory,
      totalReviews: total,
      lowStarCount: lines.length,
      cachedAt: new Date().toISOString(),
      isFromFallback: true,
      reviews: lines.map((text, idx) => ({
        id: `m-${idx}`,
        stars: 2,
        text,
        date: new Date().toISOString().slice(0, 10),
      })),
    };

    selectProduct(customProduct);
    setFallbackOpen(false);
    setStatusMessage('Đã phân tích từ dữ liệu đánh giá bạn tự dán (chế độ dự phòng FR-02).');
  };

  const buildReport = (decision?: DecisionType): SavedReport | null => {
    if (!activeProduct || !analysis) return null;
    const now = new Date();
    const remind =
      decision === 'cart_24h'
        ? new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString()
        : undefined;
    return {
      id: `${activeProduct.id}-${Date.now()}`,
      product: activeProduct,
      analysis,
      cpwInput,
      cpwValue,
      decision,
      savedAt: now.toISOString(),
      remindAt: remind,
    };
  };

  const handleDecision = (decision: DecisionType) => {
    const report = buildReport(decision);
    if (!report) return;
    onSaveDecision(report);
    if (decision === 'cart_24h') {
      setStatusMessage('Đã đưa vào Giỏ 24 giờ! Hệ thống sẽ nhắc bạn cân nhắc lại sau 24 giờ.');
    } else if (decision === 'buy') {
      setStatusMessage('Đã ghi nhận quyết định mua (có gắn nhãn minh bạch) và lưu vào Lịch sử.');
    } else {
      setStatusMessage('Đã lưu quyết định Bỏ qua vào Lịch sử. Tiết kiệm được một khoản chi tiêu!');
    }
  };

  const handleShare = async () => {
    if (!activeProduct || !analysis) return;
    const text = `[CPW Scanner] ${activeProduct.title}\n• Giá: ${formatVND(
      activeProduct.price
    )} | CPW: ${formatVND(cpwValue)}/lần mặc (${cpwInput.expectedWears} lần)\n• ${
      analysis.neutralSummary
    }`;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      }
      setShareToast('Đã sao chép tóm tắt báo cáo để chia sẻ!');
      setTimeout(() => setShareToast(null), 3000);
    } catch {
      setShareToast('Đã tạo bản tóm tắt báo cáo.');
    }
  };

  return (
    <>
      {/* Bước 1-2: Dán link sản phẩm */}
      <section className="card">
        <h2 className="card-title">
          <Link2 size={20} /> Bước 1–2: Dán link sản phẩm
        </h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Thấy đồ trên video/livestream? Dán link Shopee, TikTok Shop hoặc Lazada để kiểm tra độ
          bền trước khi bấm mua.
        </p>

        <div className="input-group">
          <input
            type="url"
            className="text-input"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://shopee.vn/... hoặc https://vt.tiktok.com/..."
            aria-label="Link sản phẩm"
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span className="muted" style={{ fontSize: '0.84rem' }}>
              {urlCheck.valid ? `✓ ${urlCheck.message}` : 'Hỗ trợ Shopee, TikTok Shop, Lazada'}
            </span>
            <button type="button" className="btn btn-primary" onClick={handleScanUrl}>
              Quét ngay
            </button>
          </div>
        </div>

        <div style={{ marginTop: 12 }}>
          <button
            type="button"
            className="sample-pill"
            onClick={() => setFallbackOpen((v) => !v)}
          >
            {fallbackOpen ? 'Đóng chế độ nhập thủ công' : '+ Nhập thông tin & dán đánh giá (FR-02)'}
          </button>
        </div>

        {fallbackOpen && (
          <div
            style={{
              marginTop: 12,
              padding: 12,
              borderRadius: 10,
              background: 'var(--surface-soft)',
              border: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <strong>Chế độ dự phòng (FR-02): Tự nhập thông tin & dán đánh giá</strong>
            <div>
              <label className="muted" style={{ fontSize: '0.82rem' }}>
                Tên sản phẩm
              </label>
              <input
                className="text-input"
                placeholder="VD: Máy là tóc Keemeiii KM332 / Áo thun..."
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
              />
            </div>
            <div className="grid-2">
              <div>
                <label className="muted" style={{ fontSize: '0.82rem' }}>
                  Giá sản phẩm (VNĐ)
                </label>
                <input
                  type="number"
                  className="text-input"
                  placeholder="75000"
                  value={manualPrice}
                  onChange={(e) => setManualPrice(e.target.value)}
                />
              </div>
              <div>
                <label className="muted" style={{ fontSize: '0.82rem' }}>
                  Tổng số đánh giá (N)
                </label>
                <input
                  type="number"
                  className="text-input"
                  placeholder="VD: 2 hoặc 120"
                  value={manualTotalReviews}
                  onChange={(e) => setManualTotalReviews(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="muted" style={{ fontSize: '0.82rem' }}>
                Nhóm sản phẩm (để gợi ý số lần dùng & thay thế phù hợp)
              </label>
              <select
                className="select-input"
                value={manualCategory}
                onChange={(e) => setManualCategory(e.target.value as ProductCategory)}
              >
                {Object.values(CATEGORY_DEFAULTS).map((cat) => (
                  <option key={cat.category} value={cat.category}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="muted" style={{ fontSize: '0.82rem' }}>
                Đánh giá 1–2 sao copy từ sàn (mỗi dòng 1 đánh giá)
              </label>
              <textarea
                rows={3}
                className="textarea-input"
                value={manualReviewsText}
                onChange={(e) => setManualReviewsText(e.target.value)}
                placeholder="Dán các bình luận từ Shopee/TikTok/Lazada vào đây (hỗ trợ không dấu, teencode)..."
              />
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleRunManualFallback}>
              Phân tích dữ liệu tự dán
            </button>
          </div>
        )}

        {statusMessage && (
          <div className="notice-box notice-info" style={{ marginTop: 12 }}>
            <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{statusMessage}</span>
          </div>
        )}
      </section>

      {!activeProduct || !analysis ? (
        <section className="card">
          <div className="notice-box notice-info">
            <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Chưa có dữ liệu sản phẩm nào được nạp.</strong>
              <div className="muted" style={{ marginTop: 4 }}>
                Để phân tích đúng sản phẩm thật:
                <br />• Trên máy tính: mở trang Shopee / Lazada / TikTok Shop và bấm nút{' '}
                <strong>CPW Scanner</strong> (Extension) để tự đọc và đẩy dữ liệu sang đây.
                <br />• Hoặc dán link / bấm <strong>+ Nhập thông tin &amp; dán đánh giá</strong> ở
                trên.
              </div>
            </div>
          </div>
        </section>
      ) : (
        <>
      {/* Bước 3-4: Báo cáo phân tích đánh giá */}
      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
          <div>
            <span className="badge badge-green">{activeProduct.platform.toUpperCase()}</span>{' '}
            <span className="badge badge-gray">Cache 24h</span>
            <h3 style={{ margin: '8px 0 4px', fontSize: '1.05rem' }}>{activeProduct.title}</h3>
            <div className="muted">
              Shop: {activeProduct.shopName} • Giá: <strong>{formatVND(activeProduct.price)}</strong>
            </div>
            {activeProduct.imageConditionNote && (
              <div className="muted" style={{ fontSize: '0.82rem', marginTop: 4 }}>
                Điều kiện tham khảo: {activeProduct.imageConditionNote}
              </div>
            )}
          </div>
        </div>

        <div style={{ marginTop: 12 }}>
          {analysis.conclusionHidden ? (
            <div className="notice-box notice-warn">
              <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Chưa đủ cỡ mẫu (Mức tin cậy: Thấp)</strong>
                <div style={{ marginTop: 4 }}>{analysis.neutralSummary}</div>
              </div>
            </div>
          ) : (
            <div className="notice-box notice-info">
              <ShieldCheck size={20} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>
                  Mức tin cậy:{' '}
                  {analysis.confidence === 'high' ? 'Cao' : 'Trung bình'} (N ={' '}
                  {analysis.totalReviews.toLocaleString('vi-VN')} đánh giá)
                </strong>
                <div style={{ marginTop: 4 }}>{analysis.neutralSummary}</div>
              </div>
            </div>
          )}
        </div>

        {/* Nhóm chất lượng (BR2: tính trên tổng N) */}
        <div style={{ marginTop: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>Từ khóa chất lượng (tính trên tổng N = {analysis.totalReviews})</strong>
            <span className="muted" style={{ fontSize: '0.82rem' }}>
              BR1 & BR2
            </span>
          </div>

          {analysis.qualityStats.length === 0 ? (
            <p className="muted">Chưa ghi nhận từ khóa phàn nàn chất lượng trong mẫu.</p>
          ) : (
            analysis.qualityStats.map((stat) => (
              <div className="stat-row" key={stat.id}>
                <div className="stat-header">
                  <span>{stat.label}</span>
                  <strong>
                    {stat.count}/{stat.totalReviews.toLocaleString('vi-VN')} ({stat.percentage}%)
                  </strong>
                </div>
                <div className="progress-track">
                  <div
                    className={`progress-fill ${stat.percentage >= 1 ? 'warn' : ''}`}
                    style={{ width: `${Math.min(100, Math.max(4, stat.percentage * 10))}%` }}
                  />
                </div>
                {stat.examples[0] && (
                  <div className="muted" style={{ fontSize: '0.84rem' }}>
                    Ví dụ: “{stat.examples[0]}”
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Nhóm giao hàng & dịch vụ tách riêng (BR3) */}
        {(analysis.shippingStats.length > 0 || analysis.serviceStats.length > 0) && (
          <div
            style={{
              marginTop: 12,
              padding: 10,
              borderRadius: 10,
              background: '#f8faf9',
              border: '1px dashed var(--border)',
            }}
          >
            <div style={{ fontSize: '0.88rem', fontWeight: 600, marginBottom: 4 }}>
              Phản hồi giao hàng & CSKH (tách riêng theo BR3, không trừ điểm chất lượng):
            </div>
            <div className="pill-row">
              {[...analysis.shippingStats, ...analysis.serviceStats].map((s) => (
                <span key={s.id} className="badge badge-gray">
                  {s.label}: {s.count}/{s.totalReviews} ({s.percentage}%)
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Bước 5: Tính Cost-Per-Wear */}
      <section className="card">
        <h2 className="card-title">
          <Calculator size={20} /> Bước 5: Tính Cost-Per-Wear (CPW)
        </h2>

        <div className="cpw-hero">
          <div>
            <div className="muted" style={{ fontSize: '0.85rem' }}>
              Chi phí mỗi lần mặc ước tính
            </div>
            <div className="cpw-price">{formatVND(cpwValue)} / lần</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="muted" style={{ fontSize: '0.82rem' }}>
              Giá niêm yết
            </div>
            <strong>{formatVND(cpwInput.price)}</strong>
          </div>
        </div>

        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <label style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
              <span>Số lần mặc dự kiến (bạn tự nhập - BR6)</span>
              <span>{cpwInput.expectedWears} lần</span>
            </label>
            <input
              type="range"
              min={1}
              max={120}
              value={cpwInput.expectedWears}
              onChange={(e) =>
                setCpwInput((prev) => ({ ...prev, expectedWears: Number(e.target.value) }))
              }
              style={{ width: '100%', accentColor: 'var(--primary)' }}
            />
            <div className="muted" style={{ fontSize: '0.82rem' }}>
              Gợi ý mặc định ({CATEGORY_DEFAULTS[activeProduct.category].label}):{' '}
              {CATEGORY_DEFAULTS[activeProduct.category].wearHint}
            </div>
          </div>

          <div className="grid-2">
            <div>
              <label className="muted" style={{ fontSize: '0.84rem' }}>
                Phí giặt / sửa (VND)
              </label>
              <input
                type="number"
                className="text-input"
                value={cpwInput.laundryAndRepairFee}
                onChange={(e) =>
                  setCpwInput((prev) => ({
                    ...prev,
                    laundryAndRepairFee: Math.max(0, Number(e.target.value)),
                  }))
                }
              />
            </div>
            <div>
              <label className="muted" style={{ fontSize: '0.84rem' }}>
                Giá bán lại dự kiến (VND)
              </label>
              <input
                type="number"
                className="text-input"
                value={cpwInput.resaleValue}
                onChange={(e) =>
                  setCpwInput((prev) => ({
                    ...prev,
                    resaleValue: Math.max(0, Number(e.target.value)),
                  }))
                }
              />
            </div>
          </div>
        </div>
      </section>

      {/* AI Agent đánh giá & ước tính CPW */}
      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <h2 className="card-title" style={{ margin: 0 }}>
            <Bot size={20} /> AI Agent phân tích & gợi ý
          </h2>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowAiKeyInput((v) => !v)}
          >
            <KeyRound size={14} /> {aiApiKey ? 'Đang dùng Key riêng' : 'Key riêng (tùy chọn)'}
          </button>
        </div>
        <p className="muted" style={{ margin: '6px 0 10px' }}>
          AI Agent (Gemini) tự động dùng Key chung của hệ thống trên Vercel để phân tích độ bền,
          ước tính số lần dùng và đề xuất từ khóa tìm thay thế.
        </p>

        {showAiKeyInput && (
          <div style={{ marginBottom: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <input
              type="password"
              className="text-input"
              placeholder="Dán Gemini API Key (AIza...) — lưu cục bộ trên máy bạn"
              value={aiApiKey}
              onChange={(e) => handleSaveAiKey(e.target.value)}
            />
            <span className="muted" style={{ fontSize: '0.8rem' }}>
              Lấy API Key miễn phí tại Google AI Studio (aistudio.google.com).
            </span>
          </div>
        )}

        <button
          type="button"
          className="btn btn-primary"
          style={{ width: '100%' }}
          disabled={aiLoading}
          onClick={() => void handleRunAiAgent()}
        >
          <Bot size={18} /> {aiLoading ? 'AI Agent đang phân tích...' : 'Chạy AI Agent đánh giá sản phẩm này'}
        </button>

        {aiError && (
          <div className="notice-box notice-warn" style={{ marginTop: 10 }}>
            <span>{aiError}</span>
          </div>
        )}

        {aiResult && (
          <div
            style={{
              marginTop: 12,
              padding: 12,
              borderRadius: 10,
              background: 'var(--surface-soft)',
              border: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div>
              <strong>Nhận định độ bền (BR5):</strong> {aiResult.durabilityAssessment}
            </div>
            {aiResult.detectedIssues.length > 0 && (
              <div className="pill-row">
                {aiResult.detectedIssues.map((iss, i) => (
                  <span key={i} className="badge badge-amber">
                    {iss}
                  </span>
                ))}
              </div>
            )}
            <div className="muted" style={{ fontSize: '0.86rem' }}>
              <strong>Giao hàng/CSKH (tách riêng):</strong> {aiResult.shippingSeparatedNote}
            </div>
            <div>
              <strong>Khuyến nghị:</strong> {aiResult.recommendation}
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                paddingTop: 6,
                borderTop: '1px dashed var(--border)',
              }}
            >
              <span>
                AI ước tính: <strong>{aiResult.suggestedWears} lần dùng</strong> (
                {formatVND(
                  calculateCPW({
                    ...cpwInput,
                    expectedWears: aiResult.suggestedWears,
                  })
                )}
                /lần)
              </span>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() =>
                  setCpwInput((prev) => ({ ...prev, expectedWears: aiResult.suggestedWears }))
                }
              >
                Áp dụng vào CPW
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Bước 6: Gợi ý thay thế từ các sàn TMĐT khác & Local brand */}
      <section className="card">
        <h2 className="card-title">
          <Sparkles size={20} /> Bước 6: Tìm thay thế trên các sàn khác
        </h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Tự động tạo liên kết đối chiếu giá, đánh giá 1–2 sao và hàng chính hãng cho{' '}
          <strong>“{aiResult?.alternativeSearchQuery || activeProduct.title.slice(0, 45)}”</strong>{' '}
          trên các sàn TMĐT khác:
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: alternatives.length > 0 ? 14 : 0 }}>
          {crossPlatformLinks.map((link) => (
            <div key={link.platform} className="alt-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                <strong>{link.label}</strong>
                <span className="badge badge-green">{link.platform}</span>
              </div>
              <div className="muted" style={{ fontSize: '0.84rem' }}>
                {link.note}
              </div>
              <div>
                <a
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-secondary btn-sm"
                  style={{ textDecoration: 'none' }}
                >
                  <Search size={14} /> Tìm trên {link.platform} <ExternalLink size={14} />
                </a>
              </div>
            </div>
          ))}
        </div>

        {alternatives.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong>Gợi ý Local Brand / Secondhand TP.HCM (BR4):</strong>
            {alternatives.map((alt) => {
              const altCpw = Math.round(alt.price / Math.max(1, alt.estimatedWears));
              const badge = SOURCE_LABELS[alt.source];
              return (
                <div key={alt.id} className="alt-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong>{alt.name}</strong>
                    <span className={`badge ${badge.cls}`}>{badge.text}</span>
                  </div>
                  <div className="muted" style={{ fontSize: '0.86rem' }}>
                    {alt.brand} ({alt.location}) • Giá: <strong>{formatVND(alt.price)}</strong> •
                    CPW ~ <strong>{formatVND(altCpw)}/lần</strong> ({alt.estimatedWears} lần)
                  </div>
                  <div style={{ fontSize: '0.9rem' }}>{alt.materialNote}</div>
                  <div className="muted" style={{ fontSize: '0.8rem' }}>
                    Điều kiện ảnh (FR-18): {alt.imageConditionNote}
                  </div>
                  <div>
                    <a
                      href={alt.url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-secondary btn-sm"
                      style={{ textDecoration: 'none' }}
                    >
                      Xem sản phẩm <ExternalLink size={14} />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bước 7-8: Ra quyết định & Chia sẻ */}
      <section className="card">
        <h2 className="card-title">
          <CheckCircle2 size={20} /> Bước 7–8: Ra quyết định
        </h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            type="button"
            className="btn btn-amber"
            onClick={() => handleDecision('cart_24h')}
          >
            <Clock size={18} /> Để giỏ 24 giờ (Tránh mua bốc đồng)
          </button>
          <div className="grid-2">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => handleDecision('buy')}
            >
              Mua (nhãn Affiliate)
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => handleDecision('skip')}
            >
              Bỏ qua sản phẩm
            </button>
          </div>
          <div className="grid-2">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                const rep = buildReport();
                if (rep) onAddToCompare(rep);
              }}
            >
              + Thêm vào So sánh
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleShare}
            >
              <Share2 size={15} /> Chia sẻ báo cáo
            </button>
          </div>
          {shareToast && (
            <div className="notice-box notice-info" style={{ padding: 8 }}>
              <span>{shareToast}</span>
            </div>
          )}
        </div>
      </section>
        </>
      )}
    </>
  );
};
