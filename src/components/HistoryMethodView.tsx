import React, { useState } from 'react';
import { BookOpen, History, MessageSquarePlus, ShieldAlert, Trash2 } from 'lucide-react';
import { DEFAULT_KEYWORD_RULES, formatVND } from '../engine/analyzer';
import type { SavedReport } from '../types/cpw';

interface HistoryMethodViewProps {
  reports: SavedReport[];
  onClearAll: () => void;
  onSubmitPostPurchase: (id: string, actualWears: number, comment: string) => void;
}

export const HistoryMethodView: React.FC<HistoryMethodViewProps> = ({
  reports,
  onClearAll,
  onSubmitPostPurchase,
}) => {
  const [feedbackId, setFeedbackId] = useState<string | null>(null);
  const [actualWears, setActualWears] = useState('15');
  const [comment, setComment] = useState('');

  const handleSaveFeedback = (id: string) => {
    if (!comment.trim()) return;
    onSubmitPostPurchase(id, Math.max(1, Number(actualWears) || 1), comment.trim());
    setFeedbackId(null);
    setComment('');
  };

  return (
    <>
      {/* Lịch sử & Xóa dữ liệu (FR-14, NĐ 13/2023) */}
      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 className="card-title" style={{ margin: 0 }}>
            <History size={20} /> Lịch sử quét ({reports.length})
          </h2>
          {reports.length > 0 && (
            <button type="button" className="btn btn-danger btn-sm" onClick={onClearAll}>
              <Trash2 size={14} /> Xóa dữ liệu
            </button>
          )}
        </div>
        <p className="muted" style={{ marginTop: 6 }}>
          Dữ liệu lưu cục bộ trên trình duyệt (tuân thủ NĐ 13/2023 về quyền xóa dữ liệu cá nhân).
        </p>

        {reports.length === 0 ? (
          <p className="muted">Chưa có lịch sử quyết định nào được lưu.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {reports.map((rep) => (
              <div key={rep.id} className="alt-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{rep.product.title}</strong>
                  <span className="badge badge-green">
                    {rep.decision === 'buy'
                      ? 'Đã mua'
                      : rep.decision === 'cart_24h'
                        ? 'Giỏ 24h'
                        : 'Đã bỏ qua'}
                  </span>
                </div>
                <div className="muted" style={{ fontSize: '0.85rem' }}>
                  Giá: {formatVND(rep.product.price)} • CPW: {formatVND(rep.cpwValue)}/lần
                </div>

                {rep.postPurchaseFeedback ? (
                  <div className="notice-box notice-info" style={{ padding: 8 }}>
                    <span>
                      Phản hồi sau mua ({rep.postPurchaseFeedback.actualWears} lần mặc): “
                      {rep.postPurchaseFeedback.comment}” —{' '}
                      <em>Chờ kiểm duyệt (Bước 9)</em>
                    </span>
                  </div>
                ) : (
                  <div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setFeedbackId(feedbackId === rep.id ? null : rep.id)}
                    >
                      <MessageSquarePlus size={14} /> Đóng góp phản hồi sau 30 ngày (FR-15)
                    </button>
                  </div>
                )}

                {feedbackId === rep.id && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
                    <input
                      type="number"
                      className="text-input"
                      value={actualWears}
                      onChange={(e) => setActualWears(e.target.value)}
                      placeholder="Số lần mặc thực tế"
                    />
                    <textarea
                      rows={2}
                      className="textarea-input"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Chia sẻ độ bền sau 30 ngày (sẽ qua kiểm duyệt trước khi cập nhật từ điển)..."
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleSaveFeedback(rep.id)}
                    >
                      Gửi phản hồi kèm bằng chứng
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Trang Phương pháp & Minh bạch (FR-17, FR-18, BR1-BR7) */}
      <section className="card">
        <h2 className="card-title">
          <BookOpen size={20} /> Phương pháp & Minh bạch (FR-17)
        </h2>
        <ul style={{ paddingLeft: 18, margin: '8px 0', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <li>
            <strong>Cách tính tỷ lệ (BR2):</strong> Mọi từ khóa được tính theo <code>n / N</code>{' '}
            trên <em>tổng số đánh giá</em> của sản phẩm, không chỉ trên nhóm 1–2 sao.
          </li>
          <li>
            <strong>Ngưỡng mẫu tối thiểu (BR1, FR-07):</strong> Nếu tổng đánh giá &lt; 20, hệ thống
            ẩn kết luận xu hướng để tránh sai lệch.
          </li>
          <li>
            <strong>Tách lỗi giao hàng (BR3):</strong> Phản hồi về shipper, giao chậm, đóng gói được
            tách riêng, không tính vào điểm chất lượng sản phẩm.
          </li>
          <li>
            <strong>Câu chữ trung tính (BR5):</strong> Chỉ nêu số liệu khách quan (“nhiều đánh giá
            nhắc tới...”), không phán xét “sản phẩm kém”.
          </li>
          <li>
            <strong>Nhãn nguồn gợi ý (BR4, FR-16):</strong> Phân biệt rõ <em>Tự chọn độc lập</em>,{' '}
            <em>Affiliate</em> và <em>Đối tác tài trợ</em>.
          </li>
          <li>
            <strong>Quyền phản hồi của shop (BR7):</strong> Shop được xem dữ liệu liên quan và gửi
            khiếu nại/đối soát trong vòng 7 ngày.
          </li>
        </ul>

        <div className="notice-box notice-info" style={{ marginTop: 10 }}>
          <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Từ điển từ khóa đang áp dụng (FR-19):</strong>{' '}
            {DEFAULT_KEYWORD_RULES.map((r) => r.label).join(', ')}.
          </div>
        </div>
      </section>

      {/* Ứng xử của người làm truyền thông đa phương tiện */}
      <section className="card">
        <h2 className="card-title">
          <BookOpen size={20} /> Ứng xử của người làm truyền thông đa phương tiện
        </h2>
        <ul style={{ paddingLeft: 18, margin: '8px 0', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <li>
            <strong>Minh bạch nhãn quảng cáo / affiliate:</strong> Mọi liên kết tiếp thị hoặc
            gợi ý có tài trợ đều gắn nhãn công khai ngay cạnh sản phẩm.
          </li>
          <li>
            <strong>Nêu rõ điều kiện ánh sáng – kích thước – chất liệu:</strong> Khi review hoặc
            hiển thị ảnh đối chiếu, luôn ghi rõ điều kiện chụp, số đo mẫu và định lượng vải.
          </li>
          <li>
            <strong>Không thổi phồng hay đánh tráo trải nghiệm cá nhân:</strong> Trình bày số liệu
            khách quan từ cộng đồng người mua (<code>n/N</code>), không biến cảm nhận riêng lẻ thành
            chuẩn mực chung.
          </li>
        </ul>
      </section>
    </>
  );
};
