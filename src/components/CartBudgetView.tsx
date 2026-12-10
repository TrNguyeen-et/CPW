import React from 'react';
import { AlertCircle, Clock, Trash2, Wallet } from 'lucide-react';
import { formatVND } from '../engine/analyzer';
import type { SavedReport } from '../types/cpw';

interface CartBudgetViewProps {
  monthlyBudget: number;
  onChangeBudget: (amount: number) => void;
  reports: SavedReport[];
  onUpdateDecision: (id: string, decision: 'buy' | 'skip') => void;
  onRemoveReport: (id: string) => void;
}

export const CartBudgetView: React.FC<CartBudgetViewProps> = ({
  monthlyBudget,
  onChangeBudget,
  reports,
  onUpdateDecision,
  onRemoveReport,
}) => {
  const cart24hItems = reports.filter((r) => r.decision === 'cart_24h');
  const spentThisMonth = reports
    .filter((r) => r.decision === 'buy')
    .reduce((sum, r) => sum + r.product.price, 0);
  const potentialTotal =
    spentThisMonth + cart24hItems.reduce((sum, r) => sum + r.product.price, 0);

  const isOverBudget = potentialTotal > monthlyBudget;
  const usagePercent = monthlyBudget > 0 ? Math.min(100, Math.round((spentThisMonth / monthlyBudget) * 100)) : 100;

  return (
    <>
      <section className="card">
        <h2 className="card-title">
          <Wallet size={20} /> Ngân sách mua sắm tháng (FR-10)
        </h2>
        <div className="input-group">
          <label className="muted">Ngân sách quần áo tháng này (VND):</label>
          <input
            type="number"
            className="text-input"
            value={monthlyBudget}
            onChange={(e) => onChangeBudget(Math.max(0, Number(e.target.value)))}
          />
        </div>

        <div style={{ marginTop: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span>Đã chi tháng này:</span>
            <strong>
              {formatVND(spentThisMonth)} / {formatVND(monthlyBudget)} ({usagePercent}%)
            </strong>
          </div>
          <div className="progress-track">
            <div
              className={`progress-fill ${usagePercent >= 80 ? 'warn' : ''}`}
              style={{ width: `${usagePercent}%` }}
            />
          </div>
        </div>

        {isOverBudget && (
          <div className="notice-box notice-warn" style={{ marginTop: 12 }}>
            <AlertCircle size={20} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Cảnh báo mua bốc đồng!</strong>
              <div>
                Nếu mua hết các món trong Giỏ 24h, tổng chi sẽ là{' '}
                <strong>{formatVND(potentialTotal)}</strong>, vượt ngân sách tháng{' '}
                <strong>{formatVND(potentialTotal - monthlyBudget)}</strong>.
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="card">
        <h2 className="card-title">
          <Clock size={20} /> Giỏ chờ 24 giờ ({cart24hItems.length})
        </h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Tạm dừng 24 giờ giúp giảm cảm giác FOMO từ livestream và xem lại nhu cầu thực tế.
        </p>

        {cart24hItems.length === 0 ? (
          <p className="muted">Chưa có sản phẩm nào trong Giỏ 24 giờ.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {cart24hItems.map((item) => (
              <div key={item.id} className="alt-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{item.product.title}</strong>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onRemoveReport(item.id)}
                    aria-label="Xóa khỏi giỏ"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="muted">
                  Giá: <strong>{formatVND(item.product.price)}</strong> • CPW:{' '}
                  <strong>{formatVND(item.cpwValue)}/lần</strong>
                </div>
                <div className="grid-2">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onUpdateDecision(item.id, 'buy')}
                  >
                    Xác nhận mua
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onUpdateDecision(item.id, 'skip')}
                  >
                    Bỏ qua
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
};
