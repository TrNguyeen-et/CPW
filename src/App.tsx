import React, { useEffect, useState } from 'react';
import { BookOpen, Clock, Copy, Download, Link2, Puzzle, Scale, UserCheck, User, X } from 'lucide-react';
import { ScannerView } from './components/ScannerView';
import { CartBudgetView } from './components/CartBudgetView';
import { CompareView } from './components/CompareView';
import { HistoryMethodView } from './components/HistoryMethodView';
import type { SavedReport } from './types/cpw';

type TabKey = 'scan' | 'cart' | 'compare' | 'history';
type DeviceGuide = 'desktop' | 'ios_ipad' | 'android';

const MOBILE_BOOKMARKLET = `javascript:(function(){var t=document.body.innerText||'';var k=['mong','xu long','gian','phai mau','sai phom','dut chi','rach'];var n=t.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/đ/g,'d');var f=k.map(function(w){var m=n.match(new RegExp(w,'g'));return m?w+': '+m.length:null;}).filter(Boolean);alert('CPW Scanner (Trang đang mở)\\n'+document.title.slice(0,60)+'\\n\\nTừ khóa phát hiện:\\n'+(f.length?f.join('\\n'):'Chưa thấy từ khóa lỗi trên màn hình. Hãy cuộn xuống phần Đánh giá 1-2 sao rồi bấm lại!'));})();`;

