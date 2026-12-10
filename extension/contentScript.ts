import { analyzeProductReviews, calculateCPW, formatVND } from '../src/engine/analyzer';
import type { ScannedProduct } from '../src/types/cpw';
import { extractProductFromActivePage } from './contentExtractor';

const WIDGET_ID = 'cpw-scanner-floating-root';

function mountFloatingWidget() {
  if (document.getElementById(WIDGET_ID)) return;

  const host = document.createElement('div');
  host.id = WIDGET_ID;
  host.style.position = 'fixed';
  host.style.bottom = '20px';
  host.style.right = '20px';
  host.style.zIndex = '2147483647';
  host.style.fontFamily = "'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif";

  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = `
    .cpw-fab {
      background: linear-gradient(135deg, #0b342b, #114b3e);
      color: #ffffff;
      border: 1.5px solid rgba(255,255,255,0.25);
      border-radius: 999px;
      padding: 10px 16px;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 6px 20px rgba(11, 52, 43, 0.35);
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .cpw-panel {
      width: 340px;
      max-height: 480px;
      overflow-y: auto;
      background: #ffffff;
      color: #14221e;
      border: 1px solid #d4e0dc;
      border-radius: 14px;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.2);
      padding: 14px;
      font-size: 14px;
      line-height: 1.45;
      margin-bottom: 10px;
    }
    .cpw-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #eef2f0;
      padding-bottom: 8px;
      margin-bottom: 10px;
    }
    .cpw-title { font-weight: 800; color: #0b342b; font-size: 15px; }
    .cpw-close {
      background: #eef5f2;
      border: none;
      border-radius: 8px;
      padding: 4px 8px;
      cursor: pointer;
      font-weight: 700;
      color: #0b342b;
    }
    .cpw-box {
      background: #eef5f2;
      border-radius: 10px;
      padding: 10px;
      margin-bottom: 10px;
    }
    .cpw-stat {
      display: flex;
      justify-content: space-between;
      padding: 4px 0;
      border-bottom: 1px dashed #d4e0dc;
    }
    .cpw-btn {
      width: 100%;
      background: #114b3e;
      color: #ffffff;
      border: none;
      border-radius: 8px;
      padding: 8px 12px;
      font-weight: 600;
      cursor: pointer;
      margin-top: 6px;
    }
  `;
  shadow.appendChild(style);

  const panel = document.createElement('div');
  panel.className = 'cpw-panel';
  panel.style.display = 'none';

  const fab = document.createElement('button');
  fab.className = 'cpw-fab';
  fab.textContent = 'CPW Scanner';

  let expectedWears = 25;

  const renderPanel = () => {
    const data = extractProductFromActivePage();
    const product: ScannedProduct = {
      id: 'inpage-scan',
      url: data.url,
      platform: data.platform,
      title: data.title,
      shopName: data.platform.toUpperCase(),
      price: data.price > 0 ? data.price : 150000,
      category: 'ao_thun',
      totalReviews: data.totalReviews,
      lowStarCount: data.reviews.length,
      reviews: data.reviews,
      cachedAt: new Date().toISOString(),
    };

    const analysis = analyzeProductReviews(product);
    const cpw = calculateCPW({
      price: product.price,
      laundryAndRepairFee: 15000,
      resaleValue: 0,
      expectedWears,
    });

    panel.innerHTML = `
      <div class="cpw-header">
        <span class="cpw-title">CPW Scanner — Định Giá Bền Vững</span>
        <button class="cpw-close" id="cpw-close-btn">✕</button>
      </div>
      <div style="font-weight: 600; margin-bottom: 6px;">${product.title.slice(0, 75)}</div>
      <div class="cpw-box">
        <div><strong>CPW ước tính:</strong> ${formatVND(cpw)} / lần mặc (${expectedWears} lần)</div>
        <input id="cpw-wear-range" type="range" min="1" max="100" value="${expectedWears}" style="width:100%; margin-top:6px;" />
      </div>
      <div class="cpw-box" style="background: ${analysis.conclusionHidden ? '#fef3c7' : '#eef5f2'};">
        ${analysis.neutralSummary}
      </div>
      ${
        analysis.qualityStats.length > 0
          ? analysis.qualityStats
              .map(
                (s) =>
                  `<div class="cpw-stat"><span>${s.label}</span><strong>${s.count}/${s.totalReviews} (${s.percentage}%)</strong></div>`
              )
              .join('')
          : '<div style="color:#4b5e58; font-size:13px;">Cuộn xuống phần Đánh giá (lọc 1–2 sao) rồi bấm Quét lại để đọc thêm bình luận.</div>'
      }
      <button class="cpw-btn" id="cpw-rescan-btn">Quét lại trang hiện tại</button>
    `;

    panel.querySelector('#cpw-close-btn')?.addEventListener('click', () => {
      panel.style.display = 'none';
    });
    panel.querySelector('#cpw-rescan-btn')?.addEventListener('click', renderPanel);
    panel.querySelector('#cpw-wear-range')?.addEventListener('input', (e) => {
      expectedWears = Number((e.target as HTMLInputElement).value);
      renderPanel();
    });
  };

  fab.addEventListener('click', () => {
    const isHidden = panel.style.display === 'none';
    if (isHidden) {
      renderPanel();
      panel.style.display = 'block';
    } else {
      panel.style.display = 'none';
    }
  });

  shadow.appendChild(panel);
  shadow.appendChild(fab);
  document.body.appendChild(host);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountFloatingWidget);
} else {
  mountFloatingWidget();
}
