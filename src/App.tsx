import React, { useEffect, useState } from 'react';
import { BookOpen, Clock, Copy, Download, Link2, Puzzle, Scale, UserCheck, User, X } from 'lucide-react';
import { ScannerView } from './components/ScannerView';
import { CartBudgetView } from './components/CartBudgetView';
import { CompareView } from './components/CompareView';
import { HistoryMethodView } from './components/HistoryMethodView';
import type { SavedReport } from './types/cpw';

type TabKey = 'scan' | 'cart' | 'compare' | 'history';

const STORAGE_KEY = 'cpw_scanner_reports_v1';
const BUDGET_KEY = 'cpw_scanner_budget_v1';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabKey>('scan');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [guestScansLeft, setGuestScansLeft] = useState(5);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [copiedExtUrl, setCopiedExtUrl] = useState(false);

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
              <Puzzle size={17} /> Tiện ích Chrome / Edge
            </strong>
            <div className="muted" style={{ fontSize: '0.84rem' }}>
              Hiện nút CPW Scanner ngay trên trang Shopee, Lazada, TikTok Shop.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ whiteSpace: 'nowrap' }}
            onClick={() => setShowInstallModal(true)}
          >
            <Download size={15} /> Cài Extension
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
              <Puzzle size={20} /> Cài đặt CPW Scanner Extension
            </h2>
            <p className="muted" style={{ marginTop: 4 }}>
              Vì chính sách bảo mật của Chrome/Edge, trình duyệt không cho phép trang web tự cài
              tiện ích âm thầm nếu chưa đưa lên Chrome Web Store. Bạn có thể cài trong 30 giây:
            </p>

            <a
              href="/cpw-scanner-extension.zip"
              download="cpw-scanner-extension.zip"
              className="btn btn-primary"
              style={{ width: '100%', textDecoration: 'none', marginBottom: 12 }}
            >
              <Download size={18} /> 1. Tải gói Extension (.zip)
            </a>

            <ol style={{ paddingLeft: 18, margin: 0, display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.92rem' }}>
              <li>Giải nén file <code>cpw-scanner-extension.zip</code> vừa tải.</li>
              <li>
                Mở tab mới và vào{' '}
                <code>chrome://extensions</code>{' '}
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

            <div className="notice-box notice-info" style={{ marginTop: 12, fontSize: '0.86rem' }}>
              <span>
                Sau khi cài xong, mỗi khi bạn vào trang sản phẩm <strong>Shopee</strong>,{' '}
                <strong>Lazada</strong> hoặc <strong>TikTok Shop</strong>, nút nổi{' '}
                <strong>CPW Scanner</strong> sẽ tự động xuất hiện ở góc phải màn hình!
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