const STORAGE_KEY = 'cpw_scanner_reports_v1';
const BUDGET_KEY = 'cpw_scanner_budget_v1';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabKey>('scan');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [guestScansLeft, setGuestScansLeft] = useState(5);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [deviceTab, setDeviceTab] = useState<DeviceGuide>('desktop');
  const [copiedExtUrl, setCopiedExtUrl] = useState(false);
  const [copiedBookmarklet, setCopiedBookmarklet] = useState(false);

  const [reports, setReports] = useState<SavedReport[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedReport[]) : [];
    } catch {
      return [];
    }
  });

  const [monthlyBudget, setMonthlyBudget] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(BUDGET_KEY);
      return raw ? Number(raw) : 500000;
    } catch {
      return 500000;
    }
  });

  const [compareList, setCompareList] = useState<SavedReport[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
    } catch {
      // ignore storage quota errors
    }
  }, [reports]);

  useEffect(() => {
    try {
      localStorage.setItem(BUDGET_KEY, String(monthlyBudget));
    } catch {
      // ignore
    }
  }, [monthlyBudget]);

  const handleConsumeGuestScan = (): boolean => {
    if (isLoggedIn) return true;
    if (guestScansLeft <= 0) return false;
    setGuestScansLeft((n) => n - 1);
    return true;
  };

  const handleSaveDecision = (report: SavedReport) => {
    setReports((prev) => [report, ...prev]);
  };

  const handleUpdateDecision = (id: string, decision: 'buy' | 'skip') => {
    setReports((prev) => prev.map((r) => (r.id === id ? { ...r, decision } : r)));
  };

  const handleRemoveReport = (id: string) => {
    setReports((prev) => prev.filter((r) => r.id !== id));
  };

  const handleAddToCompare = (report: SavedReport) => {
    setCompareList((prev) => {
      if (prev.some((item) => item.product.id === report.product.id)) return prev;
      return [...prev.slice(-2), report]; // tối đa 3 sản phẩm (FR-11)
    });
    setActiveTab('compare');
  };

  const handleSubmitPostPurchase = (id: string, actualWears: number, comment: string) => {
    setReports((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              postPurchaseFeedback: {
                rating: 4,
                actualWears,
                comment,
                hasPurchaseProof: true,
                submittedAt: new Date().toISOString(),
                status: 'pending_review',
              },
            }
          : r
      )
    );
  };

  const cartCount = reports.filter((r) => r.decision === 'cart_24h').length;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-top">
          <div>
            <h1 className="brand-title">CPW Scanner</h1>
            <p className="brand-subtitle">“Định Giá Bền Vững” • Mua sắm có trách nhiệm</p>
          </div>
          <button
            type="button"
            className="auth-pill"
            onClick={() => setIsLoggedIn((v) => !v)}
            title="Chuyển đổi chế độ Khách / Sinh viên (UC01, FR-13)"
          >
            {isLoggedIn ? (
              <>
                <UserCheck size={15} /> Sinh viên
              </>
            ) : (
              <>
                <User size={15} /> Khách ({guestScansLeft})
              </>
            )}
          </button>
        </div>
      </header>

      <main className="main-content">
        <section
          className="card"
          style={{
            background: 'linear-gradient(135deg, #eef7f4, #ffffff)',
            borderColor: '#b7d7cc',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            padding: '12px 14px',
          }}
        >
          <div>
            <strong style={{ color: 'var(--primary-dark)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Puzzle size={17} /> Cài trên Máy tính, iPad & Điện thoại
            </strong>
            <div className="muted" style={{ fontSize: '0.84rem' }}>
              Extension cho PC/Android & PWA Mini-App + Bookmarklet cho iPad/iPhone.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ whiteSpace: 'nowrap' }}
            onClick={() => setShowInstallModal(true)}
          >
            <Download size={15} /> Cài đặt
          </button>
        </section>

        {activeTab === 'scan' && (
          <ScannerView
            isLoggedIn={isLoggedIn}
            guestScansLeft={guestScansLeft}
            onConsumeGuestScan={handleConsumeGuestScan}
            onSaveDecision={handleSaveDecision}
            onAddToCompare={handleAddToCompare}
          />
        )}

        {activeTab === 'cart' && (
          <CartBudgetView
            monthlyBudget={monthlyBudget}
            onChangeBudget={setMonthlyBudget}
            reports={reports}
            onUpdateDecision={handleUpdateDecision}
            onRemoveReport={handleRemoveReport}
          />
        )}

        {activeTab === 'compare' && (
          <CompareView
            compareList={compareList}
            onRemoveCompare={(id) =>
              setCompareList((prev) => prev.filter((item) => item.id !== id))
            }
          />
        )}

        {activeTab === 'history' && (
          <HistoryMethodView
            reports={reports}
            onClearAll={() => setReports([])}
            onSubmitPostPurchase={handleSubmitPostPurchase}
          />
        )}
      </main>

      <nav className="bottom-nav" aria-label="Điều hướng chính">
        <button
          type="button"
          className={`nav-item ${activeTab === 'scan' ? 'active' : ''}`}
          onClick={() => setActiveTab('scan')}
        >
          <Link2 size={20} />
          <span>Quét Link</span>
        </button>
        <button
          type="button"
          className={`nav-item ${activeTab === 'cart' ? 'active' : ''}`}
          onClick={() => setActiveTab('cart')}
        >
          <Clock size={20} />
          <span>Giỏ 24h ({cartCount})</span>
        </button>
        <button
          type="button"
          className={`nav-item ${activeTab === 'compare' ? 'active' : ''}`}
          onClick={() => setActiveTab('compare')}
        >
          <Scale size={20} />
          <span>So sánh ({compareList.length})</span>
        </button>
        <button
          type="button"
          className={`nav-item ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <BookOpen size={20} />
          <span>Phương pháp</span>
        </button>
      </nav>

      {showInstallModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(11, 52, 43, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 100,
          }}
        >
          <div className="card" style={{ maxWidth: 460, width: '100%', position: 'relative' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ position: 'absolute', top: 12, right: 12 }}
              onClick={() => setShowInstallModal(false)}
              aria-label="Đóng"
            >
              <X size={16} />
            </button>
            <h2 className="card-title" style={{ paddingRight: 36 }}>
              <Puzzle size={20} /> Cài đặt CPW Scanner đa thiết bị
            </h2>

            <div className="pill-row" style={{ marginBottom: 12 }}>
              <button
                type="button"
                className={`sample-pill ${deviceTab === 'desktop' ? 'active' : ''}`}
                onClick={() => setDeviceTab('desktop')}
              >
                Máy tính (PC/Mac)
              </button>
              <button
                type="button"
                className={`sample-pill ${deviceTab === 'ios_ipad' ? 'active' : ''}`}
                onClick={() => setDeviceTab('ios_ipad')}
              >
                iPad & iPhone
              </button>
              <button
                type="button"
                className={`sample-pill ${deviceTab === 'android' ? 'active' : ''}`}
                onClick={() => setDeviceTab('android')}
              >
                Android
              </button>
            </div>

            {deviceTab === 'desktop' && (
              <>
                <p className="muted" style={{ marginTop: 0 }}>
                  Cài Extension cho Chrome / Edge / Cốc Cốc để hiện nút <strong>CPW Scanner</strong>{' '}
                  ngay trên trang Shopee, Lazada, TikTok Shop:
                </p>
                <a
                  href="/cpw-scanner-extension.zip"
                  download="cpw-scanner-extension.zip"
                  className="btn btn-primary"
                  style={{ width: '100%', textDecoration: 'none', marginBottom: 12 }}
                >
                  <Download size={18} /> 1. Tải gói Extension (.zip)
                </a>
                <ol
                  style={{
                    paddingLeft: 18,
                    margin: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    fontSize: '0.92rem',
                  }}
                >
                  <li>Giải nén file <code>cpw-scanner-extension.zip</code> vừa tải.</li>
                  <li>
                    Mở tab mới và vào <code>chrome://extensions</code>{' '}
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '2px 7px', fontSize: '0.78rem' }}
                      onClick={() => {
                        void navigator.clipboard?.writeText('chrome://extensions');
                        setCopiedExtUrl(true);
                        setTimeout(() => setCopiedExtUrl(false), 2000);
                      }}
                    >
                      <Copy size={12} /> {copiedExtUrl ? 'Đã chép' : 'Chép'}
                    </button>
                  </li>
                  <li>Bật <strong>Developer mode</strong> (góc trên bên phải).</li>
                  <li>Bấm <strong>Load unpacked</strong> và chọn thư mục vừa giải nén.</li>
                </ol>
              </>
            )}

            {deviceTab === 'ios_ipad' && (
              <>
                <p className="muted" style={{ marginTop: 0 }}>
                  iPad/iPhone không cho nạp Extension từ file <code>.zip</code> nếu chưa lên App
                  Store. Bạn dùng kết hợp 2 cách sau trên Safari:
                </p>
                <div className="notice-box notice-info" style={{ marginBottom: 10, fontSize: '0.88rem' }}>
                  <span>
                    <strong>Cách 1 — Web App bổ trợ (PWA):</strong> Bấm nút{' '}
                    <strong>Chia sẻ (Share)</strong> trên Safari → chọn{' '}
                    <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong> để mở CPW Scanner
                    như app độc lập.
                  </span>
                </div>
                <div className="notice-box notice-info" style={{ fontSize: '0.88rem', flexDirection: 'column' }}>
                  <span>
                    <strong>Cách 2 — Bookmarklet quét nhanh trên Safari:</strong> Sao chép đoạn mã
                    dưới đây và lưu vào một Dấu trang (Bookmark) bất kỳ. Khi xem hàng trên
                    Shopee/Lazada bằng Safari, chỉ cần chạm vào Dấu trang đó để quét từ khóa ngay!
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      void navigator.clipboard?.writeText(MOBILE_BOOKMARKLET);
                      setCopiedBookmarklet(true);
                      setTimeout(() => setCopiedBookmarklet(false), 2500);
                    }}
                  >
                    <Copy size={14} /> {copiedBookmarklet ? 'Đã sao chép Bookmarklet!' : 'Sao chép mã Bookmarklet Safari'}
                  </button>
                </div>
              </>
            )}

            {deviceTab === 'android' && (
              <>
                <p className="muted" style={{ marginTop: 0 }}>
                  Trên Android bạn có cả 2 lựa chọn:
                </p>
                <div className="notice-box notice-info" style={{ marginBottom: 10, fontSize: '0.88rem' }}>
                  <span>
                    <strong>Cách 1 — PWA Mini-App (Chrome):</strong> Mở menu ⋮ của Chrome →{' '}
                    <strong>Thêm vào Màn hình chính / Cài đặt ứng dụng</strong>.
                  </span>
                </div>
                <div className="notice-box notice-info" style={{ marginBottom: 10, fontSize: '0.88rem' }}>
                  <span>
                    <strong>Cách 2 — Cài Extension trực tiếp:</strong> Nếu dùng{' '}
                    <strong>Kiwi Browser</strong> hoặc <strong>Mises Browser</strong>, bạn tải file{' '}
                    <code>.zip</code> bên dưới rồi vào mục Extensions → bật Developer mode →{' '}
                    <strong>+ (from .zip/.crx)</strong> để chạy y hệt máy tính!
                  </span>
                </div>
                <a
                  href="/cpw-scanner-extension.zip"
                  download="cpw-scanner-extension.zip"
                  className="btn btn-primary btn-sm"
                  style={{ width: '100%', textDecoration: 'none' }}
                >
                  <Download size={16} /> Tải Extension (.zip) cho Kiwi / Mises
                </a>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
