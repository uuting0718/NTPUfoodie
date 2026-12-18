
const NTPU = [24.9446, 121.3713];

let allRestaurants = [];
let visibleRestaurants = [];
let activeCategory = "全部";
let minRating = 0;
let activePrice = "全部";
let selectedId = null;

const $ = id => document.getElementById(id);

const map = L.map('map', {
  scrollWheelZoom: true
}).setView(NTPU, 15);

L.tileLayer(
  'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'
  }
).addTo(map);

const markerLayer = L.layerGroup().addTo(map);

L.marker(NTPU, {
  icon: L.divIcon({
    className: '',
    html: '<div class="school-marker">🏫 國立臺北大學・三峽校區</div>',
    iconSize: [180, 38],
    iconAnchor: [90, 19]
  })
}).addTo(map);

function esc(v = '') {
  return String(v).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function emoji(r) {
  const c = r.category || '';
  if (c.includes('日式')) return '🍣';
  if (c.includes('火鍋')) return '🍲';
  if (c.includes('飲料')) return '🧋';
  if (c.includes('中式')) return '🍜';
  if (c.includes('韓式')) return '🍱';
  if (c.includes('異國')) return '🍔';
  return '🥢';
}

function ratingValid(r) {
  return Number.isFinite(Number(r.rating))
    && r.rating_source
    && r.rating_checked_at;
}

function distanceKm(r) {
  const R = 6371;
  const a = Math.PI / 180;

  const dLat = (r.lat - NTPU[0]) * a;
  const dLon = (r.lon - NTPU[1]) * a;

  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(NTPU[0] * a) *
    Math.cos(r.lat * a) *
    Math.sin(dLon / 2) ** 2;

  return 2 * R * Math.asin(Math.sqrt(x));
}

function minutes(r) {
  return Math.round(distanceKm(r) / 18 * 60);
}

function render() {
  const q = $('searchInput').value.trim().toLowerCase();
  const limit = Number($('distanceFilter').value);

  visibleRestaurants = allRestaurants.filter(r =>
    (!q || `${r.name} ${r.address || ''}`.toLowerCase().includes(q)) &&
    (activeCategory === '全部' || r.category === activeCategory) &&
    (minRating === 0 || (ratingValid(r) && Number(r.rating) >= minRating)) &&
    (activePrice === '全部' || r.price === activePrice) &&
    (limit === 999 || minutes(r) <= limit)
  );

  markerLayer.clearLayers();

  visibleRestaurants.forEach(r => {
    if (!Number.isFinite(+r.lat) || !Number.isFinite(+r.lon)) return;

    const icon = L.divIcon({
      className: '',
      html: `<div class="food-marker"><span>${emoji(r)}</span></div>`,
      iconSize: [42, 48],
      iconAnchor: [12, 40]
    });

    L.marker([+r.lat, +r.lon], { icon })
      .bindTooltip(esc(r.name))
      .on('click', () => showDetail(r.id))
      .addTo(markerLayer);
  });

  $('resultCount').textContent =
    `顯示 ${visibleRestaurants.length} / ${allRestaurants.length} 家餐廳`;

  $('mapCount').textContent = allRestaurants.length;

  renderCards();
  renderStats();
  renderRanking();
}

function renderStats() {
  const rated = allRestaurants.filter(ratingValid);

  const avg = rated.length
    ? (rated.reduce((s, r) => s + Number(r.rating), 0) / rated.length).toFixed(1)
    : '—';

  $('statTotal').textContent = allRestaurants.length;
  $('statRated').textContent = rated.length;
  $('statAverage').textContent = avg;
}

function renderCards() {
  const items = [...visibleRestaurants]
    .sort((a, b) =>
      (ratingValid(b) ? Number(b.rating) : 0) -
      (ratingValid(a) ? Number(a.rating) : 0)
    )
    .slice(0, 6);

  $('recommendCards').innerHTML = items.length
    ? items.map(r => `
      <article class="food-card" data-id="${esc(r.id)}">
        <span class="emoji">${emoji(r)}</span>
        <b>${esc(r.name)}</b>
        <small>
          ${ratingValid(r)
            ? `⭐ ${Number(r.rating).toFixed(1)} · ${esc(r.rating_source)}`
            : '評分尚待核對'}
          · 約 ${minutes(r)} 分鐘
        </small>
      </article>
    `).join('')
    : '<div class="empty-inline">目前沒有符合條件的餐廳。</div>';

  document.querySelectorAll('.food-card').forEach(el =>
    el.addEventListener('click', () => showDetail(el.dataset.id))
  );
}

function renderRanking() {
  const rated = allRestaurants
    .filter(ratingValid)
    .sort((a, b) => Number(b.rating) - Number(a.rating));

  $('rankingList').innerHTML = rated.length
    ? rated.slice(0, 12).map((r, i) => `
      <div class="ranking-item">
        <b>${i + 1}. ${esc(r.name)}</b>
        <span>⭐ ${Number(r.rating).toFixed(1)}</span>
      </div>
    `).join('')
    : '<p class="empty-inline">目前尚無已核對評分的餐廳。</p>';
}

function showDetail(id) {
  const r = allRestaurants.find(x => String(x.id) === String(id));
  if (!r) return;

  selectedId = id;

  const rating = ratingValid(r)
    ? `<strong>★ ${Number(r.rating).toFixed(1)}</strong> / 5　${r.review_count ?? '評論數未提供'} 則評論`
    : '評分尚待核對';

  const mapUrl = r.google_maps_url ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.name + ' ' + (r.address || ''))}`;

  const source = r.rating_source
    ? `${esc(r.rating_source)} · 核對日期：${esc(r.rating_checked_at || '未提供')}`
    : '尚無可追溯評分來源';

  const photo = r.photo_url
    ? `<img src="${esc(r.photo_url)}" alt="${esc(r.name)}" loading="lazy" onerror="this.parentElement.innerHTML='${emoji(r)}'">`
    : emoji(r);

  $('detailCard').innerHTML = `
    <div class="detail-photo">${photo}</div>

    <h2 class="detail-title">${esc(r.name)}</h2>

    <div class="rating-line">${rating}</div>

    <div class="detail-info">${source}</div>

    <div class="meta-pills">
      <span class="pill">${esc(r.category || '類型待確認')}</span>
      <span class="pill">${esc(r.price || '價格待確認')}</span>
      <span class="pill">📍 約 ${minutes(r)} 分鐘（直線估算）</span>
    </div>

    <div class="detail-info">
      📌 ${esc(r.address || '地址尚待核對')}<br>
      📏 距離校區約 ${distanceKm(r).toFixed(1)} 公里
    </div>

    <div class="review-box good">
      <b>👍 正面評價整理</b>
      ${esc(r.positive_summary || '尚未取得足夠且可引用的評論資料。')}
    </div>

    <div class="review-box bad">
      <b>👎 負面評價整理</b>
      ${esc(r.negative_summary || '尚未取得足夠且可引用的評論資料。')}
    </div>

    <div class="review-box ai">
      <b>✨ 推薦理由</b>
      ${esc(r.recommendation_reason || '目前尚無足夠資料產生推薦。')}
    </div>

    <div class="detail-info">
      資料來源：
      <a href="${esc(r.osm_url || 'https://www.openstreetmap.org/')}"
         target="_blank" rel="noopener">
        OpenStreetMap
      </a>
    </div>

    <div class="detail-actions">
      <a href="${esc(mapUrl)}" target="_blank" rel="noopener">查看地圖</a>
      <a href="${esc(mapUrl)}" target="_blank" rel="noopener">📍 導航去這裡</a>
    </div>
  `;
}

async function loadData() {
  try {
    const res = await fetch('restaurants.json');

    if (!res.ok) throw new Error('HTTP ' + res.status);

    const data = await res.json();

    allRestaurants = Array.isArray(data.restaurants)
      ? data.restaurants
      : [];

  } catch (e) {
    allRestaurants = [];

    $('resultCount').textContent =
      '資料載入失敗，請確認 restaurants.json 與網站位於同一資料夾。';
  }

  render();
}

// 料理分類
document.querySelectorAll('.category').forEach(b =>
  b.addEventListener('click', () => {
    document.querySelectorAll('.category')
      .forEach(x => x.classList.remove('active'));

    b.classList.add('active');
    activeCategory = b.dataset.category;
    render();
  })
);

// 評分篩選
document.querySelectorAll('#ratingFilters .chip').forEach(b =>
  b.addEventListener('click', () => {
    document.querySelectorAll('#ratingFilters .chip')
      .forEach(x => x.classList.remove('selected'));

    b.classList.add('selected');
    minRating = Number(b.dataset.rating);
    render();
  })
);

// 價格篩選
document.querySelectorAll('#priceFilters .chip').forEach(b =>
  b.addEventListener('click', () => {
    document.querySelectorAll('#priceFilters .chip')
      .forEach(x => x.classList.remove('selected'));

    b.classList.add('selected');
    activePrice = b.dataset.price;
    render();
  })
);

// 搜尋及距離
$('searchInput').addEventListener('input', render);
$('distanceFilter').addEventListener('change', render);
$('applyFilters').addEventListener('click', render);

// 啟動網站
loadData();
