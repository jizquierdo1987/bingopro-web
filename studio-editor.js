(function () {
  let canvas = null;
  let modalEl = null;
  let currentOpts = null;
  let historyStack = [];
  let historyIdx = -1;
  let isRestoring = false;
  let canvasLogicalW = 500;
  let canvasLogicalH = 700;

  const EXTRA_PROPS = ['isBingoGuide', 'guideRole', 'isBgLayer', 'lockUniScaling'];

  function ensureModal() {
    if (modalEl) return;
    modalEl = document.createElement('div');
    modalEl.id = 'bvs-modal';
    modalEl.className = 'fixed inset-0 z-[120] hidden bg-slate-950/95 text-slate-100 flex-col';
    modalEl.innerHTML = `
      <!-- BARRA SUPERIOR -->
      <div class="h-14 px-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-8 h-8 rounded-xl bg-gradient-to-br from-fuchsia-500 to-indigo-600 flex items-center justify-center text-white text-sm shadow">
            <i class="fa-solid fa-wand-magic-sparkles"></i>
          </div>
          <div class="truncate">
            <div id="bvs-title" class="text-sm font-black text-white truncate">Estudio Visual Pro</div>
            <div id="bvs-subtitle" class="text-[11px] text-slate-400 truncate">Arrastra textos, formas, logos y las cajas de encuadre</div>
          </div>
        </div>

        <div class="flex items-center gap-1.5">
          <button type="button" id="bvs-undo" title="Deshacer (Ctrl+Z)" class="h-9 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold">
            <i class="fa-solid fa-rotate-left"></i>
          </button>
          <button type="button" id="bvs-redo" title="Rehacer" class="h-9 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold">
            <i class="fa-solid fa-rotate-right"></i>
          </button>
          <button type="button" id="bvs-toggle-guides" class="h-9 px-3 rounded-lg bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 text-xs font-bold">
            <i class="fa-solid fa-border-all mr-1"></i> Guías: ON
          </button>
          <button type="button" id="bvs-close" class="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold">
            Cancelar
          </button>
          <button type="button" id="bvs-apply" class="h-9 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black shadow-lg">
            <i class="fa-solid fa-check mr-1"></i> Aplicar al Estudio
          </button>
        </div>
      </div>

      <!-- CUERPO 3 COLUMNAS -->
      <div class="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        <!-- PANEL IZQUIERDO: HERRAMIENTAS -->
        <div class="w-full lg:w-64 bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-800 p-3 overflow-y-auto space-y-4 shrink-0">
          <div>
            <p class="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2">Fondo del Lienzo</p>
            <div class="flex items-center gap-2 mb-2">
              <label class="flex-1 h-9 px-2.5 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-between text-xs font-bold cursor-pointer">
                <span>Color fondo</span>
                <input type="color" id="bvs-bg-color" value="#ffffff" class="!w-6 !h-6 !p-0 !mb-0 border-0 rounded cursor-pointer">
              </label>
            </div>
            <label class="w-full h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer mb-1.5">
              <i class="fa-solid fa-image"></i> Subir Fondo Canva
              <input type="file" id="bvs-bg-upload" accept="image/png,image/jpeg" class="hidden">
            </label>
            <button type="button" id="bvs-clear-canvas" class="w-full h-8 rounded-lg bg-slate-800 hover:bg-red-900/50 text-slate-300 hover:text-red-300 text-[11px] font-bold">
              Limpiar elementos (conservar guías)
            </button>
          </div>

          <div>
            <p class="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2">Agregar Elementos</p>
            <div class="grid grid-cols-2 gap-1.5">
              <button type="button" id="bvs-add-title" class="h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-100">
                <i class="fa-solid fa-heading mr-1 text-sky-400"></i> Título
              </button>
              <button type="button" id="bvs-add-text" class="h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-100">
                <i class="fa-solid fa-font mr-1 text-emerald-400"></i> Texto
              </button>
              <button type="button" id="bvs-add-badge" class="h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-100">
                <i class="fa-solid fa-award mr-1 text-amber-400"></i> Premio
              </button>
              <button type="button" id="bvs-add-rect" class="h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-100">
                <i class="fa-regular fa-square mr-1 text-indigo-400"></i> Recuadro
              </button>
              <button type="button" id="bvs-add-circle" class="h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-100">
                <i class="fa-regular fa-circle mr-1 text-pink-400"></i> Círculo
              </button>
              <label class="h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-100 flex items-center justify-center gap-1 cursor-pointer">
                <i class="fa-solid fa-upload text-fuchsia-400"></i> Logo/Img
                <input type="file" id="bvs-img-upload" accept="image/png,image/jpeg,image/webp" class="hidden">
              </label>
            </div>
          </div>

          <div>
            <p class="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2">Inicio Rápido (Base Editable)</p>
            <div class="space-y-1.5">
              <button type="button" data-bvs-tpl="classic_gold" class="w-full h-8 px-2.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25 text-left text-[11px] font-bold">
                🏆 Clásico Dorado (Título + Premios)
              </button>
              <button type="button" data-bvs-tpl="royal_blue" class="w-full h-8 px-2.5 rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-300 hover:bg-blue-500/25 text-left text-[11px] font-bold">
                🎱 Azul Corporativo Moderno
              </button>
              <button type="button" data-bvs-tpl="emerald_school" class="w-full h-8 px-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25 text-left text-[11px] font-bold">
                🏫 Escolar / Benéfico Limpio
              </button>
            </div>
          </div>

          <div class="p-2.5 rounded-xl bg-slate-800/70 border border-slate-700 text-[10px] text-slate-300 space-y-1">
            <p class="font-black text-indigo-300 uppercase">Cajas Guía (No se imprimen)</p>
            <p>• <span class="text-indigo-300 font-bold">Azul punteada:</span> zona de números / cartones.</p>
            <p>• <span class="text-amber-300 font-bold">Ámbar #0001:</span> posición del número de cartón.</p>
            <p>• <span class="text-emerald-300 font-bold">Verde QR:</span> ubicación exacta del código QR.</p>
          </div>
        </div>

        <!-- LIENZO CENTRAL -->
        <div class="flex-1 bg-slate-950 flex items-center justify-center p-4 overflow-auto">
          <div class="rounded-xl shadow-2xl ring-1 ring-white/15 overflow-hidden bg-white">
            <canvas id="bvs-canvas"></canvas>
          </div>
        </div>

        <!-- PANEL DERECHO: PROPIEDADES DEL ELEMENTO SELECCIONADO -->
        <div class="w-full lg:w-64 bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-800 p-3 overflow-y-auto space-y-3 shrink-0">
          <p class="text-[10px] font-black uppercase tracking-wider text-slate-400">Propiedades de Selección</p>
          <div id="bvs-no-sel" class="text-xs text-slate-500 bg-slate-800/40 rounded-xl p-3">
            Haz clic en cualquier texto, forma, logo o caja guía del lienzo para editar sus colores, tamaño o posición.
          </div>

          <div id="bvs-props" class="hidden space-y-3">
            <div id="bvs-sel-badge" class="text-[11px] font-black text-indigo-300 bg-indigo-500/15 border border-indigo-500/30 rounded-lg px-2.5 py-1.5">
              Objeto seleccionado
            </div>

            <div id="bvs-design-props" class="space-y-2.5">
              <div class="grid grid-cols-2 gap-2">
                <label class="text-[10px] font-bold text-slate-400">Relleno
                  <input type="color" id="bvs-p-fill" class="w-full !h-8 !p-0.5 !mb-0 mt-1 rounded bg-slate-800 border border-slate-700 cursor-pointer">
                </label>
                <label class="text-[10px] font-bold text-slate-400">Borde
                  <input type="color" id="bvs-p-stroke" class="w-full !h-8 !p-0.5 !mb-0 mt-1 rounded bg-slate-800 border border-slate-700 cursor-pointer">
                </label>
              </div>

              <div class="grid grid-cols-2 gap-2">
                <label class="text-[10px] font-bold text-slate-400">Grosor borde
                  <input type="number" id="bvs-p-strokew" min="0" max="20" value="0" class="w-full !h-8 !mb-0 mt-1 px-2 text-xs rounded bg-slate-800 border border-slate-700 text-white">
                </label>
                <label class="text-[10px] font-bold text-slate-400">Opacidad
                  <input type="range" id="bvs-p-opacity" min="0.1" max="1" step="0.05" value="1" class="w-full !mb-0 mt-2">
                </label>
              </div>

              <div id="bvs-text-props" class="hidden space-y-2 pt-1 border-t border-slate-800">
                <label class="block text-[10px] font-bold text-slate-400">Tipografía
                  <select id="bvs-p-font" class="w-full !h-8 !mb-0 mt-1 px-2 text-xs rounded bg-slate-800 border border-slate-700 text-white">
                    <option value="Inter, Arial, sans-serif">Inter / Moderna</option>
                    <option value="Impact, Arial Black, sans-serif">Impact (Cartel)</option>
                    <option value="Georgia, serif">Georgia (Elegante)</option>
                    <option value="Trebuchet MS, sans-serif">Trebuchet</option>
                    <option value="Courier New, monospace">Monospace</option>
                  </select>
                </label>
                <div class="grid grid-cols-2 gap-2">
                  <label class="text-[10px] font-bold text-slate-400">Tamaño
                    <input type="number" id="bvs-p-fontsize" min="8" max="140" value="24" class="w-full !h-8 !mb-0 mt-1 px-2 text-xs rounded bg-slate-800 border border-slate-700 text-white">
                  </label>
                  <label class="text-[10px] font-bold text-slate-400">Peso
                    <select id="bvs-p-weight" class="w-full !h-8 !mb-0 mt-1 px-2 text-xs rounded bg-slate-800 border border-slate-700 text-white">
                      <option value="900">Extra Negrita</option>
                      <option value="700">Negrita</option>
                      <option value="400">Normal</option>
                    </select>
                  </label>
                </div>
              </div>

              <div class="pt-2 border-t border-slate-800 space-y-1.5">
                <p class="text-[10px] font-bold text-slate-400 uppercase">Capas y Acciones</p>
                <div class="grid grid-cols-2 gap-1.5">
                  <button type="button" id="bvs-layer-up" class="h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold">↑ Subir</button>
                  <button type="button" id="bvs-layer-down" class="h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold">↓ Bajar</button>
                  <button type="button" id="bvs-center-x" class="h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold">↔ Centrar</button>
                  <button type="button" id="bvs-dup" class="h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold">⧉ Duplicar</button>
                </div>
                <button type="button" id="bvs-del" class="w-full h-8 rounded-lg bg-red-600/20 hover:bg-red-600/35 border border-red-500/30 text-red-300 text-[11px] font-black">
                  <i class="fa-solid fa-trash mr-1"></i> Eliminar objeto
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modalEl);
    bindStaticEvents();
  }

  function keepGuidesOnTop() {
    if (!canvas) return;
    canvas.getObjects().forEach((o) => {
      if (o.isBgLayer) o.sendToBack();
    });
    canvas.getObjects().forEach((o) => {
      if (o.isBingoGuide) o.bringToFront();
    });
  }

  function pushHistory() {
    if (!canvas || isRestoring) return;
    const snap = JSON.stringify(canvas.toJSON(EXTRA_PROPS));
    if (historyIdx >= 0 && historyStack[historyIdx] === snap) return;
    historyStack = historyStack.slice(0, historyIdx + 1);
    historyStack.push(snap);
    if (historyStack.length > 22) historyStack.shift();
    historyIdx = historyStack.length - 1;
  }

  function restoreHistoryAt(idx) {
    if (!canvas || idx < 0 || idx >= historyStack.length) return;
    isRestoring = true;
    historyIdx = idx;
    canvas.loadFromJSON(historyStack[idx], () => {
      keepGuidesOnTop();
      canvas.renderAll();
      isRestoring = false;
      updatePropsPanel();
    });
  }

  function createGuideBox(role, label, rectOpts, colorHex) {
    const w = Math.max(24, rectOpts.width);
    const h = Math.max(20, rectOpts.height);
    const box = new fabric.Rect({
      width: w,
      height: h,
      fill: colorHex + '22',
      stroke: colorHex,
      strokeWidth: 2,
      strokeDashArray: [6, 4],
      rx: 6,
      ry: 6,
      originX: 'center',
      originY: 'center'
    });
    const txt = new fabric.Text(label, {
      fontSize: Math.max(10, Math.min(14, h * 0.34)),
      fontFamily: 'Inter, Arial, sans-serif',
      fontWeight: 'bold',
      fill: colorHex,
      backgroundColor: '#ffffffdd',
      originX: 'center',
      originY: 'center'
    });
    const grp = new fabric.Group([box, txt], {
      left: rectOpts.left,
      top: rectOpts.top,
      originX: 'left',
      originY: 'top',
      isBingoGuide: true,
      guideRole: role,
      hasRotatingPoint: false,
      lockRotation: true,
      cornerColor: colorHex,
      borderColor: colorHex,
      transparentCorners: false,
      cornerSize: 9
    });
    if (role === 'qr') {
      grp.lockUniScaling = true;
    }
    return grp;
  }

  function addGuidesFromOpts(opts) {
    const g = opts.guides || {};
    if (g.grid) {
      canvas.add(createGuideBox('grid', opts.gridLabel || 'ZONA MATRIZ / CARTONES', {
        left: g.grid.x * canvasLogicalW,
        top: g.grid.y * canvasLogicalH,
        width: g.grid.w * canvasLogicalW,
        height: g.grid.h * canvasLogicalH
      }, '#4f46e5'));
    }
    if (g.id) {
      const iw = Math.max(58, canvasLogicalW * 0.16);
      const ih = Math.max(24, canvasLogicalH * 0.045);
      canvas.add(createGuideBox('id', '#0001 ID', {
        left: g.id.cx * canvasLogicalW - iw / 2,
        top: g.id.cy * canvasLogicalH - ih / 2,
        width: iw,
        height: ih
      }, '#d97706'));
    }
    if (g.qr) {
      const qs = Math.max(42, (g.qr.sizeRatio || 0.16) * canvasLogicalW);
      const left = g.qr.mode === 'topleft'
        ? g.qr.x * canvasLogicalW
        : g.qr.cx * canvasLogicalW - qs / 2;
      const top = g.qr.mode === 'topleft'
        ? g.qr.y * canvasLogicalH
        : g.qr.cy * canvasLogicalH - qs / 2;
      canvas.add(createGuideBox('qr', 'QR', {
        left, top, width: qs, height: qs
      }, '#059669'));
    }
    keepGuidesOnTop();
  }

  function setBackgroundImageDataUrl(dataUrl) {
    if (!canvas || !dataUrl) return;
    // Remover imagen de fondo previa
    canvas.getObjects().filter(o => o.isBgLayer).forEach(o => canvas.remove(o));
    fabric.Image.fromURL(dataUrl, (img) => {
      if (!img) return;
      img.set({
        left: 0,
        top: 0,
        originX: 'left',
        originY: 'top',
        scaleX: canvasLogicalW / img.width,
        scaleY: canvasLogicalH / img.height,
        selectable: false,
        evented: false,
        isBgLayer: true
      });
      canvas.add(img);
      img.sendToBack();
      keepGuidesOnTop();
      canvas.renderAll();
      pushHistory();
    }, { crossOrigin: 'anonymous' });
  }

  function applyStarterTemplate(tplKey) {
    if (!canvas) return;
    // Eliminar solo elementos decorativos previos (deja las cajas guía)
    canvas.getObjects().filter(o => !o.isBingoGuide).forEach(o => canvas.remove(o));

    const W = canvasLogicalW;
    const H = canvasLogicalH;
    const themes = {
      classic_gold: { bg: '#fffbeb', hdr: '#b45309', accent: '#f59e0b', pill: '#dc2626', title: 'GRAN BINGO FAMILIAR' },
      royal_blue:   { bg: '#eff6ff', hdr: '#1e3a8a', accent: '#2563eb', pill: '#0284c7', title: 'BINGO PRO OFICIAL' },
      emerald_school:{ bg: '#ecfdf5', hdr: '#065f46', accent: '#10b981', pill: '#059669', title: 'BINGO BENÉFICO ESCOLAR' }
    };
    const t = themes[tplKey] || themes.classic_gold;

    canvas.setBackgroundColor(t.bg, () => {});
    const bgColorEl = document.getElementById('bvs-bg-color');
    if (bgColorEl) bgColorEl.value = t.bg;

    // Marco decorativo exterior
    canvas.add(new fabric.Rect({
      left: W * 0.025,
      top: H * 0.02,
      width: W * 0.95,
      height: H * 0.96,
      fill: 'transparent',
      stroke: t.accent,
      strokeWidth: 4,
      rx: 14,
      ry: 14
    }));

    // Banner superior
    canvas.add(new fabric.Rect({
      left: W * 0.05,
      top: H * 0.04,
      width: W * 0.9,
      height: H * 0.13,
      fill: t.hdr,
      rx: 12,
      ry: 12
    }));

    // Título editable
    canvas.add(new fabric.IText(t.title, {
      left: W * 0.5,
      top: H * 0.085,
      originX: 'center',
      originY: 'center',
      fontSize: Math.round(W * 0.062),
      fontFamily: 'Impact, Arial Black, sans-serif',
      fontWeight: '900',
      fill: '#ffffff',
      textAlign: 'center'
    }));

    // Subtítulo fecha / hora
    canvas.add(new fabric.IText('Sábado 19:00 · Transmisión en Vivo', {
      left: W * 0.5,
      top: H * 0.138,
      originX: 'center',
      originY: 'center',
      fontSize: Math.round(W * 0.032),
      fontFamily: 'Inter, Arial, sans-serif',
      fontWeight: '700',
      fill: '#fef3c7',
      textAlign: 'center'
    }));

    // 3 insignias de premios en la parte inferior
    const prizes = ['1er JUEGO\n$200', '2do JUEGO\n$500', 'LLENO\n$1,000'];
    const pW = W * 0.27;
    const pH = H * 0.08;
    const gap = W * 0.035;
    const startX = (W - (pW * 3 + gap * 2)) / 2;
    const pY = H * 0.87;

    prizes.forEach((txt, i) => {
      const rx = startX + i * (pW + gap);
      canvas.add(new fabric.Rect({
        left: rx,
        top: pY,
        width: pW,
        height: pH,
        fill: i === 2 ? t.hdr : t.pill,
        rx: 10,
        ry: 10
      }));
      canvas.add(new fabric.IText(txt, {
        left: rx + pW / 2,
        top: pY + pH / 2,
        originX: 'center',
        originY: 'center',
        fontSize: Math.round(W * 0.029),
        fontFamily: 'Inter, Arial, sans-serif',
        fontWeight: '900',
        fill: '#ffffff',
        textAlign: 'center',
        lineHeight: 1.1
      }));
    });

    keepGuidesOnTop();
    canvas.renderAll();
    pushHistory();
  }

  function updatePropsPanel() {
    const noSel = document.getElementById('bvs-no-sel');
    const props = document.getElementById('bvs-props');
    const designProps = document.getElementById('bvs-design-props');
    const textProps = document.getElementById('bvs-text-props');
    const badge = document.getElementById('bvs-sel-badge');
    if (!canvas || !noSel || !props) return;

    const obj = canvas.getActiveObject();
    if (!obj) {
      noSel.classList.remove('hidden');
      props.classList.add('hidden');
      return;
    }

    noSel.classList.add('hidden');
    props.classList.remove('hidden');

    if (obj.isBingoGuide) {
      const names = { grid: 'Caja Guía: Zona Matriz / Cartones', id: 'Caja Guía: Posición #ID', qr: 'Caja Guía: Ubicación QR' };
      badge.textContent = names[obj.guideRole] || 'Caja Guía';
      designProps.classList.add('hidden');
      return;
    }

    designProps.classList.remove('hidden');
    const isText = obj.type === 'i-text' || obj.type === 'text' || obj.type === 'textbox';
    badge.textContent = isText ? 'Texto (doble clic para editar)' : (obj.type === 'image' ? 'Imagen / Logo' : 'Forma');

    const fillEl = document.getElementById('bvs-p-fill');
    const strokeEl = document.getElementById('bvs-p-stroke');
    const strokeWEl = document.getElementById('bvs-p-strokew');
    const opEl = document.getElementById('bvs-p-opacity');

    if (fillEl && typeof obj.fill === 'string' && obj.fill.startsWith('#')) fillEl.value = obj.fill.slice(0, 7);
    if (strokeEl && typeof obj.stroke === 'string' && obj.stroke.startsWith('#')) strokeEl.value = obj.stroke.slice(0, 7);
    if (strokeWEl) strokeWEl.value = obj.strokeWidth || 0;
    if (opEl) opEl.value = obj.opacity !== undefined ? obj.opacity : 1;

    if (isText) {
      textProps.classList.remove('hidden');
      document.getElementById('bvs-p-font').value = obj.fontFamily || 'Inter, Arial, sans-serif';
      document.getElementById('bvs-p-fontsize').value = Math.round(obj.fontSize || 24);
      document.getElementById('bvs-p-weight').value = String(obj.fontWeight || '700');
    } else {
      textProps.classList.add('hidden');
    }
  }

  function extractGuideRatios() {
    const out = {};
    canvas.getObjects().forEach((o) => {
      if (!o.isBingoGuide) return;
      const w = o.getScaledWidth();
      const h = o.getScaledHeight();
      const x = o.left;
      const y = o.top;
      if (o.guideRole === 'grid') {
        out.grid = {
          x: Math.max(0, Math.min(0.95, x / canvasLogicalW)),
          y: Math.max(0, Math.min(0.95, y / canvasLogicalH)),
          w: Math.max(0.15, Math.min(1, w / canvasLogicalW)),
          h: Math.max(0.15, Math.min(1, h / canvasLogicalH))
        };
      } else if (o.guideRole === 'id') {
        out.id = {
          cx: Math.max(0.02, Math.min(0.98, (x + w / 2) / canvasLogicalW)),
          cy: Math.max(0.02, Math.min(0.98, (y + h / 2) / canvasLogicalH))
        };
      } else if (o.guideRole === 'qr') {
        out.qr = {
          x: Math.max(0, Math.min(0.95, x / canvasLogicalW)),
          y: Math.max(0, Math.min(0.95, y / canvasLogicalH)),
          cx: Math.max(0.04, Math.min(0.96, (x + w / 2) / canvasLogicalW)),
          cy: Math.max(0.04, Math.min(0.96, (y + h / 2) / canvasLogicalH)),
          sizeRatio: w / canvasLogicalW
        };
      }
    });
    return out;
  }

  function bindStaticEvents() {
    document.getElementById('bvs-close').onclick = close;
    document.getElementById('bvs-undo').onclick = () => restoreHistoryAt(historyIdx - 1);
    document.getElementById('bvs-redo').onclick = () => restoreHistoryAt(historyIdx + 1);

    let guidesVisible = true;
    document.getElementById('bvs-toggle-guides').onclick = (e) => {
      guidesVisible = !guidesVisible;
      e.currentTarget.innerHTML = `<i class="fa-solid fa-border-all mr-1"></i> Guías: ${guidesVisible ? 'ON' : 'OFF'}`;
      if (!canvas) return;
      canvas.getObjects().forEach((o) => {
        if (o.isBingoGuide) {
          o.visible = guidesVisible;
          o.selectable = guidesVisible;
          o.evented = guidesVisible;
        }
      });
      canvas.discardActiveObject();
      canvas.renderAll();
    };

    document.getElementById('bvs-bg-color').oninput = (e) => {
      if (!canvas) return;
      canvas.setBackgroundColor(e.target.value, () => canvas.renderAll());
      pushHistory();
    };

    document.getElementById('bvs-bg-upload').onchange = (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => setBackgroundImageDataUrl(r.result);
      r.readAsDataURL(f);
      e.target.value = '';
    };

    document.getElementById('bvs-clear-canvas').onclick = () => {
      if (!canvas) return;
      canvas.getObjects().filter(o => !o.isBingoGuide).forEach(o => canvas.remove(o));
      canvas.setBackgroundColor('#ffffff', () => canvas.renderAll());
      pushHistory();
    };

    document.getElementById('bvs-add-title').onclick = () => {
      const t = new fabric.IText('GRAN BINGO', {
        left: canvasLogicalW * 0.5,
        top: canvasLogicalH * 0.1,
        originX: 'center',
        fontSize: Math.round(canvasLogicalW * 0.075),
        fontFamily: 'Impact, Arial Black, sans-serif',
        fontWeight: '900',
        fill: '#1e3a8a',
        textAlign: 'center'
      });
      canvas.add(t);
      keepGuidesOnTop();
      canvas.setActiveObject(t);
      canvas.renderAll();
      pushHistory();
    };

    document.getElementById('bvs-add-text').onclick = () => {
      const t = new fabric.IText('Escribe tu texto aquí', {
        left: canvasLogicalW * 0.5,
        top: canvasLogicalH * 0.2,
        originX: 'center',
        fontSize: Math.round(canvasLogicalW * 0.04),
        fontFamily: 'Inter, Arial, sans-serif',
        fontWeight: '700',
        fill: '#0f172a',
        textAlign: 'center'
      });
      canvas.add(t);
      keepGuidesOnTop();
      canvas.setActiveObject(t);
      canvas.renderAll();
      pushHistory();
    };

    document.getElementById('bvs-add-badge').onclick = () => {
      const rect = new fabric.Rect({
        left: canvasLogicalW * 0.35,
        top: canvasLogicalH * 0.84,
        width: canvasLogicalW * 0.3,
        height: canvasLogicalH * 0.08,
        fill: '#dc2626',
        rx: 10,
        ry: 10
      });
      const lbl = new fabric.IText('PREMIO\n$500', {
        left: canvasLogicalW * 0.5,
        top: canvasLogicalH * 0.88,
        originX: 'center',
        originY: 'center',
        fontSize: Math.round(canvasLogicalW * 0.035),
        fontFamily: 'Inter, Arial, sans-serif',
        fontWeight: '900',
        fill: '#ffffff',
        textAlign: 'center',
        lineHeight: 1.05
      });
      canvas.add(rect, lbl);
      keepGuidesOnTop();
      canvas.setActiveObject(lbl);
      canvas.renderAll();
      pushHistory();
    };

    document.getElementById('bvs-add-rect').onclick = () => {
      const r = new fabric.Rect({
        left: canvasLogicalW * 0.25,
        top: canvasLogicalH * 0.25,
        width: canvasLogicalW * 0.5,
        height: canvasLogicalH * 0.12,
        fill: '#2563eb',
        rx: 12,
        ry: 12
      });
      canvas.add(r);
      keepGuidesOnTop();
      canvas.setActiveObject(r);
      canvas.renderAll();
      pushHistory();
    };

    document.getElementById('bvs-add-circle').onclick = () => {
      const c = new fabric.Circle({
        left: canvasLogicalW * 0.4,
        top: canvasLogicalH * 0.2,
        radius: canvasLogicalW * 0.09,
        fill: '#f59e0b'
      });
      canvas.add(c);
      keepGuidesOnTop();
      canvas.setActiveObject(c);
      canvas.renderAll();
      pushHistory();
    };

    document.getElementById('bvs-img-upload').onchange = (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        fabric.Image.fromURL(reader.result, (img) => {
          if (!img) return;
          const maxW = canvasLogicalW * 0.35;
          const scale = Math.min(1, maxW / img.width);
          img.set({ left: canvasLogicalW * 0.32, top: canvasLogicalH * 0.08, scaleX: scale, scaleY: scale });
          canvas.add(img);
          keepGuidesOnTop();
          canvas.setActiveObject(img);
          canvas.renderAll();
          pushHistory();
        });
      };
      reader.readAsDataURL(f);
      e.target.value = '';
    };

    modalEl.querySelectorAll('[data-bvs-tpl]').forEach((btn) => {
      btn.onclick = () => applyStarterTemplate(btn.getAttribute('data-bvs-tpl'));
    });

    // Propiedades de objeto
    const setObjProp = (fn) => {
      const o = canvas && canvas.getActiveObject();
      if (!o || o.isBingoGuide) return;
      fn(o);
      canvas.renderAll();
      pushHistory();
    };
    document.getElementById('bvs-p-fill').oninput = (e) => setObjProp(o => o.set('fill', e.target.value));
    document.getElementById('bvs-p-stroke').oninput = (e) => setObjProp(o => o.set('stroke', e.target.value));
    document.getElementById('bvs-p-strokew').oninput = (e) => setObjProp(o => o.set('strokeWidth', parseFloat(e.target.value) || 0));
    document.getElementById('bvs-p-opacity').oninput = (e) => setObjProp(o => o.set('opacity', parseFloat(e.target.value) || 1));
    document.getElementById('bvs-p-font').onchange = (e) => setObjProp(o => o.set('fontFamily', e.target.value));
    document.getElementById('bvs-p-fontsize').oninput = (e) => setObjProp(o => o.set('fontSize', parseInt(e.target.value, 10) || 16));
    document.getElementById('bvs-p-weight').onchange = (e) => setObjProp(o => o.set('fontWeight', e.target.value));

    document.getElementById('bvs-layer-up').onclick = () => setObjProp(o => { canvas.bringForward(o); keepGuidesOnTop(); });
    document.getElementById('bvs-layer-down').onclick = () => setObjProp(o => { canvas.sendBackwards(o); keepGuidesOnTop(); });
    document.getElementById('bvs-center-x').onclick = () => setObjProp(o => { o.centerH(); o.setCoords(); });
    document.getElementById('bvs-dup').onclick = () => {
      const o = canvas && canvas.getActiveObject();
      if (!o || o.isBingoGuide) return;
      o.clone((cl) => {
        cl.set({ left: o.left + 16, top: o.top + 16 });
        canvas.add(cl);
        keepGuidesOnTop();
        canvas.setActiveObject(cl);
        canvas.renderAll();
        pushHistory();
      }, EXTRA_PROPS);
    };
    document.getElementById('bvs-del').onclick = () => {
      const o = canvas && canvas.getActiveObject();
      if (!o || o.isBingoGuide) return;
      canvas.remove(o);
      canvas.discardActiveObject();
      canvas.renderAll();
      updatePropsPanel();
      pushHistory();
    };

    document.getElementById('bvs-apply').onclick = () => {
      if (!canvas || !currentOpts) return;
      const guides = extractGuideRatios();

      // Guardar proyecto editable localmente para poder reabrir y seguir editando textos/formas
      if (currentOpts.storageKey) {
        try {
          const designOnly = canvas.toJSON(EXTRA_PROPS);
          designOnly.objects = (designOnly.objects || []).filter(o => !o.isBingoGuide);
          localStorage.setItem(currentOpts.storageKey, JSON.stringify(designOnly));
        } catch (e) {}
      }

      // Ocultar cajas guía antes de aplanar el arte a alta resolución
      const prevVis = [];
      canvas.getObjects().forEach((o) => {
        if (o.isBingoGuide) {
          prevVis.push({ o, v: o.visible });
          o.visible = false;
        }
      });
      canvas.discardActiveObject();
      canvas.renderAll();

      const mult = Math.min(3, Math.max(1.8, 1600 / Math.max(canvasLogicalW, canvasLogicalH)));
      const dataUrl = canvas.toDataURL({ format: 'jpeg', quality: 0.92, multiplier: mult });

      prevVis.forEach(({ o, v }) => { o.visible = v; });
      canvas.renderAll();

      const cb = currentOpts.onApply;
      close();
      if (typeof cb === 'function') cb({ dataUrl, format: 'JPEG', guides });
    };

    window.addEventListener('keydown', (e) => {
      if (!modalEl || modalEl.classList.contains('hidden') || !canvas) return;
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const active = canvas.getActiveObject();
      if (active && active.isEditing) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        restoreHistoryAt(historyIdx - 1);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (active && !active.isBingoGuide) {
          e.preventDefault();
          canvas.remove(active);
          canvas.discardActiveObject();
          canvas.renderAll();
          updatePropsPanel();
          pushHistory();
        }
      }
    });
  }

  function open(opts) {
    if (typeof window.fabric === 'undefined') {
      if (typeof window.showT === 'function') window.showT('No cargó Fabric.js. Recarga la página.', true);
      return;
    }
    ensureModal();
    currentOpts = opts || {};
    document.getElementById('bvs-title').textContent = opts.title || 'Estudio Visual Pro';
    document.getElementById('bvs-subtitle').textContent = opts.subtitle || 'Edita textos, formas, logos y encuadra visualmente';

    modalEl.classList.remove('hidden');
    modalEl.classList.add('flex');

    // Calcular dimensiones del lienzo manteniendo proporción exacta mm
    const wMm = Math.max(20, Number(opts.widthMm) || 210);
    const hMm = Math.max(20, Number(opts.heightMm) || 297);
    const maxW = Math.min(620, window.innerWidth - 60);
    const maxH = Math.min(680, window.innerHeight - 140);
    const scale = Math.min(maxW / wMm, maxH / hMm);
    canvasLogicalW = Math.round(wMm * scale);
    canvasLogicalH = Math.round(hMm * scale);

    if (canvas) {
      canvas.dispose();
      canvas = null;
    }

    canvas = new fabric.Canvas('bvs-canvas', {
      width: canvasLogicalW,
      height: canvasLogicalH,
      backgroundColor: '#ffffff',
      preserveObjectStacking: true
    });

    canvas.on('selection:created', updatePropsPanel);
    canvas.on('selection:updated', updatePropsPanel);
    canvas.on('selection:cleared', updatePropsPanel);
    canvas.on('object:modified', () => { keepGuidesOnTop(); pushHistory(); });

    historyStack = [];
    historyIdx = -1;

    // Intentar restaurar proyecto editable previo o cargar imagen base actual
    let loadedSaved = false;
    if (opts.storageKey) {
      const raw = localStorage.getItem(opts.storageKey);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.objects) && parsed.objects.length > 0) {
            loadedSaved = true;
            isRestoring = true;
            canvas.loadFromJSON(parsed, () => {
              addGuidesFromOpts(opts);
              canvas.renderAll();
              isRestoring = false;
              pushHistory();
            });
          }
        } catch (e) {}
      }
    }

    if (!loadedSaved) {
      if (opts.bgDataUrl) {
        setBackgroundImageDataUrl(opts.bgDataUrl);
      }
      addGuidesFromOpts(opts);
      canvas.renderAll();
      pushHistory();
    }
    updatePropsPanel();
  }

  function close() {
    if (!modalEl) return;
    modalEl.classList.add('hidden');
    modalEl.classList.remove('flex');
  }

  window.BingoVisualStudio = { open, close };
})();