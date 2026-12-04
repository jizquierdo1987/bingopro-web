(function () {
  const PRESETS = {
    '1v': { label: '1/hoja (A4 Vert.)',      orientacion: 'portrait',  cols: 1, rows: 1, count: 1, mod: 'all' },
    '2v': { label: '2/hoja (Apilados)',      orientacion: 'portrait',  cols: 1, rows: 2, count: 2, mod: 'all' },
    '2h': { label: '2/hoja (Horizontal)',    orientacion: 'landscape', cols: 2, rows: 1, count: 2, mod: 'all' },
    '3v': { label: '3/hoja (Tira Vert.)',    orientacion: 'portrait',  cols: 1, rows: 3, count: 3, mod: 'all' },
    '4v': { label: '4/hoja (2×2 Vert.)',     orientacion: 'portrait',  cols: 2, rows: 2, count: 4, mod: 'all' },
    '4h': { label: '4/hoja (2×2 Horiz.)',    orientacion: 'landscape', cols: 2, rows: 2, count: 4, mod: 'all' },
    '6v': { label: '6/hoja (Tira 1×6 · 90)', orientacion: 'portrait',  cols: 1, rows: 6, count: 6, mod: '90'  },
    '6g': { label: '6/hoja (2×3 Vert.)',     orientacion: 'portrait',  cols: 2, rows: 3, count: 6, mod: 'all' },
    '6h': { label: '6/hoja (3×2 Horiz.)',    orientacion: 'landscape', cols: 3, rows: 2, count: 6, mod: 'all' }
  };

  const DEFAULT_CFG = {
    enabled: true,
    deliveryMode: 'drive_link', // 'drive_link' | 'direct_download' | 'ambos'
    mode: 'full_a4',            // 'full_a4' | 'card_grid'
    preset: '4v',
    orientacion: 'portrait',    // 'portrait' | 'landscape'
    cols: 2,
    rows: 2,
    autoFitSold: false,         // Si true, adapta cols/rows a la cantidad vendida (1..6)
    modalidad: '75',            // '75' | '90'
    areaX: 6,
    areaY: 16,
    areaW: 88,
    areaH: 72,
    gapMm: 4,
    matX: 6,
    matY: 18,
    matW: 88,
    matH: 76,
    showHeaderBingo: true,
    headerColor: '#1d4ed8',
    numSizePt: 14,
    numColor: '#0f172a',
    cellBorderColor: '#cbd5e1',
    showCellBg: true,
    showId: true,
    idX: 84,
    idY: 9,
    idSizePt: 9.5,
    idColor: '#1e293b',
    showBuyerBar: true,
    buyerY: 3,
    showStreamQr: true,
    qrX: 85,
    qrY: 90,
    qrMm: 16,
    streamUrl: 'https://youtube.com/@appnexo',
    noticeText: 'Canta BINGO enviando captura al WhatsApp oficial del organizador.',
    showGuides: true,
    bgFileId: ''
  };

  let state = Object.assign({}, DEFAULT_CFG);
  let bgImageObj = null;
  let pendingBgDataUrl = '';
  let mounted = false;

  // Caché local del diseño Digital A4 (memoria + sessionStorage, TTL 5 min)
  const CACHE_TTL_MS = 5 * 60 * 1000;
  const CACHE_PREFIX = 'da4_cfg_cache_v1_';
  const memConfigCache = new Map();

  function getOrgCacheScope() {
    try {
      return (window.App && window.App.org && window.App.org.codigo)
        ? String(window.App.org.codigo).trim().toUpperCase()
        : 'ORG';
    } catch (e) {
      return 'ORG';
    }
  }

  function makeCacheKey(claveSorteo) {
    return CACHE_PREFIX + getOrgCacheScope() + '_' + String(claveSorteo || 'DEFAULT').trim();
  }

  function getCachedConfig(claveSorteo) {
    const key = makeCacheKey(claveSorteo);
    const now = Date.now();
    const mem = memConfigCache.get(key);
    if (mem && (now - mem.ts) < CACHE_TTL_MS && mem.config) {
      return mem;
    }
    if (mem) memConfigCache.delete(key);

    try {
      const raw = sessionStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.config && (now - Number(parsed.ts || 0)) < CACHE_TTL_MS) {
        memConfigCache.set(key, parsed);
        return parsed;
      }
      sessionStorage.removeItem(key);
    } catch (e) {}
    return null;
  }

  function setCachedConfig(claveSorteo, cfgObj, bgDataUrl) {
    if (!cfgObj) return;
    const key = makeCacheKey(claveSorteo);
    const entry = {
      ts: Date.now(),
      config: Object.assign({}, DEFAULT_CFG, cfgObj),
      bgDataUrl: bgDataUrl || ''
    };
    memConfigCache.set(key, entry);
    try {
      sessionStorage.setItem(key, JSON.stringify(entry));
    } catch (e) {
      // Si sessionStorage excede cuota por imagen grande, conserva solo el caché en memoria
    }
  }

  function clearConfigCache() {
    memConfigCache.clear();
    try {
      for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith(CACHE_PREFIX)) sessionStorage.removeItem(k);
      }
    } catch (e) {}
  }

  const MOCK_75 = [
    [12, 24, 38, 49, 64],
    [5,  19, 41, 55, 71],
    [9,  28, '★', 52, 68],
    [14, 22, 33, 60, 74],
    [3,  30, 44, 47, 62]
  ];

  const MOCK_90 = [
    [4, '', 22, '', 45, 53, '', 71, 88],
    ['', 15, '', 37, '', 58, 64, '', 82],
    [9, '', 29, 31, '', '', 69, 77, '']
  ];

  function getPageMm(cfg) {
    return cfg.orientacion === 'landscape' ? { w: 297, h: 210 } : { w: 210, h: 297 };
  }

  function resolverGridPorCantidad(cant, modalidad, baseCfg) {
    const n = Number(cant) || 1;
    if (modalidad === '90') {
      if (n === 1) return { orientacion: 'portrait', cols: 1, rows: 1 };
      if (n === 2) return { orientacion: 'portrait', cols: 1, rows: 2 };
      if (n === 3) return { orientacion: 'portrait', cols: 1, rows: 3 };
      if (n === 4) return { orientacion: 'portrait', cols: 2, rows: 2 };
      if (n >= 6) return { orientacion: baseCfg.orientacion || 'portrait', cols: baseCfg.orientacion === 'landscape' ? 3 : 1, rows: baseCfg.orientacion === 'landscape' ? 2 : 6 };
    } else {
      if (n === 1) return { orientacion: 'portrait', cols: 1, rows: 1 };
      if (n === 2) return { orientacion: 'landscape', cols: 2, rows: 1 };
      if (n === 3) return { orientacion: 'portrait', cols: 1, rows: 3 };
      if (n === 4) return { orientacion: 'portrait', cols: 2, rows: 2 };
      if (n >= 6) return { orientacion: 'portrait', cols: 2, rows: 3 };
    }
    return { orientacion: baseCfg.orientacion, cols: baseCfg.cols, rows: baseCfg.rows };
  }

  function loadImgFromDataUrl(dataUrl) {
    return new Promise((resolve) => {
      if (!dataUrl) { resolve(null); return; }
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = dataUrl;
    });
  }

  function compressImageFile(file, maxSide = 1400) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Formato de imagen inválido.'));
        img.onload = () => {
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.85));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function drawQrOnCanvas(ctx, text, x, y, size) {
    if (typeof qrcode !== 'function' || !text) return;
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    const cell = size / count;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 2, y - 2, size + 4, size + 4);
    ctx.fillStyle = '#0f172a';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect(x + c * cell, y + r * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
  }

  function buildQrDataUrl(text) {
    if (typeof qrcode !== 'function' || !text) return '';
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    const c = document.createElement('canvas');
    const size = 220;
    const cell = size / count;
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#0f172a';
    for (let r = 0; r < count; r++) {
      for (let col = 0; col < count; col++) {
        if (qr.isDark(r, col)) ctx.fillRect(col * cell, r * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }
    return c.toDataURL('image/png');
  }

  function renderPreview() {
    const canvas = document.getElementById('da4-canvas');
    if (!canvas) return;
    const page = getPageMm(state);
    const scalePx = 2.6;
    canvas.width = Math.round(page.w * scalePx);
    canvas.height = Math.round(page.h * scalePx);
    const ctx = canvas.getContext('2d');
    const mm = (v) => v * scalePx;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (state.mode === 'full_a4' && bgImageObj) {
      ctx.drawImage(bgImageObj, 0, 0, canvas.width, canvas.height);
    }

    const areaX = (state.areaX / 100) * page.w;
    const areaY = (state.areaY / 100) * page.h;
    const areaW = (state.areaW / 100) * page.w;
    const areaH = (state.areaH / 100) * page.h;
    const gap = Number(state.gapMm) || 0;

    const cols = Math.max(1, Math.min(4, parseInt(state.cols, 10) || 1));
    const rows = Math.max(1, Math.min(6, parseInt(state.rows, 10) || 1));
    const cardW = (areaW - gap * (cols - 1)) / cols;
    const cardH = (areaH - gap * (rows - 1)) / rows;

    const badgeInfo = document.getElementById('da4-preview-badge');
    if (badgeInfo) {
      const oriTxt = state.orientacion === 'landscape' ? 'A4 Horiz.' : 'A4 Vert.';
      badgeInfo.textContent = `${cols * rows} cartones (${cols}×${rows}) · ${oriTxt} · ${cardW.toFixed(0)}×${cardH.toFixed(0)} mm`;
    }

    if (state.showGuides) {
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(mm(areaX), mm(areaY), mm(areaW), mm(areaH));
      ctx.restore();
    }

    let cardNum = 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = areaX + c * (cardW + gap);
        const cy = areaY + r * (cardH + gap);

        if (state.mode === 'card_grid') {
          if (bgImageObj) {
            ctx.drawImage(bgImageObj, mm(cx), mm(cy), mm(cardW), mm(cardH));
          } else {
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(mm(cx), mm(cy), mm(cardW), mm(cardH));
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 1;
            ctx.strokeRect(mm(cx), mm(cy), mm(cardW), mm(cardH));
          }
        } else if (state.showGuides) {
          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1;
          ctx.strokeRect(mm(cx), mm(cy), mm(cardW), mm(cardH));
          ctx.restore();
        }

        const mx = cx + (state.matX / 100) * cardW;
        const my = cy + (state.matY / 100) * cardH;
        const mw = (state.matW / 100) * cardW;
        const mh = (state.matH / 100) * cardH;

        const is90 = state.modalidad === '90';
        const gCols = is90 ? 9 : 5;
        const gRows = is90 ? 3 : 5;
        const headerH = (!is90 && state.showHeaderBingo) ? (mh / (gRows + 1)) : 0;
        const gridY = my + headerH;
        const gridH = mh - headerH;
        const cellW = mw / gCols;
        const cellH = gridH / gRows;

        if (!is90 && state.showHeaderBingo) {
          const letters = ['B', 'I', 'N', 'G', 'O'];
          ctx.fillStyle = state.headerColor;
          ctx.fillRect(mm(mx), mm(my), mm(mw), mm(headerH));
          ctx.fillStyle = '#ffffff';
          ctx.font = `900 ${Math.round(mm(headerH * 0.62))}px Inter, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          for (let col = 0; col < 5; col++) {
            ctx.fillText(letters[col], mm(mx + col * cellW + cellW / 2), mm(my + headerH / 2));
          }
        }

        const matrix = is90 ? MOCK_90 : MOCK_75;
        const autoMaxPt = Math.max(8, Math.min(Number(state.numSizePt) || 14, (cellH * 0.72) / 0.3528));
        const fontPx = Math.max(9, Math.round(autoMaxPt * 0.3528 * scalePx));
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (let gr = 0; gr < gRows; gr++) {
          for (let gc = 0; gc < gCols; gc++) {
            const x0 = mx + gc * cellW;
            const y0 = gridY + gr * cellH;
            if (state.showCellBg) {
              ctx.fillStyle = (is90 && matrix[gr][gc] === '') ? 'rgba(241,245,249,0.75)' : 'rgba(255,255,255,0.9)';
              ctx.fillRect(mm(x0), mm(y0), mm(cellW), mm(cellH));
            }
            ctx.strokeStyle = state.cellBorderColor;
            ctx.lineWidth = 1;
            ctx.strokeRect(mm(x0), mm(y0), mm(cellW), mm(cellH));

            const val = matrix[gr][gc];
            if (val !== '') {
              ctx.fillStyle = state.numColor;
              ctx.font = `800 ${fontPx}px Inter, sans-serif`;
              ctx.fillText(String(val), mm(x0 + cellW / 2), mm(y0 + cellH / 2));
            }
          }
        }

        if (state.showId) {
          const idPx = Math.max(8, Math.round((Number(state.idSizePt) || 9.5) * 0.3528 * scalePx));
          ctx.fillStyle = state.idColor;
          ctx.font = `900 ${idPx}px Inter, sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText('#' + String(cardNum).padStart(4, '0'), mm(cx + (state.idX / 100) * cardW), mm(cy + (state.idY / 100) * cardH));
        }

        cardNum++;
      }
    }

    if (state.showBuyerBar) {
      const by = (state.buyerY / 100) * page.h;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(mm(10), mm(by), mm(page.w - 20), mm(8.5));
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.round(mm(3.3))}px Inter, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('JUGADOR: Juan Pérez (Ejemplo)   ·   SORTEO: 19/12/2026 14:00', mm(14), mm(by + 4.3));
    }

    if (state.showStreamQr && state.streamUrl) {
      const qx = (state.qrX / 100) * page.w;
      const qy = (state.qrY / 100) * page.h;
      drawQrOnCanvas(ctx, state.streamUrl, mm(qx), mm(qy), mm(Number(state.qrMm) || 16));
    }

    if (state.noticeText) {
      ctx.fillStyle = '#334155';
      ctx.font = `600 ${Math.round(mm(2.9))}px Inter, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(state.noticeText.substring(0, 95), mm(10), mm(page.h - 4.5));
    }
  }

  function syncInputsFromState() {
    const map = {
      'da4-delivery': state.deliveryMode,
      'da4-mode': state.mode,
      'da4-modalidad': state.modalidad,
      'da4-orient': state.orientacion,
      'da4-cols': state.cols,
      'da4-rows': state.rows,
      'da4-area-x': state.areaX, 'da4-area-y': state.areaY,
      'da4-area-w': state.areaW, 'da4-area-h': state.areaH,
      'da4-gap': state.gapMm,
      'da4-mat-x': state.matX, 'da4-mat-y': state.matY,
      'da4-mat-w': state.matW, 'da4-mat-h': state.matH,
      'da4-num-pt': state.numSizePt, 'da4-num-col': state.numColor,
      'da4-hdr-col': state.headerColor,
      'da4-id-x': state.idX, 'da4-id-y': state.idY,
      'da4-id-pt': state.idSizePt, 'da4-id-col': state.idColor,
      'da4-buyer-y': state.buyerY,
      'da4-qr-x': state.qrX, 'da4-qr-y': state.qrY, 'da4-qr-mm': state.qrMm,
      'da4-stream-url': state.streamUrl, 'da4-notice': state.noticeText
    };
    Object.keys(map).forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = map[id];
    });
    const checks = {
      'da4-autofit': state.autoFitSold,
      'da4-show-hdr': state.showHeaderBingo,
      'da4-show-cellbg': state.showCellBg,
      'da4-show-id': state.showId,
      'da4-show-buyer': state.showBuyerBar,
      'da4-show-qr': state.showStreamQr,
      'da4-show-guides': state.showGuides
    };
    Object.keys(checks).forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(checks[id]);
    });
    document.querySelectorAll('[data-da4-preset]').forEach((btn) => {
      const key = btn.getAttribute('data-da4-preset');
      const active = key === state.preset;
      const isNineOnly = PRESETS[key] && PRESETS[key].mod === '90';
      btn.className = active
        ? 'px-2.5 py-2 rounded-xl text-[11px] font-black bg-indigo-600 text-white shadow-sm'
        : (isNineOnly && state.modalidad === '90'
          ? 'px-2.5 py-2 rounded-xl text-[11px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
          : 'px-2.5 py-2 rounded-xl text-[11px] font-bold bg-slate-100 text-slate-700 hover:bg-slate-200');
    });
    renderPreview();
  }

  function bindControlEvents() {
    const numFields = [
      ['da4-cols', 'cols'], ['da4-rows', 'rows'],
      ['da4-area-x', 'areaX'], ['da4-area-y', 'areaY'],
      ['da4-area-w', 'areaW'], ['da4-area-h', 'areaH'],
      ['da4-gap', 'gapMm'],
      ['da4-mat-x', 'matX'], ['da4-mat-y', 'matY'],
      ['da4-mat-w', 'matW'], ['da4-mat-h', 'matH'],
      ['da4-num-pt', 'numSizePt'],
      ['da4-id-x', 'idX'], ['da4-id-y', 'idY'], ['da4-id-pt', 'idSizePt'],
      ['da4-buyer-y', 'buyerY'],
      ['da4-qr-x', 'qrX'], ['da4-qr-y', 'qrY'], ['da4-qr-mm', 'qrMm']
    ];
    numFields.forEach(([id, key]) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.oninput = () => {
        state[key] = parseFloat(el.value) || 0;
        if (key === 'cols' || key === 'rows') state.preset = 'custom';
        syncInputsFromState();
      };
    });

    const strFields = [
      ['da4-delivery', 'deliveryMode'],
      ['da4-mode', 'mode'], ['da4-orient', 'orientacion'],
      ['da4-num-col', 'numColor'], ['da4-hdr-col', 'headerColor'],
      ['da4-id-col', 'idColor'], ['da4-stream-url', 'streamUrl'],
      ['da4-notice', 'noticeText']
    ];
    strFields.forEach(([id, key]) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.oninput = () => {
        state[key] = el.value;
        if (key === 'orientacion') state.preset = 'custom';
        syncInputsFromState();
      };
    });

    const modEl = document.getElementById('da4-modalidad');
    if (modEl) {
      modEl.onchange = () => {
        state.modalidad = modEl.value;
        // Sugerencia inteligente al cambiar entre 75 y 90 bolas
        if (state.modalidad === '90' && (state.preset === '4v' || state.preset === '4h')) {
          state.preset = '6v';
          state.orientacion = 'portrait';
          state.cols = 1;
          state.rows = 6;
          state.areaY = 10;
          state.areaH = 78;
          state.matY = 18;
          state.matH = 78;
          state.gapMm = 3;
        } else if (state.modalidad === '75' && state.preset === '6v') {
          state.preset = '4v';
          state.orientacion = 'portrait';
          state.cols = 2;
          state.rows = 2;
          state.areaY = 16;
          state.areaH = 72;
          state.gapMm = 4;
        }
        syncInputsFromState();
      };
    }

    const chkFields = [
      ['da4-autofit', 'autoFitSold'],
      ['da4-show-hdr', 'showHeaderBingo'], ['da4-show-cellbg', 'showCellBg'],
      ['da4-show-id', 'showId'], ['da4-show-buyer', 'showBuyerBar'],
      ['da4-show-qr', 'showStreamQr'], ['da4-show-guides', 'showGuides']
    ];
    chkFields.forEach(([id, key]) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.onchange = () => { state[key] = el.checked; renderPreview(); };
    });

    document.querySelectorAll('[data-da4-preset]').forEach((btn) => {
      btn.onclick = () => {
        const key = btn.getAttribute('data-da4-preset');
        const p = PRESETS[key];
        if (!p) return;
        state.preset = key;
        state.orientacion = p.orientacion;
        state.cols = p.cols;
        state.rows = p.rows;
        if (key === '6v') {
          state.areaY = 10;
          state.areaH = 78;
          state.gapMm = 3;
        }
        syncInputsFromState();
      };
    });

    const fileInput = document.getElementById('da4-bg-file');
    if (fileInput) {
      fileInput.onchange = async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        try {
          pendingBgDataUrl = await compressImageFile(f);
          bgImageObj = await loadImgFromDataUrl(pendingBgDataUrl);
          renderPreview();
          if (typeof window.showT === 'function') window.showT('Arte de Canva cargado en vista previa A4');
        } catch (err) {
          if (typeof window.showT === 'function') window.showT(err.message, true);
        }
      };
    }

    const btnClearBg = document.getElementById('da4-clear-bg');
    if (btnClearBg) {
      btnClearBg.onclick = () => {
        pendingBgDataUrl = '';
        bgImageObj = null;
        state.bgFileId = '';
        renderPreview();
      };
    }

    const btnVisualPro = document.getElementById('da4-btn-visual-pro');
if (btnVisualPro) {
  btnVisualPro.onclick = () => {
    if (!window.BingoVisualStudio) {
      if (typeof window.showT === 'function') window.showT('Recarga la página para cargar Fabric.js', true);
      return;
    }
    const page = getPageMm(state);
    const isFull = state.mode === 'full_a4';
    const cols = Math.max(1, parseInt(state.cols, 10) || 1);
    const rows = Math.max(1, parseInt(state.rows, 10) || 1);
    const areaW = (state.areaW / 100) * page.w;
    const areaH = (state.areaH / 100) * page.h;
    const gap = Number(state.gapMm) || 0;
    const wMm = isFull ? page.w : (areaW - gap * (cols - 1)) / cols;
    const hMm = isFull ? page.h : (areaH - gap * (rows - 1)) / rows;

    const guides = isFull
      ? {
          grid: { x: state.areaX / 100, y: state.areaY / 100, w: state.areaW / 100, h: state.areaH / 100 },
          qr: state.showStreamQr ? { mode: 'topleft', x: state.qrX / 100, y: state.qrY / 100, sizeRatio: (Number(state.qrMm) || 16) / page.w } : null
        }
      : {
          grid: { x: state.matX / 100, y: state.matY / 100, w: state.matW / 100, h: state.matH / 100 },
          id: state.showId ? { cx: state.idX / 100, cy: state.idY / 100 } : null
        };

    window.BingoVisualStudio.open({
      title: isFull ? 'Estudio Visual Pro · Flyer A4 Completo' : 'Estudio Visual Pro · 1 Cartón Repetido',
      subtitle: 'Edita textos, premios y logos, y mueve las cajas guía de encuadre',
      widthMm: wMm,
      heightMm: hMm,
      bgDataUrl: pendingBgDataUrl || (bgImageObj ? bgImageObj.src : ''),
      gridLabel: isFull ? 'ZONA DE CARTONES A4' : 'MATRIZ DE NÚMEROS',
      guides: guides,
      storageKey: 'bingoVisualProject_da4_' + state.mode,
      onApply: async (res) => {
        if (isFull) {
          if (res.guides && res.guides.grid) {
            state.areaX = Number((res.guides.grid.x * 100).toFixed(1));
            state.areaY = Number((res.guides.grid.y * 100).toFixed(1));
            state.areaW = Number((res.guides.grid.w * 100).toFixed(1));
            state.areaH = Number((res.guides.grid.h * 100).toFixed(1));
          }
          if (res.guides && res.guides.qr) {
            state.qrX = Number((res.guides.qr.x * 100).toFixed(1));
            state.qrY = Number((res.guides.qr.y * 100).toFixed(1));
            state.qrMm = Math.max(10, Math.round(res.guides.qr.sizeRatio * page.w));
          }
        } else {
          if (res.guides && res.guides.grid) {
            state.matX = Number((res.guides.grid.x * 100).toFixed(1));
            state.matY = Number((res.guides.grid.y * 100).toFixed(1));
            state.matW = Number((res.guides.grid.w * 100).toFixed(1));
            state.matH = Number((res.guides.grid.h * 100).toFixed(1));
          }
          if (res.guides && res.guides.id) {
            state.idX = Number((res.guides.id.cx * 100).toFixed(1));
            state.idY = Number((res.guides.id.cy * 100).toFixed(1));
          }
        }
        pendingBgDataUrl = res.dataUrl;
        bgImageObj = await loadImgFromDataUrl(pendingBgDataUrl);
        syncInputsFromState();
        if (typeof window.showT === 'function') {
          window.showT('✨ Diseño aplicado al Estudio Digital A4. Pulsa Guardar en la Nube para conservarlo.');
        }
      }
    });
  };
}

    const btnTestPdf = document.getElementById('da4-btn-test-pdf');
    if (btnTestPdf) {
      btnTestPdf.onclick = () => {
        const total = Math.max(1, (parseInt(state.cols, 10) || 1) * (parseInt(state.rows, 10) || 1));
        const mockCartones = Array.from({ length: total }, (_, idx) => ({
          id: idx + 1,
          matriz: state.modalidad === '90' ? MOCK_90 : MOCK_75
        }));
        generarPdfDigitalA4(mockCartones, {
          comprador: 'Juan Pérez (Prueba)',
          fechaSorteo: '19/12/2026 14:00',
          configOverride: state,
          bgDataUrlOverride: pendingBgDataUrl || (bgImageObj ? bgImageObj.src : '')
        });
      };
    }

    const btnSave = document.getElementById('da4-btn-save');
    if (btnSave) {
      btnSave.onclick = async () => {
        btnSave.disabled = true;
        btnSave.textContent = 'Guardando en la nube...';
        try {
          const clave = document.getElementById('da4-evento-sel')?.value || 'DEFAULT';
          const res = await window.BingoApi.call('apiGuardarConfigDigitalA4', {
            claveSorteo: clave,
            config: state,
            bgDataUrl: pendingBgDataUrl || ''
          });
          if (res && res.success) {
            if (res.bgFileId) state.bgFileId = res.bgFileId;
            const bgActual = pendingBgDataUrl || (bgImageObj ? bgImageObj.src : '');
            pendingBgDataUrl = '';
            clearConfigCache();
            setCachedConfig(clave, state, bgActual);
            renderScopeBadge(clave, clave === 'DEFAULT' ? 'default' : 'propio');
            if (typeof window.showT === 'function') window.showT(res.message);
          } else {
            if (typeof window.showT === 'function') window.showT(res ? res.message : 'Error al guardar', true);
          }
        } catch (err) {
          if (typeof window.showT === 'function') window.showT('Error de red al guardar diseño A4', true);
        } finally {
          btnSave.disabled = false;
          btnSave.textContent = 'Guardar Diseño Digital A4 en la Nube';
        }
      };
    }
  }

  function renderScopeBadge(claveSorteo, origen) {
    const box = document.getElementById('da4-scope-badge');
    if (!box) return;
    box.classList.remove('hidden');

    if (claveSorteo === 'DEFAULT') {
      box.className = 'rounded-xl px-3 py-2 text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200';
      box.innerHTML = '🌐 Editando <b>Plantilla General</b> (aplica a todos los sorteos sin diseño exclusivo).';
      return;
    }

    if (origen === 'propio') {
      box.className = 'rounded-xl px-3 py-2 text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-200 flex items-center justify-between gap-2';
      box.innerHTML = `
        <span>⚠️ <b>Diseño propio de esta fecha</b> (tiene prioridad sobre Plantilla General).</span>
        <button type="button" id="da4-btn-reset-scope" class="shrink-0 px-2 py-1 rounded-lg bg-white hover:bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-black transition">
          Usar General
        </button>`;
      const btnReset = document.getElementById('da4-btn-reset-scope');
      if (btnReset) {
        btnReset.onclick = async () => {
          if (!confirm(`¿Quitar el diseño exclusivo de "${claveSorteo}" para que herede la Plantilla General?`)) return;
          btnReset.disabled = true;
          btnReset.textContent = '...';
          try {
            const res = await window.BingoApi.call('apiEliminarConfigDigitalA4', claveSorteo);
            if (res && res.success) {
              clearConfigCache();
              if (typeof window.showT === 'function') window.showT(res.message);
              await cargarDesdeNube(claveSorteo);
            } else if (typeof window.showT === 'function') {
              window.showT(res ? res.message : 'No se pudo restablecer', true);
            }
          } catch (e) {
            if (typeof window.showT === 'function') window.showT('Error de conexión al restablecer', true);
          }
        };
      }
      return;
    }

    box.className = 'rounded-xl px-3 py-2 text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200';
    box.innerHTML = '✅ <b>Heredando Plantilla General</b> (si guardas aquí, crearás un diseño exclusivo para esta fecha).';
  }

  async function cargarDesdeNube(claveSorteo = 'DEFAULT') {
    try {
      const r = await window.BingoApi.call('apiCargarConfigDigitalA4', claveSorteo);
      if (r && r.success && r.config) {
        state = Object.assign({}, DEFAULT_CFG, r.config);
        pendingBgDataUrl = '';
        bgImageObj = r.bgDataUrl ? await loadImgFromDataUrl(r.bgDataUrl) : null;
        setCachedConfig(claveSorteo, state, r.bgDataUrl || '');
        renderScopeBadge(claveSorteo, r.origen || (claveSorteo === 'DEFAULT' ? 'default' : 'heredado'));
      } else {
        renderScopeBadge(claveSorteo, claveSorteo === 'DEFAULT' ? 'default' : 'heredado');
      }
      syncInputsFromState();
    } catch (e) {
      renderScopeBadge(claveSorteo, claveSorteo === 'DEFAULT' ? 'default' : 'heredado');
      syncInputsFromState();
    }
  }

  async function cargarEventosEnSelector() {
    const sel = document.getElementById('da4-evento-sel');
    if (!sel) return;
    try {
      const r = await window.BingoApi.call('apiListarFechasAdmin');
      const fechas = Array.isArray(r) ? r : (r && Array.isArray(r.data) ? r.data : []);
      sel.innerHTML = '<option value="DEFAULT">Plantilla General (Todos los sorteos)</option>' +
        fechas.map(f => `<option value="${f}">${f}</option>`).join('');
      sel.onchange = () => cargarDesdeNube(sel.value);
    } catch (e) {}
  }

  function mount(containerId = 'adm-digital-a4') {
    const root = document.getElementById(containerId);
    if (!root) return;
    if (!mounted) {
      root.innerHTML = `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <!-- CONTROLES -->
          <div class="lg:col-span-5 bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-4">
            <div>
              <h3 class="font-black text-slate-800 text-base">Estudio Digital A4 (Canva / WhatsApp)</h3>
              <p class="text-xs text-slate-500">Configura 1 a 6 cartones por hoja A4 (75 bolas o Serie completa de 90 bolas).</p>
            </div>

            <div class="space-y-1.5">
              <label class="text-[11px] font-black uppercase text-slate-500">Aplicar a Sorteo</label>
              <select id="da4-evento-sel" class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold !mb-0">
                <option value="DEFAULT">Plantilla General (Todos los sorteos)</option>
              </select>
              <div id="da4-scope-badge" class="hidden rounded-xl px-3 py-2 text-[11px] font-bold"></div>
            </div>

            <div class="space-y-1.5">
              <label class="text-[11px] font-black uppercase text-slate-500">Entrega al Vender (WhatsApp)</label>
              <select id="da4-delivery" class="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold !mb-0">
                <option value="drive_link">Enlace Google Drive (en mensaje WhatsApp)</option>
                <option value="direct_download">Descarga directa PDF (para adjuntar)</option>
                <option value="ambos">Ambos (Link Drive + Descarga PDF)</option>
              </select>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="text-[11px] font-black uppercase text-slate-500">Modo de Diseño</label>
                <select id="da4-mode" class="w-full h-10 px-2.5 rounded-xl border border-slate-200 text-xs font-bold !mb-0">
                  <option value="full_a4">Fondo A4 Completo (Flyer)</option>
                  <option value="card_grid">1 Cartón Repetido en Grilla</option>
                </select>
              </div>
              <div>
                <label class="text-[11px] font-black uppercase text-slate-500">Modalidad</label>
                <select id="da4-modalidad" class="w-full h-10 px-2.5 rounded-xl border border-slate-200 text-xs font-bold !mb-0">
                  <option value="75">75 Bolas (5×5)</option>
                  <option value="90">90 Bolas (3×9 · Serie 6)</option>
                </select>
              </div>
            </div>

            <div class="space-y-2">
              <label class="text-[11px] font-black uppercase text-slate-500">Distribución rápida A4 (1 a 6 cartones)</label>
              <div class="grid grid-cols-3 gap-1.5">
                ${Object.keys(PRESETS).map(k => `<button type="button" data-da4-preset="${k}">${PRESETS[k].label}</button>`).join('')}
              </div>
              <div class="grid grid-cols-3 gap-2 pt-1">
                <label class="text-[10px] font-bold text-slate-500">Columnas
                  <input id="da4-cols" type="number" min="1" max="4" class="w-full h-9 px-2 rounded-lg border text-center font-black !mb-0">
                </label>
                <label class="text-[10px] font-bold text-slate-500">Filas
                  <input id="da4-rows" type="number" min="1" max="6" class="w-full h-9 px-2 rounded-lg border text-center font-black !mb-0">
                </label>
                <label class="text-[10px] font-bold text-slate-500">Hoja A4
                  <select id="da4-orient" class="w-full h-9 px-2 rounded-lg border text-xs font-bold !mb-0">
                    <option value="portrait">Vertical</option>
                    <option value="landscape">Horizontal</option>
                  </select>
                </label>
              </div>
              <label class="flex items-center gap-2 text-[11px] font-bold text-indigo-700 bg-indigo-50 px-3 py-2 rounded-xl border border-indigo-200 cursor-pointer">
                <input id="da4-autofit" type="checkbox">
                <span>Adaptar grilla automáticamente a la cantidad vendida (1–6 cartones)</span>
              </label>
            </div>

            <div class="space-y-2">
              <button type="button" id="da4-btn-visual-pro" class="w-full h-10 rounded-xl bg-gradient-to-r from-fuchsia-600 to-indigo-600 hover:from-fuchsia-700 hover:to-indigo-700 text-white font-black text-xs flex items-center justify-center gap-2 shadow-md transition">
                <i class="fa-solid fa-wand-magic-sparkles"></i> Abrir Estudio Visual Pro (Tipo Canva)
              </button>
              <div class="flex items-center gap-2">
                <label class="flex-1 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap px-3">
                  <i class="fa-solid fa-image"></i> Subir Arte Canva (PNG/JPG)
                  <input type="file" id="da4-bg-file" accept="image/png,image/jpeg" class="hidden">
                </label>
                <button type="button" id="da4-clear-bg" title="Quitar fondo" class="px-3 h-10 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 text-xs font-bold shrink-0">
                  <i class="fa-solid fa-trash"></i>
                </button>
              </div>
            </div>

            <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
              <p class="text-[11px] font-black uppercase text-indigo-700">1. Zona de cartones en la hoja A4 (%)</p>
              <div class="grid grid-cols-2 gap-2 text-xs">
                <label>Izquierda X <input id="da4-area-x" type="range" min="0" max="40" step="0.5" class="w-full !mb-0"></label>
                <label>Arriba Y <input id="da4-area-y" type="range" min="0" max="60" step="0.5" class="w-full !mb-0"></label>
                <label>Ancho Zona <input id="da4-area-w" type="range" min="30" max="100" step="0.5" class="w-full !mb-0"></label>
                <label>Alto Zona <input id="da4-area-h" type="range" min="25" max="100" step="0.5" class="w-full !mb-0"></label>
                <label class="col-span-2">Separación entre cartones (mm) <input id="da4-gap" type="range" min="0" max="20" step="1" class="w-full !mb-0"></label>
              </div>
            </div>

            <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
              <p class="text-[11px] font-black uppercase text-slate-700">2. Encuadre de números dentro de cada cartón (%)</p>
              <div class="grid grid-cols-2 gap-2 text-xs">
                <label>Matriz X <input id="da4-mat-x" type="range" min="0" max="45" step="0.5" class="w-full !mb-0"></label>
                <label>Matriz Y <input id="da4-mat-y" type="range" min="0" max="55" step="0.5" class="w-full !mb-0"></label>
                <label>Ancho Matriz <input id="da4-mat-w" type="range" min="30" max="100" step="0.5" class="w-full !mb-0"></label>
                <label>Alto Matriz <input id="da4-mat-h" type="range" min="30" max="100" step="0.5" class="w-full !mb-0"></label>
              </div>
              <div class="grid grid-cols-3 gap-2 pt-1">
                <label class="text-[11px] font-bold">Núm (pt) <input id="da4-num-pt" type="number" class="w-full h-9 px-2 rounded-lg border !mb-0"></label>
                <label class="text-[11px] font-bold">Color Núm <input id="da4-num-col" type="color" class="w-full h-9 rounded-lg border !mb-0"></label>
                <label class="text-[11px] font-bold">Color BINGO <input id="da4-hdr-col" type="color" class="w-full h-9 rounded-lg border !mb-0"></label>
              </div>
              <div class="flex flex-wrap gap-3 pt-1 text-xs font-bold">
                <label class="flex items-center gap-1.5"><input id="da4-show-hdr" type="checkbox"> Cabecera BINGO</label>
                <label class="flex items-center gap-1.5"><input id="da4-show-cellbg" type="checkbox"> Fondo blanco celdas</label>
                <label class="flex items-center gap-1.5"><input id="da4-show-id" type="checkbox"> Mostrar #ID</label>
                <label class="flex items-center gap-1.5"><input id="da4-show-guides" type="checkbox"> Guías</label>
              </div>
              <div class="grid grid-cols-3 gap-2">
                <label class="text-[11px] font-bold">ID X% <input id="da4-id-x" type="range" min="5" max="95" class="w-full !mb-0"></label>
                <label class="text-[11px] font-bold">ID Y% <input id="da4-id-y" type="range" min="2" max="95" class="w-full !mb-0"></label>
                <label class="text-[11px] font-bold">ID (pt) <input id="da4-id-pt" type="number" class="w-full h-8 px-2 rounded-lg border !mb-0"></label>
              </div>
              <input id="da4-id-col" type="hidden" value="#1e293b">
            </div>

            <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
              <p class="text-[11px] font-black uppercase text-emerald-700">3. Capa Digital (Jugador, QR Vivo y Aviso)</p>
              <div class="flex gap-4 text-xs font-bold">
                <label class="flex items-center gap-1.5"><input id="da4-show-buyer" type="checkbox"> Barra Jugador</label>
                <label class="flex items-center gap-1.5"><input id="da4-show-qr" type="checkbox"> QR Transmisión</label>
              </div>
              <div class="grid grid-cols-4 gap-2 text-[11px]">
                <label>Barra Y% <input id="da4-buyer-y" type="range" min="0" max="90" class="w-full !mb-0"></label>
                <label>QR X% <input id="da4-qr-x" type="range" min="2" max="90" class="w-full !mb-0"></label>
                <label>QR Y% <input id="da4-qr-y" type="range" min="2" max="90" class="w-full !mb-0"></label>
                <label>QR mm <input id="da4-qr-mm" type="number" min="10" max="40" class="w-full h-8 px-1.5 rounded-lg border !mb-0"></label>
              </div>
              <input id="da4-stream-url" type="text" placeholder="Link YouTube/Facebook Live para QR" class="w-full h-9 px-3 rounded-xl border text-xs !mb-0">
              <input id="da4-notice" type="text" placeholder="Aviso inferior (WhatsApp para cantar BINGO)" class="w-full h-9 px-3 rounded-xl border text-xs !mb-0">
            </div>

            <div class="flex flex-col gap-2 pt-1">
              <button type="button" id="da4-btn-test-pdf" class="w-full h-11 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-black text-xs">
                Descargar PDF A4 de Prueba (Sin vender)
              </button>
              <button type="button" id="da4-btn-save" class="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs">
                Guardar Diseño Digital A4 en la Nube
              </button>
            </div>
          </div>

          <!-- VISTA PREVIA A4 EN VIVO (FIJA EN PANTALLA AL HACER SCROLL) -->
          <div class="lg:col-span-7 lg:sticky lg:top-4 self-start bg-slate-900 rounded-3xl p-4 flex flex-col items-center">
            <div class="w-full flex flex-wrap items-center justify-between gap-2 text-white/80 text-xs font-bold mb-3">
              <span>Vista Previa Real · Hoja A4</span>
              <span id="da4-preview-badge" class="px-2.5 py-1 rounded-lg bg-white/10 text-emerald-300">Exactitud milimétrica</span>
            </div>
            <div class="w-full flex justify-center items-center">
              <canvas id="da4-canvas" class="max-w-full max-h-[78vh] w-auto h-auto rounded-lg shadow-2xl border border-white/20 bg-white"></canvas>
            </div>
          </div>
        </div>
      `;
      mounted = true;
      bindControlEvents();
    }
    cargarEventosEnSelector();
    cargarDesdeNube('DEFAULT');
  }

  function drawVectorStarPdf(doc, cx, cy, outerR, colorHex) {
  const innerR = outerR * 0.42;
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push([cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]);
  }
  const segs = [];
  for (let i = 1; i < pts.length; i++) {
    segs.push([pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]);
  }
  doc.setFillColor(colorHex || '#1d4ed8');
  doc.lines(segs, pts[0][0], pts[0][1], [1, 1], 'F', true);
}

  async function generarPdfDigitalA4(cartones, meta = {}) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      throw new Error('Falta la librería jsPDF.');
    }
    let cfg = meta.configOverride ? Object.assign({}, DEFAULT_CFG, meta.configOverride) : null;
    let bgDataUrl = meta.bgDataUrlOverride || '';

    if (!cfg) {
      const claveLookup = meta.fechaSorteo || 'DEFAULT';
      const cached = !meta.forceRefresh ? getCachedConfig(claveLookup) : null;
      if (cached && cached.config) {
        cfg = Object.assign({}, DEFAULT_CFG, cached.config);
        bgDataUrl = cached.bgDataUrl || '';
      } else {
        const r = await window.BingoApi.call('apiCargarConfigDigitalA4', claveLookup);
        if (!r || !r.success || !r.config) return false;
        cfg = Object.assign({}, DEFAULT_CFG, r.config);
        bgDataUrl = r.bgDataUrl || '';
        setCachedConfig(claveLookup, cfg, bgDataUrl);
      }
    }

    const detect90 = cartones.some(c => c.matriz && c.matriz.length === 3);
    const modReal = detect90 ? '90' : (cfg.modalidad || '75');
    if (cfg.autoFitSold && !meta.configOverride && cartones.length > 0 && cartones.length <= 6) {
      const fit = resolverGridPorCantidad(cartones.length, modReal, cfg);
      cfg.orientacion = fit.orientacion;
      cfg.cols = fit.cols;
      cfg.rows = fit.rows;
    }

    const page = getPageMm(cfg);
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: cfg.orientacion, unit: 'mm', format: 'a4', compress: true });
    const cols = Math.max(1, parseInt(cfg.cols, 10) || 1);
    const rows = Math.max(1, parseInt(cfg.rows, 10) || 1);
    const perPage = cols * rows;
    const qrDataUrl = (cfg.showStreamQr && (meta.streamUrl || cfg.streamUrl))
      ? buildQrDataUrl(meta.streamUrl || cfg.streamUrl) : '';

    const areaX = (cfg.areaX / 100) * page.w;
    const areaY = (cfg.areaY / 100) * page.h;
    const areaW = (cfg.areaW / 100) * page.w;
    const areaH = (cfg.areaH / 100) * page.h;
    const gap = Number(cfg.gapMm) || 0;
    const cardW = (areaW - gap * (cols - 1)) / cols;
    const cardH = (areaH - gap * (rows - 1)) / rows;
    const imgType = bgDataUrl.includes('image/png') ? 'PNG' : 'JPEG';

    for (let start = 0; start < cartones.length; start += perPage) {
      if (start > 0) doc.addPage('a4', cfg.orientacion);
      if (cfg.mode === 'full_a4' && bgDataUrl) {
        doc.addImage(bgDataUrl, imgType, 0, 0, page.w, page.h, 'DA4_BG', 'FAST');
      }

      const slice = cartones.slice(start, start + perPage);
      slice.forEach((carton, i) => {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const cx = areaX + c * (cardW + gap);
        const cy = areaY + r * (cardH + gap);

        if (cfg.mode === 'card_grid' && bgDataUrl) {
          doc.addImage(bgDataUrl, imgType, cx, cy, cardW, cardH, 'DA4_CARD', 'FAST');
        }

        const mx = cx + (cfg.matX / 100) * cardW;
        const my = cy + (cfg.matY / 100) * cardH;
        const mw = (cfg.matW / 100) * cardW;
        const mh = (cfg.matH / 100) * cardH;

        const is90 = modReal === '90' || (carton.matriz && carton.matriz.length === 3);
        const gCols = is90 ? 9 : 5;
        const gRows = is90 ? 3 : 5;
        const headerH = (!is90 && cfg.showHeaderBingo) ? (mh / (gRows + 1)) : 0;
        const gridY = my + headerH;
        const gridH = mh - headerH;
        const cellW = mw / gCols;
        const cellH = gridH / gRows;

        const autoMaxPt = Math.max(8, Math.min(Number(cfg.numSizePt) || 14, (cellH * 0.72) / 0.3528));

        if (!is90 && cfg.showHeaderBingo) {
          doc.setFillColor(cfg.headerColor);
          doc.rect(mx, my, mw, headerH, 'F');
          doc.setTextColor('#ffffff');
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(Math.max(9, autoMaxPt));
          ['B', 'I', 'N', 'G', 'O'].forEach((ltr, col) => {
            doc.text(ltr, mx + col * cellW + cellW / 2, my + headerH * 0.68, { align: 'center' });
          });
        }

        doc.setDrawColor(cfg.cellBorderColor);
        doc.setLineWidth(0.32);
        for (let gr = 0; gr < gRows; gr++) {
          for (let gc = 0; gc < gCols; gc++) {
            const x0 = mx + gc * cellW;
            const y0 = gridY + gr * cellH;
            const val = carton.matriz && carton.matriz[gr] ? carton.matriz[gr][gc] : '';
            const vacia = (val === '' || val === null || val === undefined);

            if (cfg.showCellBg) {
              doc.setFillColor(is90 && vacia ? '#f1f5f9' : '#ffffff');
              doc.rect(x0, y0, cellW, cellH, 'FD');
            } else {
              doc.rect(x0, y0, cellW, cellH, 'S');
            }
            if (!vacia) {
              const strVal = String(val).trim();
              if (strVal === '★' || strVal === '*' || (!is90 && gr === 2 && gc === 2 && strVal.toUpperCase() === 'FREE')) {
                drawVectorStarPdf(doc, x0 + cellW / 2, y0 + cellH / 2, Math.min(cellW, cellH) * 0.34, cfg.headerColor || '#1d4ed8');
              } else {
                doc.setTextColor(cfg.numColor);
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(autoMaxPt);
                doc.text(strVal, x0 + cellW / 2, y0 + cellH * 0.64, { align: 'center' });
              }
            }
          }
        }

        if (cfg.showId) {
          doc.setTextColor(cfg.idColor);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(Number(cfg.idSizePt) || 9.5);
          doc.text('#' + String(carton.id).padStart(4, '0'), cx + (cfg.idX / 100) * cardW, cy + (cfg.idY / 100) * cardH, { align: 'center' });
        }
      });

      if (cfg.showBuyerBar) {
        const by = (cfg.buyerY / 100) * page.h;
        doc.setFillColor('#0f172a');
        doc.rect(10, by, page.w - 20, 8.5, 'F');
        doc.setTextColor('#ffffff');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.2);
        const line = `JUGADOR: ${meta.comprador || 'Cliente'}   ·   SORTEO: ${meta.fechaSorteo || ''}`;
        doc.text(line, 14, by + 5.7);
      }

      if (qrDataUrl) {
        const qx = (cfg.qrX / 100) * page.w;
        const qy = (cfg.qrY / 100) * page.h;
        const qSize = Number(cfg.qrMm) || 16;
        doc.addImage(qrDataUrl, 'PNG', qx, qy, qSize, qSize);
      }

      if (cfg.noticeText) {
        doc.setTextColor('#334155');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.text(cfg.noticeText, 10, page.h - 4.5);
      }
    }

    const nombreArchivo = meta.fileName || `BingoPro_A4_${String(meta.comprador || 'Cartones').replace(/\s+/g, '_')}.pdf`;
    const mode = cfg.deliveryMode || 'drive_link';

    if (!meta.returnResult) {
      doc.save(nombreArchivo);
      return true;
    }

    if (mode === 'direct_download' || mode === 'ambos') {
      doc.save(nombreArchivo);
    }

    let pdfBase64 = '';
    if (mode === 'drive_link' || mode === 'ambos') {
      const dataUri = doc.output('datauristring');
      pdfBase64 = dataUri.split(',')[1] || '';
    }

    return {
      ok: true,
      deliveryMode: mode,
      pdfBase64: pdfBase64,
      fileName: nombreArchivo
    };
  }

  window.BingoDigitalA4 = {
    mount: mount,
    generarPdfDigitalA4: generarPdfDigitalA4,
    clearCache: clearConfigCache
  };
})();