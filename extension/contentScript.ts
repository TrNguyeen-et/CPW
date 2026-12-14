import { analyzeProductReviews, calculateCPW, formatVND } from '../src/engine/analyzer';
import type { ScannedProduct } from '../src/types/cpw';
import { extractProductFromActivePage } from './contentExtractor';

const WIDGET_ID = 'cpw-scanner-floating-root';
const DEFAULT_WEB_APP_URL = 'https://cpw-scanner.vercel.app';

function encodeImportPayload(product: ScannedProduct): string {
  const payload = JSON.stringify({
    url: product.url,
    platform: product.platform,
    title: product.title,
    shopName: product.shopName,
    price: product.price,
    category: 'khac',
    totalReviews: product.totalReviews,
    reviews: product.reviews.slice(0, 40),
  });
  const bytes = new TextEncoder().encode(payload);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

function scrollToReviewsSection() {
  const selectors = [
    '.product-ratings',
    '.shopee-product-rating',
    '#module_product_review',
    '[data-e2e="review-list"]',
    '[class*="rating"]',
  ];
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return true;
    }
  }
  window.scrollBy({ top: Math.round(window.innerHeight * 1.4), behavior: 'smooth' });
  return false;
}

function clickLowStarFilter(): boolean {
  const filterSelectors = [
    '.product-rating-overview__filter',
    '[class*="rating-overview__filter"]',
    '[class*="filter"] button',
    'button, div[role="button"], span[role="button"]',
  ];
  for (const sel of filterSelectors) {
    const nodes = Array.from(document.querySelectorAll(sel));
    const target = nodes.find((node) => {
      const txt = (node.textContent || '').trim().toLowerCase();
      return /^(1\s*sao|1\s*star|2\s*sao|2\s*star)/i.test(txt);
    });
    if (target instanceof HTMLElement) {
      target.click();
      return true;
    }
  }
  return false;
}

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
      width: 355px;
      max-height: 520px;
      overflow-y: auto;
      background: #ffffff;
      color: #14221e;
      border: 1px solid #d4e0dc;
      border-radius: 14px;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22);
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
      padding: 9px 12px;
      font-weight: 600;
      cursor: pointer;
      margin-top: 6px;
    }
    .cpw-btn-sec {
      width: 100%;
      background: #eef5f2;
      color: #0b342b;
      border: 1px solid #b7d7cc;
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

  let expectedWears = 30;

  const renderPanel = () => {
    const data = extractProductFromActivePage();
    const product: ScannedProduct = {
      id: 'inpage-scan',
      url: data.url,
      platform: data.platform,
      title: data.title,
      shopName: `Trang ${data.platform.toUpperCase()}`,
      price: data.price > 0 ? data.price : 0,
      category: 'khac',
      totalReviews: data.totalReviews,
      lowStarCount: data.reviews.length,
      reviews: data.reviews,
      cachedAt: new Date().toISOString(),
    };

    const analysis = analyzeProductReviews(product);
    const cpw = calculateCPW({
      price: product.price,
      laundryAndRepairFee: 0,
      resaleValue: 0,
      expectedWears,
    });

    panel.innerHTML = `
      <div class="cpw-header">
        <span class="cpw-title">CPW Scanner — Quét tự động</span>
        <button class="cpw-close" id="cpw-close-btn">✕</button>
      </div>
      <div style="font-weight: 700; margin-bottom: 4px;">${product.title.slice(0, 80)}</div>
      <div style="font-size: 12px; color: #4b5e58; margin-bottom: 8px;">
        Giá: <strong>${data.price > 0 ? formatVND(data.price) : 'Chưa rõ'}</strong> • Đã đọc: <strong>${data.reviews.length}</strong> bình luận / N = <strong>${data.totalReviews}</strong>
      </div>
      <div class="cpw-box">
        <div><strong>CPW ước tính:</strong> ${formatVND(cpw)} / lần dùng (${expectedWears} lần)</div>
        <input id="cpw-wear-range" type="range" min="1" max="120" value="${expectedWears}" style="width:100%; margin-top:6px;" />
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
          : ''
      }
      <button class="cpw-btn-sec" id="cpw-lowstar-btn">Tự lọc 1–2 sao &amp; Quét</button>
      <button class="cpw-btn-sec" id="cpw-rescan-btn">Quét lại trang hiện tại</button>
      <button class="cpw-btn" id="cpw-open-web-btn">Mở trên Web App (AI Agent + So sánh)</button>
    `;

    panel.querySelector('#cpw-close-btn')?.addEventListener('click', () => {
      panel.style.display = 'none';
    });
    panel.querySelector('#cpw-lowstar-btn')?.addEventListener('click', () => {
      scrollToReviewsSection();
      setTimeout(() => {
        clickLowStarFilter();
        setTimeout(renderPanel, 1000);
      }, 600);
    });
    panel.querySelector('#cpw-rescan-btn')?.addEventListener('click', renderPanel);
    panel.querySelector('#cpw-wear-range')?.addEventListener('input', (e) => {
      expectedWears = Number((e.target as HTMLInputElement).value);
      renderPanel();
    });
    panel.querySelector('#cpw-open-web-btn')?.addEventListener('click', () => {
      const encoded = encodeImportPayload(product);
      const targetUrl = `${DEFAULT_WEB_APP_URL}/#import=${encoded}`;
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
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
