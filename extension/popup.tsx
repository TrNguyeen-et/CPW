import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  AlertTriangle,
  Bot,
  Calculator,
  ExternalLink,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import '../src/index.css';
import { analyzeProductReviews, calculateCPW, formatVND } from '../src/engine/analyzer';
import { ALTERNATIVE_PRODUCTS, CATEGORY_DEFAULTS } from '../src/data/mockProducts';
import type { ProductCategory, ScannedProduct } from '../src/types/cpw';
import { extractProductFromActivePage, type ExtractedPageData } from './contentExtractor';
import { analyzeReviewsWithGemini, type AIReviewSummary } from './aiReviewer';

const DEFAULT_WEB_APP_URL = 'https://cpw-scanner.vercel.app';

const PopupApp: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [scanNote, setScanNote] = useState<string>('');
  const [category, setCategory] = useState<ProductCategory>('khac');
  const [expectedWears, setExpectedWears] = useState(CATEGORY_DEFAULTS.khac.defaultWears);
  const [manualPrice, setManualPrice] = useState(100000);

  // AI Integration state
  const [apiKey, setApiKey] = useState('');
  const [showAiSettings, setShowAiSettings] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AIReviewSummary | null>(null);

  const [product, setProduct] = useState<ScannedProduct>({
    id: 'ext-init',
    url: '',
    platform: 'manual',
    title: 'Đang đọc trang sản phẩm...',
    shopName: 'Trang đang mở',
    price: 150000,
    category: 'ao_thun',
    totalReviews: 0,
    lowStarCount: 0,
    reviews: [],
    cachedAt: new Date().toISOString(),
  });

  const scanCurrentTab = async () => {
    setLoading(true);
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) {
        setScanNote('Không tìm thấy tab đang mở.');
        setLoading(false);
        return;
      }

      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: extractProductFromActivePage,
      });

      const data = results?.[0]?.result as ExtractedPageData | undefined;
      if (!data) {
        setScanNote('Không thể đọc dữ liệu từ trang này (hãy mở trang sản phẩm Shopee/Lazada/TikTok).');
        setLoading(false);
        return;
      }

      const detectedPrice = data.price > 0 ? data.price : 150000;
      setManualPrice(detectedPrice);
      setProduct({
        id: `ext-${Date.now()}`,
        url: data.url,
        platform: data.platform,
        title: data.title,
        shopName: data.platform.toUpperCase(),
        price: detectedPrice,
        category,
        totalReviews: data.totalReviews,
        lowStarCount: data.reviews.length,
        reviews: data.reviews,
        cachedAt: new Date().toISOString(),
      });
      setScanNote(data.note || '');
    } catch {
      setScanNote(
        'Trang hiện tại không hỗ trợ đọc DOM trực tiếp (ví dụ chrome://). Hãy mở trang sản phẩm Shopee, Lazada hoặc TikTok Shop.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void scanCurrentTab();
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      chrome.storage.local.get(['cpw_gemini_key'], (res: { cpw_gemini_key?: string }) => {
        if (res.cpw_gemini_key) setApiKey(res.cpw_gemini_key);
      });
    }
  }, []);

  const handleSaveApiKey = (val: string) => {
    setApiKey(val);
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      chrome.storage.local.set({ cpw_gemini_key: val });
    }
  };

  const handleOpenInWebApp = () => {
    const payload = JSON.stringify({
      url: product.url,
      platform: product.platform,
      title: product.title,
      shopName: product.shopName,
      price: manualPrice,
      category,
      totalReviews: product.totalReviews,
      reviews: product.reviews.slice(0, 40),
    });
    const bytes = new TextEncoder().encode(payload);
    let binary = '';
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    const targetUrl = `${DEFAULT_WEB_APP_URL}/#import=${btoa(binary)}`;
    if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
      void chrome.tabs.create({ url: targetUrl });
    } else {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleRunAiAnalysis = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await analyzeReviewsWithGemini({
        apiKey,
        productTitle: product.title,
        price: manualPrice,
        totalReviews: product.totalReviews,
        reviews: product.reviews,
      });
      setAiResult(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Không thể gọi AI API.');
    } finally {
      setAiLoading(false);
    }
  };

  const analysis = useMemo(() => analyzeProductReviews(product), [product]);
  const cpw = useMemo(
    () =>
      calculateCPW({
        price: manualPrice,
        laundryAndRepairFee: CATEGORY_DEFAULTS[category].defaultLaundryFee,
        resaleValue: CATEGORY_DEFAULTS[category].defaultResaleValue,
        expectedWears,
      }),
    [manualPrice, category, expectedWears]
  );

  const alternatives = useMemo(
    () => ALTERNATIVE_PRODUCTS.filter((a) => a.category === category).slice(0, 2),
    [category]
  );

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh', paddingBottom: 14 }}>
      <header className="app-header" style={{ borderRadius: 0, padding: '12px 14px' }}>
        <div className="header-top">
          <div>
            <h1 className="brand-title" style={{ fontSize: '1.05rem' }}>
              CPW Scanner — Định Giá Bền Vững
            </h1>
            <p className="brand-subtitle" style={{ fontSize: '0.78rem' }}>
              Đọc trực tiếp từ trang sản phẩm đang mở
            </p>
          </div>
          <button
            type="button"
            className="auth-pill"
            onClick={() => void scanCurrentTab()}
            disabled={loading}
          >
            <RefreshCw size={14} /> {loading ? 'Đang quét...' : 'Quét lại'}
          </button>
        </div>
      </header>

      <main className="main-content" style={{ padding: 12, gap: 10 }}>
        <section className="card" style={{ padding: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
            <span className="badge badge-green">{product.platform.toUpperCase()}</span>
            <span className="muted" style={{ fontSize: '0.8rem' }}>
              N = {product.totalReviews.toLocaleString('vi-VN')}
            </span>
          </div>
          <h2 style={{ fontSize: '0.96rem', margin: '6px 0' }}>{product.title}</h2>
          {scanNote && (
            <div className="notice-box notice-info" style={{ padding: 8, fontSize: '0.82rem', marginBottom: 8 }}>
              <span>{scanNote}</span>
            </div>
          )}
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ width: '100%' }}
            onClick={handleOpenInWebApp}
          >
            <ExternalLink size={14} /> Đẩy dữ liệu sang Web App (1 chạm)
          </button>
        </section>

        <section className="card" style={{ padding: 12 }}>
          {analysis.conclusionHidden ? (
            <div className="notice-box notice-warn" style={{ padding: 8, fontSize: '0.84rem' }}>
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{analysis.neutralSummary}</span>
            </div>
          ) : (
            <div className="notice-box notice-info" style={{ padding: 8, fontSize: '0.84rem' }}>
              <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{analysis.neutralSummary}</span>
            </div>
          )}

          {analysis.qualityStats.length > 0 && (
            <div style={{ marginTop: 8 }}>
              {analysis.qualityStats.map((stat) => (
                <div className="stat-row" key={stat.id} style={{ padding: '6px 0' }}>
                  <div className="stat-header" style={{ fontSize: '0.86rem' }}>
                    <span>{stat.label}</span>
                    <strong>
                      {stat.count}/{stat.totalReviews} ({stat.percentage}%)
                    </strong>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card" style={{ padding: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            <h3 className="card-title" style={{ fontSize: '0.95rem', margin: 0 }}>
              <Bot size={16} /> Đánh giá bằng AI (Gemini)
            </h3>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ fontSize: '0.78rem', padding: '4px 8px' }}
              onClick={() => setShowAiSettings((v) => !v)}
            >
              <KeyRound size={13} /> {apiKey ? 'Đang dùng Key riêng' : 'Key riêng (tùy chọn)'}
            </button>
          </div>

          {showAiSettings && (
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <input
                type="password"
                className="text-input"
                style={{ padding: '7px 9px', fontSize: '0.84rem' }}
                placeholder="Dán Gemini API Key (AIza...)"
                value={apiKey}
                onChange={(e) => handleSaveApiKey(e.target.value)}
              />
              <span className="muted" style={{ fontSize: '0.76rem' }}>
                Key được lưu cục bộ trong chrome.storage.local trên máy bạn.
              </span>
            </div>
          )}

          <div style={{ marginTop: 8 }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ width: '100%' }}
              disabled={aiLoading}
              onClick={() => void handleRunAiAnalysis()}
            >
              <Bot size={15} /> {aiLoading ? 'AI đang đọc đánh giá...' : 'Phân tích sâu bằng AI'}
            </button>
          </div>

          {aiError && (
            <div className="notice-box notice-warn" style={{ marginTop: 8, padding: 8, fontSize: '0.82rem' }}>
              <span>{aiError}</span>
            </div>
          )}

          {aiResult && (
            <div
              style={{
                marginTop: 8,
                padding: 9,
                borderRadius: 8,
                background: 'var(--surface-soft)',
                border: '1px solid var(--border)',
                fontSize: '0.84rem',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div>
                <strong>Tóm tắt chất liệu (BR5):</strong> {aiResult.qualitySummary}
              </div>
              {aiResult.detectedIssues.length > 0 && (
                <div className="pill-row">
                  {aiResult.detectedIssues.map((iss, idx) => (
                    <span key={idx} className="badge badge-amber">
                      {iss}
                    </span>
                  ))}
                </div>
              )}
              <div className="muted" style={{ fontSize: '0.8rem' }}>
                <strong>Giao hàng/CSKH (tách riêng):</strong> {aiResult.shippingSeparatedNote}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span>
                  AI gợi ý: <strong>{aiResult.suggestedWears} lần mặc</strong>
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.76rem', padding: '4px 8px' }}
                  onClick={() => setExpectedWears(aiResult.suggestedWears)}
                >
                  Áp dụng vào CPW
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="card" style={{ padding: 12 }}>
          <h3 className="card-title" style={{ fontSize: '0.95rem' }}>
            <Calculator size={16} /> Cost-Per-Wear: {formatVND(cpw)} / lần mặc
          </h3>
          <div className="grid-2" style={{ marginBottom: 8 }}>
            <select
              className="select-input"
              style={{ padding: '7px 8px', fontSize: '0.86rem' }}
              value={category}
              onChange={(e) => {
                const cat = e.target.value as ProductCategory;
                setCategory(cat);
                setExpectedWears(CATEGORY_DEFAULTS[cat].defaultWears);
              }}
            >
              {Object.values(CATEGORY_DEFAULTS).map((c) => (
                <option key={c.category} value={c.category}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              type="number"
              className="text-input"
              style={{ padding: '7px 8px', fontSize: '0.86rem' }}
              value={manualPrice}
              onChange={(e) => setManualPrice(Math.max(0, Number(e.target.value)))}
              aria-label="Giá sản phẩm"
            />
          </div>
          <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem' }}>
            <span>Số lần mặc dự kiến:</span>
            <strong>{expectedWears} lần</strong>
          </label>
          <input
            type="range"
            min={1}
            max={120}
            value={expectedWears}
            onChange={(e) => setExpectedWears(Number(e.target.value))}
            style={{ width: '100%', accentColor: 'var(--primary)' }}
          />
        </section>

        <section className="card" style={{ padding: 12 }}>
          <h3 className="card-title" style={{ fontSize: '0.95rem' }}>
            <Sparkles size={16} /> Gợi ý thay thế tại TP.HCM
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {alternatives.map((alt) => (
              <div key={alt.id} className="alt-card" style={{ padding: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: '0.86rem' }}>
                  <strong>{alt.name}</strong>
                  <span className="badge badge-green">
                    {alt.source === 'curated' ? 'Tự chọn' : alt.source}
                  </span>
                </div>
                <div className="muted" style={{ fontSize: '0.8rem' }}>
                  {alt.brand} • {formatVND(alt.price)} (~
                  {formatVND(Math.round(alt.price / alt.estimatedWears))}/lần)
                </div>
                <a
                  href={alt.url}
                  target="_blank"
                  rel="noreferrer"
                  style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: 600 }}
                >
                  Xem lựa chọn <ExternalLink size={12} />
                </a>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};

createRoot(document.getElementById('popup-root')!).render(<PopupApp />);
