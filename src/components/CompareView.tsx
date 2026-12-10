import React from 'react';
import { Scale, Trash2 } from 'lucide-react';
import { formatVND } from '../engine/analyzer';
import type { SavedReport } from '../types/cpw';

interface CompareViewProps {
  compareList: SavedReport[];
  onRemoveCompare: (id: string) => void;
}

export const CompareView: React.FC<CompareViewProps> = ({ compareList, onRemoveCompare }) => {
  return (
    <section className="card">
      <h2 className="card-title">
        <Scale size={20} /> So sánh 2–3 sản phẩm (FR-11)
      </h2>
      <p className="muted" style={{ marginTop: 0 }}>
        Đặt cạnh nhau giá niêm yết, Cost-Per-Wear và tỷ lệ phản hồi chất lượng để chọn phương án
        bền vững nhất.
      </p>

      {compareList.length === 0 ? (
        <p className="muted">
          Chưa có sản phẩm nào trong danh sách so sánh. Hãy bấm “+ Thêm vào So sánh” ở tab Quét
          Link.
        </p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table className="compare-table">
            <thead>
              <tr>
                <th>Tiêu chí</th>
                {compareList.map((item) => (
                  <th key={item.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                      <span>{item.product.title.slice(0, 26)}...</span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => onRemoveCompare(item.id)}
                        aria-label="Xóa khỏi so sánh"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Sàn</td>
                {compareList.map((item) => (
                  <td key={item.id}>{item.product.platform.toUpperCase()}</td>
                ))}
              </tr>
              <tr>
                <td>Giá niêm yết</td>
                {compareList.map((item) => (
                  <td key={item.id}>
                    <strong>{formatVND(item.product.price)}</strong>
                  </td>
                ))}
              </tr>
              <tr>
                <td>Cost-Per-Wear</td>
                {compareList.map((item) => (
                  <td key={item.id}>
                    <strong style={{ color: 'var(--primary)' }}>
                      {formatVND(item.cpwValue)}/lần
                    </strong>
                    <div className="muted" style={{ fontSize: '0.78rem' }}>
                      ({item.cpwInput.expectedWears} lần mặc)
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td>Phản hồi chất lượng</td>
                {compareList.map((item) => (
                  <td key={item.id}>
                    {item.analysis.conclusionHidden ? (
                      <span className="badge badge-amber">Mẫu &lt; 20</span>
                    ) : (
                      <span>{item.analysis.qualityIssueRate}% tổng đánh giá</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td>Tổng đánh giá (N)</td>
                {compareList.map((item) => (
                  <td key={item.id}>{item.analysis.totalReviews.toLocaleString('vi-VN')}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
