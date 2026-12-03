(function () {
  let canvas = null;
  let modalEl = null;
  let currentOpts = null;
  let historyStack = [];
  let historyIdx = -1;
  let isRestoring = false;
  let canvasLogicalW = 500;
  let canvasLogicalH = 700;
  let savedDesignsCache = [];

  const EXTRA_PROPS = ['isBingoGuide', 'guideRole', 'isBgLayer', 'lockUniScaling'];
  const LOCAL_LIB_KEY = 'bingoProSavedDesignsV1';

  function notify(msg, isErr = false) {
    if (typeof window.showT === 'function') window.showT(msg, isErr);
  }

  function getLocalLibrary() {
    try {
      const arr = JSON.parse(localStorage.getItem(LOCAL_LIB_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function setLocalLibrary(arr) {
    try {
      localStorage.setItem(LOCAL_LIB_KEY, JSON.stringify(arr.slice(0, 20)));
    } catch (e) {}
  }

  function buildPresetButtonsHtml() {
    const list = (window.BingoStudioPresets && window.BingoStudioPresets.list) || [];
    return list.map(p =>
      `<button type="button" data-bvs-tpl="${p.key}" class="w-full h-8 px-2.5 rounded-lg border text-left text-[11px] font-bold transition ${p.cls}">${p.label}</button>`
    ).join('');
  }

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
            <div id="bvs-subtitle" class="text-[11px] text-slate-400 truncate">Edita textos, formas, logos y guarda tus plantillas</div>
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
        <!-- PANEL IZQUIERDO: PESTAÑAS CREAR / MIS DISEÑOS -->
        <div class="w-full lg:w-72 bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-800 p-3 overflow-y-auto space-y-3 shrink-0">
          <div class="grid grid-cols-2 gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button type="button" id="bvs-tab-tools" class="h-8 rounded-lg bg-indigo-600 text-white text-xs font-black">
              <i class="fa-solid fa-shapes mr-1"></i> Diseñar
            </button>
            <button type="button" id="bvs-tab-saved" class="h-8 rounded-lg text-slate-400 hover:text-white text-xs font-bold">
              <i class="fa-solid fa-folder-open mr-1"></i> Mis Diseños
            </button>
          </div>

          <!-- PESTAÑA 1: HERRAMIENTAS Y PLANTILLAS -->
          <div id="bvs-pane-tools" class="space-y-4">
            <div>
              <p class="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2">Fondo del Lienzo</p>
              <label class="w-full h-9 px-2.5 mb-2 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-between text-xs font-bold cursor-pointer">
                <span>Color fondo</span>
                <input type="color" id="bvs-bg-color" value="#ffffff" class="!w-6 !h-6 !p-0 !mb-0 border-0 rounded cursor-pointer">
              </label>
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
              <p class="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2">Plantillas Prediseñadas (1 Clic)</p>
              <div class="space-y-1.5" id="bvs-presets-box">
                ${buildPresetButtonsHtml()}
              </div>
            </div>

            <div class="p-2.5 rounded-xl bg-slate-800/70 border border-slate-700 text-[10px] text-slate-300 space-y-1">
              <p class="font-black text-indigo-300 uppercase">Cajas Guía (No se imprimen)</p>
              <p>• <span class="text-indigo-300 font-bold">Azul:</span> zona de números / cartones.</p>
              <p>• <span class="text-amber-300 font-bold">Ámbar:</span> posición del #ID.</p>
              <p>• <span class="text-emerald-300 font-bold">Verde:</span> ubicación del código QR.</p>
            </div>
          </div>

          <!-- PESTAÑA 2: BIBLIOTECA MIS DISEÑOS GUARDADOS -->
          <div id="bvs-pane-saved" class="hidden space-y-3">
            <div class="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700 space-y-2">
              <p class="text-[10px] font-black uppercase tracking-wider text-emerald-400">Guardar Diseño Actual</p>
              <input type="text" id="bvs-save-name" placeholder="Ej: Bingo Navidad 75 Bolas" class="w-full !h-9 !mb-0 px-2.5 text-xs rounded-lg bg-slate-950 border border-slate-700 text-white">
              <button type="button" id="bvs-btn-save-design" class="w-full h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5">
                <i class="fa-solid fa-cloud-arrow-up"></i> Guardar en Mis Diseños
              </button>
            </div>

            <div class="grid grid-cols-2 gap-1.5">
              <button type="button" id="bvs-export-json" class="h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold">
                <i class="fa-solid fa-download mr-1 text-sky-400"></i> Exportar .json
              </button>
              <label class="h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer">
                <i class="fa-solid fa-file-import text-amber-400"></i> Importar .json
                <input type="file" id="bvs-import-json" accept="application/json,.json" class="hidden">
              </label>
            </div>

            <div>
              <div class="flex items-center justify-between mb-1.5">
                <p class="text-[10px] font-black uppercase tracking-wider text-slate-400">Diseños Guardados</p>
                <button type="button" id="bvs-refresh-designs" class="text-[11px] text-indigo-400 hover:text-indigo-300 font-bold">↻ Actualizar</button>
              </div>
              <div id="bvs-saved-list" class="space-y-2 max-h-[48vh] overflow-y-auto pr-0.5">
                <p class="text-xs text-slate-500 text-center py-4">Aún no tienes diseños guardados.</p>
              </div>
            </div>
          </div>
        </div>

        <!-- LIENZO CENTRAL -->
        <div class="flex-1 bg-slate-950 flex items-center justify-center p-4 overflow-auto">
          <div class="rounded-xl shadow-2xl ring-1 ring-white/15 overflow-hidden bg-white">
            <canvas id="bvs-canvas"></canvas>
          </div>
        </div>

        <!-- PANEL DERECHO: PROPIEDADES DE SELECCIÓN -->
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

              <div id="bvs-rect-props" class="hidden">
                <label class="block text-[10px] font-bold text-slate-400">Esquinas redondeadas
                  <input type="range" id="bvs-p-rx" min="0" max="60" step="2" value="10" class="w-full !mb-0 mt-1">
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
                <div class="grid grid-cols-3 gap-1">
                  <button type="button" data-bvs-align="left" class="h-7 rounded bg-slate-800 hover:bg-slate-700 text-[11px]"><i class="fa-solid fa-align-left"></i></button>
                  <button type="button" data-bvs-align="center" class="h-7 rounded bg-slate-800 hover:bg-slate-700 text-[11px]"><i class="fa-solid fa-align-center"></i></button>
                  <button type="button" data-bvs-align="right" class="h-7 rounded bg-slate-800 hover:bg-slate-700 text-[11px]"><i class="fa-solid fa-align-right"></i></button>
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
    canvas.getObjects().forEach((o) => { if (o.isBgLayer) o.sendToBack(); });
    canvas.getObjects().forEach((o) => { if (o.isBingoGuide) o.bringToFront(); });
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
      width: w, height: h, fill: colorHex + '22', stroke: colorHex,
      strokeWidth: 2, strokeDashArray: [6, 4], rx: 6, ry: 6,
      originX: 'center', originY: 'center'
    });
    const txt = new fabric.Text(label, {
      fontSize: Math.max(10, Math.min(14, h * 0.34)),
      fontFamily: 'Inter, Arial, sans-serif', fontWeight: 'bold',
      fill: colorHex, backgroundColor: '#ffffffdd',
      originX: 'center', originY: 'center'
    });
    const grp = new fabric.Group([box, txt], {
      left: rectOpts.left, top: rectOpts.top, originX: 'left', originY: 'top',
      isBingoGuide: true, guideRole: role, hasRotatingPoint: false, lockRotation: true,
      cornerColor: colorHex, borderColor: colorHex, transparentCorners: false, cornerSize: 9
    });
    if (role === 'qr') grp.lockUniScaling = true;
    return grp;
  }

  function addGuidesFromOpts(opts) {
    const g = (opts && opts.guides) || {};
    if (g.grid) {
      canvas.add(createGuideBox('grid', opts.gridLabel || 'ZONA MATRIZ / CARTONES', {
        left: g.grid.x * canvasLogicalW, top: g.grid.y * canvasLogicalH,
        width: g.grid.w * canvasLogicalW, height: g.grid.h * canvasLogicalH
      }, '#4f46e5'));
    }
    if (g.id) {
      const iw = Math.max(58, canvasLogicalW * 0.16);
      const ih = Math.max(24, canvasLogicalH * 0.045);
      canvas.add(createGuideBox('id', '#0001 ID', {
        left: g.id.cx * canvasLogicalW - iw / 2, top: g.id.cy * canvasLogicalH - ih / 2,
        width: iw, height: ih
      }, '#d97706'));
    }
    if (g.qr) {
      const qs = Math.max(42, (g.qr.sizeRatio || 0.16) * canvasLogicalW);
      const left = g.qr.mode === 'topleft' ? g.qr.x * canvasLogicalW : g.qr.cx * canvasLogicalW - qs / 2;
      const top = g.qr.mode === 'topleft' ? g.qr.y * canvasLogicalH : g.qr.cy * canvasLogicalH - qs / 2;
      canvas.add(createGuideBox('qr', 'QR', { left, top, width: qs, height: qs }, '#059669'));
    }
    keepGuidesOnTop();
  }

  function setBackgroundImageDataUrl(dataUrl) {
    if (!canvas || !dataUrl) return;
    canvas.getObjects().filter(o => o.isBgLayer).forEach(o => canvas.remove(o));
    fabric.Image.fromURL(dataUrl, (img) => {
      if (!img) return;
      img.set({
        left: 0, top: 0, originX: 'left', originY: 'top',
        scaleX: canvasLogicalW / img.width, scaleY: canvasLogicalH / img.height,
        selectable: false, evented: false, isBgLayer: true
      });
      canvas.add(img);
      img.sendToBack();
      keepGuidesOnTop();
      canvas.renderAll();
      pushHistory();
    }, { crossOrigin: 'anonymous' });
  }

  function getSerializableProject() {
    const json = canvas.toJSON(EXTRA_PROPS);
    json.objects = (json.objects || []).filter(o => !o.isBingoGuide);
    return {
      version: 3,
      baseW: canvasLogicalW,
      baseH: canvasLogicalH,
      fabricJson: json
    };
  }

  function loadSerializableProject(projectObj) {
    if (!canvas || !projectObj) return;
    const fJson = projectObj.fabricJson || projectObj;
    const sx = projectObj.baseW ? (canvasLogicalW / projectObj.baseW) : 1;
    const sy = projectObj.baseH ? (canvasLogicalH / projectObj.baseH) : 1;

    isRestoring = true;
    canvas.loadFromJSON(fJson, () => {
      if (Math.abs(sx - 1) > 0.01 || Math.abs(sy - 1) > 0.01) {
        canvas.getObjects().forEach((o) => {
          o.set({
            left: (o.left || 0) * sx,
            top: (o.top || 0) * sy,
            scaleX: (o.scaleX || 1) * sx,
            scaleY: (o.scaleY || 1) * sy
          });
          o.setCoords();
        });
      }
      addGuidesFromOpts(currentOpts);
      const bgCol = typeof canvas.backgroundColor === 'string' && canvas.backgroundColor.startsWith('#')
        ? canvas.backgroundColor : '#ffffff';
      const bgInput = document.getElementById('bvs-bg-color');
      if (bgInput) bgInput.value = bgCol;
      canvas.renderAll();
      isRestoring = false;
      pushHistory();
      updatePropsPanel();
    });
  }

  async function refreshSavedDesignsList() {
    const box = document.getElementById('bvs-saved-list');
    if (!box) return;
    box.innerHTML = '<p class="text-xs text-slate-400 text-center py-4">Cargando diseños...</p>';

    const localItems = getLocalLibrary().map(x => Object.assign({ source: 'local' }, x));
    let cloudItems = [];
    try {
      if (window.BingoApi && typeof window.BingoApi.call === 'function') {
        const r = await window.BingoApi.call('apiListarDisenosVisuales');
        if (r && r.success && Array.isArray(r.data)) {
          cloudItems = r.data.map(x => Object.assign({ source: 'cloud' }, x));
        }
      }
    } catch (e) {}

    // Combinar nube + local evitando duplicados por ID
    const byId = new Map();
    cloudItems.forEach(item => byId.set(String(item.id), item));
    localItems.forEach(item => {
      if (!byId.has(String(item.id))) byId.set(String(item.id), item);
    });
    savedDesignsCache = Array.from(byId.values());

    if (!savedDesignsCache.length) {
      box.innerHTML = '<p class="text-xs text-slate-500 text-center py-5">Aún no tienes diseños guardados.<br>Escribe un nombre arriba y guárdalo.</p>';
      return;
    }

    box.innerHTML = savedDesignsCache.map((d, idx) => `
      <div class="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700 space-y-1.5">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="text-xs font-black text-white truncate">${d.nombre}</p>
            <p class="text-[10px] text-slate-400">${d.source === 'cloud' ? '☁️ Nube' : '💻 Este equipo'} · ${d.fecha || ''}</p>
          </div>
          <button type="button" data-bvs-del-design="${idx}" title="Eliminar" class="text-slate-400 hover:text-red-400 text-xs px-1">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
        <button type="button" data-bvs-load-design="${idx}" class="w-full h-7 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black">
          Cargar en Lienzo
        </button>
      </div>
    `).join('');

    box.querySelectorAll('[data-bvs-load-design]').forEach((btn) => {
      btn.onclick = async () => {
        const item = savedDesignsCache[parseInt(btn.getAttribute('data-bvs-load-design'), 10)];
        if (!item) return;
        btn.textContent = 'Cargando...';
        btn.disabled = true;
        try {
          let payload = item.project || null;
          if (!payload && item.source === 'cloud') {
            const r = await window.BingoApi.call('apiCargarDisenoVisual', item.id);
            if (r && r.success && r.project) payload = r.project;
          }
          if (payload) {
            loadSerializableProject(payload);
            const nameInp = document.getElementById('bvs-save-name');
            if (nameInp) nameInp.value = item.nombre;
            notify(`Diseño "${item.nombre}" cargado`);
          } else {
            notify('No se pudo leer el archivo del diseño', true);
          }
        } catch (e) {
          notify('Error cargando diseño', true);
        } finally {
          btn.textContent = 'Cargar en Lienzo';
          btn.disabled = false;
        }
      };
    });

    box.querySelectorAll('[data-bvs-del-design]').forEach((btn) => {
      btn.onclick = async () => {
        const item = savedDesignsCache[parseInt(btn.getAttribute('data-bvs-del-design'), 10)];
        if (!item || !confirm(`¿Eliminar el diseño "${item.nombre}"?`)) return;
        const locals = getLocalLibrary().filter(x => String(x.id) !== String(item.id));
        setLocalLibrary(locals);
        if (item.source === 'cloud') {
          try { await window.BingoApi.call('apiEliminarDisenoVisual', item.id); } catch (e) {}
        }
        notify('Diseño eliminado');
        refreshSavedDesignsList();
      };
    });
  }

  function updatePropsPanel() {
    const noSel = document.getElementById('bvs-no-sel');
    const props = document.getElementById('bvs-props');
    const designProps = document.getElementById('bvs-design-props');
    const textProps = document.getElementById('bvs-text-props');
    const rectProps = document.getElementById('bvs-rect-props');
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
    const isRect = obj.type === 'rect';
    badge.textContent = isText ? 'Texto (doble clic para editar)' : (obj.type === 'image' ? 'Imagen / Logo' : 'Forma');

    const fillEl = document.getElementById('bvs-p-fill');
    const strokeEl = document.getElementById('bvs-p-stroke');
    const strokeWEl = document.getElementById('bvs-p-strokew');
    const opEl = document.getElementById('bvs-p-opacity');

    if (fillEl && typeof obj.fill === 'string' && obj.fill.startsWith('#')) fillEl.value = obj.fill.slice(0, 7);
    if (strokeEl && typeof obj.stroke === 'string' && obj.stroke.startsWith('#')) strokeEl.value = obj.stroke.slice(0, 7);
    if (strokeWEl) strokeWEl.value = obj.strokeWidth || 0;
    if (opEl) opEl.value = obj.opacity !== undefined ? obj.opacity : 1;

    if (rectProps) {
      rectProps.classList.toggle('hidden', !isRect);
      if (isRect) document.getElementById('bvs-p-rx').value = obj.rx || 0;
    }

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
    const tabTools = document.getElementById('bvs-tab-tools');
    const tabSaved = document.getElementById('bvs-tab-saved');
    const paneTools = document.getElementById('bvs-pane-tools');
    const paneSaved = document.getElementById('bvs-pane-saved');

    tabTools.onclick = () => {
      tabTools.className = 'h-8 rounded-lg bg-indigo-600 text-white text-xs font-black';
      tabSaved.className = 'h-8 rounded-lg text-slate-400 hover:text-white text-xs font-bold';
      paneTools.classList.remove('hidden');
      paneSaved.classList.add('hidden');
    };
    tabSaved.onclick = () => {
      tabSaved.className = 'h-8 rounded-lg bg-indigo-600 text-white text-xs font-black';
      tabTools.className = 'h-8 rounded-lg text-slate-400 hover:text-white text-xs font-bold';
      paneSaved.classList.remove('hidden');
      paneTools.classList.add('hidden');
      refreshSavedDesignsList();
    };

    document.getElementById('bvs-refresh-designs').onclick = refreshSavedDesignsList;

    document.getElementById('bvs-btn-save-design').onclick = async () => {
      if (!canvas) return;
      const inp = document.getElementById('bvs-save-name');
      const nombre = (inp?.value || '').trim();
      if (!nombre) return notify('Escribe un nombre para guardar tu diseño', true);

      const btn = document.getElementById('bvs-btn-save-design');
      const orig = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = 'Guardando...';

      const id = 'DSN-' + Date.now();
      const fecha = new Date().toLocaleDateString();
      const project = getSerializableProject();
      const tipo = (currentOpts && currentOpts.designScope) || 'general';

      // Respaldo inmediato local
      const locals = getLocalLibrary().filter(x => x.nombre.toLowerCase() !== nombre.toLowerCase());
      locals.unshift({ id, nombre, tipo, fecha, project });
      setLocalLibrary(locals);

      let syncedCloud = false;
      try {
        if (window.BingoApi && typeof window.BingoApi.call === 'function') {
          const r = await window.BingoApi.call('apiGuardarDisenoVisual', {
            id, nombre, tipo, projectJson: JSON.stringify(project)
          });
          if (r && r.success) syncedCloud = true;
        }
      } catch (e) {}

      btn.disabled = false;
      btn.innerHTML = orig;
      notify(syncedCloud ? `☁️ Diseño "${nombre}" guardado en la nube` : `💻 Diseño "${nombre}" guardado en este equipo`);
      refreshSavedDesignsList();
    };

    document.getElementById('bvs-export-json').onclick = () => {
      if (!canvas) return;
      const nombre = (document.getElementById('bvs-save-name')?.value || 'Mi_Diseno_BingoPro').trim().replace(/\s+/g, '_');
      const blob = new Blob([JSON.stringify(getSerializableProject())], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${nombre}.bingopro.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      notify('Archivo de diseño descargado (.json)');
    };

    document.getElementById('bvs-import-json').onchange = (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const parsed = JSON.parse(r.result);
          loadSerializableProject(parsed);
          notify('Diseño importado correctamente');
        } catch (err) {
          notify('Archivo JSON inválido', true);
        }
      };
      r.readAsText(f);
      e.target.value = '';
    };

    document.getElementById('bvs-close').onclick = close;
    document.getElementById('bvs-undo').onclick = () => restoreHistoryAt(historyIdx - 1);
    document.getElementById('bvs-redo').onclick = () => restoreHistoryAt(historyIdx + 1);

    let guidesVisible = true;
    document.getElementById('bvs-toggle-guides').onclick = (e) => {
      guidesVisible = !guidesVisible;
      e.currentTarget.innerHTML = `<i class="fa-solid fa-border-all mr-1"></i> Guías: ${guidesVisible ? 'ON' : 'OFF'}`;
      if (!canvas) return;
      canvas.getObjects().forEach((o) => {
        if (o.isBingoGuide) { o.visible = guidesVisible; o.selectable = guidesVisible; o.evented = guidesVisible; }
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
        left: canvasLogicalW * 0.5, top: canvasLogicalH * 0.1, originX: 'center',
        fontSize: Math.round(canvasLogicalW * 0.075), fontFamily: 'Impact, Arial Black, sans-serif',
        fontWeight: '900', fill: '#1e3a8a', textAlign: 'center'
      });
      canvas.add(t); keepGuidesOnTop(); canvas.setActiveObject(t); canvas.renderAll(); pushHistory();
    };

    document.getElementById('bvs-add-text').onclick = () => {
      const t = new fabric.IText('Escribe tu texto aquí', {
        left: canvasLogicalW * 0.5, top: canvasLogicalH * 0.2, originX: 'center',
        fontSize: Math.round(canvasLogicalW * 0.04), fontFamily: 'Inter, Arial, sans-serif',
        fontWeight: '700', fill: '#0f172a', textAlign: 'center'
      });
      canvas.add(t); keepGuidesOnTop(); canvas.setActiveObject(t); canvas.renderAll(); pushHistory();
    };

    document.getElementById('bvs-add-badge').onclick = () => {
      const rect = new fabric.Rect({
        left: canvasLogicalW * 0.35, top: canvasLogicalH * 0.84,
        width: canvasLogicalW * 0.3, height: canvasLogicalH * 0.08,
        fill: '#dc2626', rx: 10, ry: 10
      });
      const lbl = new fabric.IText('PREMIO\n$500', {
        left: canvasLogicalW * 0.5, top: canvasLogicalH * 0.88, originX: 'center', originY: 'center',
        fontSize: Math.round(canvasLogicalW * 0.035), fontFamily: 'Inter, Arial, sans-serif',
        fontWeight: '900', fill: '#ffffff', textAlign: 'center', lineHeight: 1.05
      });
      canvas.add(rect, lbl); keepGuidesOnTop(); canvas.setActiveObject(lbl); canvas.renderAll(); pushHistory();
    };

    document.getElementById('bvs-add-rect').onclick = () => {
      const r = new fabric.Rect({
        left: canvasLogicalW * 0.25, top: canvasLogicalH * 0.25,
        width: canvasLogicalW * 0.5, height: canvasLogicalH * 0.12,
        fill: '#2563eb', rx: 12, ry: 12
      });
      canvas.add(r); keepGuidesOnTop(); canvas.setActiveObject(r); canvas.renderAll(); pushHistory();
    };

    document.getElementById('bvs-add-circle').onclick = () => {
      const c = new fabric.Circle({
        left: canvasLogicalW * 0.4, top: canvasLogicalH * 0.2,
        radius: canvasLogicalW * 0.09, fill: '#f59e0b'
      });
      canvas.add(c); keepGuidesOnTop(); canvas.setActiveObject(c); canvas.renderAll(); pushHistory();
    };

    document.getElementById('bvs-img-upload').onchange = (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        fabric.Image.fromURL(reader.result, (img) => {
          if (!img) return;
          const scale = Math.min(1, (canvasLogicalW * 0.35) / img.width);
          img.set({ left: canvasLogicalW * 0.32, top: canvasLogicalH * 0.08, scaleX: scale, scaleY: scale });
          canvas.add(img); keepGuidesOnTop(); canvas.setActiveObject(img); canvas.renderAll(); pushHistory();
        });
      };
      reader.readAsDataURL(f);
      e.target.value = '';
    };

    modalEl.querySelectorAll('[data-bvs-tpl]').forEach((btn) => {
      btn.onclick = () => {
        if (!window.BingoStudioPresets) return;
        const bg = window.BingoStudioPresets.apply(canvas, canvasLogicalW, canvasLogicalH, btn.getAttribute('data-bvs-tpl'));
        const bgInput = document.getElementById('bvs-bg-color');
        if (bgInput && bg) bgInput.value = bg;
        keepGuidesOnTop();
        canvas.renderAll();
        pushHistory();
      };
    });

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
    document.getElementById('bvs-p-rx').oninput = (e) => setObjProp(o => { const v = parseInt(e.target.value, 10) || 0; o.set({ rx: v, ry: v }); });
    document.getElementById('bvs-p-font').onchange = (e) => setObjProp(o => o.set('fontFamily', e.target.value));
    document.getElementById('bvs-p-fontsize').oninput = (e) => setObjProp(o => o.set('fontSize', parseInt(e.target.value, 10) || 16));
    document.getElementById('bvs-p-weight').onchange = (e) => setObjProp(o => o.set('fontWeight', e.target.value));
    modalEl.querySelectorAll('[data-bvs-align]').forEach((b) => {
      b.onclick = () => setObjProp(o => o.set('textAlign', b.getAttribute('data-bvs-align')));
    });

    document.getElementById('bvs-layer-up').onclick = () => setObjProp(o => { canvas.bringForward(o); keepGuidesOnTop(); });
    document.getElementById('bvs-layer-down').onclick = () => setObjProp(o => { canvas.sendBackwards(o); keepGuidesOnTop(); });
    document.getElementById('bvs-center-x').onclick = () => setObjProp(o => { o.centerH(); o.setCoords(); });
    document.getElementById('bvs-dup').onclick = () => {
      const o = canvas && canvas.getActiveObject();
      if (!o || o.isBingoGuide) return;
      o.clone((cl) => {
        cl.set({ left: o.left + 16, top: o.top + 16 });
        canvas.add(cl); keepGuidesOnTop(); canvas.setActiveObject(cl); canvas.renderAll(); pushHistory();
      }, EXTRA_PROPS);
    };
    document.getElementById('bvs-del').onclick = () => {
      const o = canvas && canvas.getActiveObject();
      if (!o || o.isBingoGuide) return;
      canvas.remove(o); canvas.discardActiveObject(); canvas.renderAll(); updatePropsPanel(); pushHistory();
    };

    document.getElementById('bvs-apply').onclick = () => {
      if (!canvas || !currentOpts) return;
      const guides = extractGuideRatios();

      if (currentOpts.storageKey) {
        try { localStorage.setItem(currentOpts.storageKey, JSON.stringify(getSerializableProject())); } catch (e) {}
      }

      const prevVis = [];
      canvas.getObjects().forEach((o) => {
        if (o.isBingoGuide) { prevVis.push({ o, v: o.visible }); o.visible = false; }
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
          canvas.remove(active); canvas.discardActiveObject(); canvas.renderAll(); updatePropsPanel(); pushHistory();
        }
      }
    });
  }

  function open(opts) {
    if (typeof window.fabric === 'undefined') {
      notify('No cargó Fabric.js. Recarga la página.', true);
      return;
    }
    ensureModal();
    currentOpts = opts || {};
    document.getElementById('bvs-title').textContent = opts.title || 'Estudio Visual Pro';
    document.getElementById('bvs-subtitle').textContent = opts.subtitle || 'Edita textos, formas, logos y guarda tus plantillas';

    modalEl.classList.remove('hidden');
    modalEl.classList.add('flex');

    const wMm = Math.max(20, Number(opts.widthMm) || 210);
    const hMm = Math.max(20, Number(opts.heightMm) || 297);
    const maxW = Math.min(620, window.innerWidth - 60);
    const maxH = Math.min(680, window.innerHeight - 140);
    const scale = Math.min(maxW / wMm, maxH / hMm);
    canvasLogicalW = Math.round(wMm * scale);
    canvasLogicalH = Math.round(hMm * scale);

    if (canvas) { canvas.dispose(); canvas = null; }

    canvas = new fabric.Canvas('bvs-canvas', {
      width: canvasLogicalW, height: canvasLogicalH,
      backgroundColor: '#ffffff', preserveObjectStacking: true
    });

    canvas.on('selection:created', updatePropsPanel);
    canvas.on('selection:updated', updatePropsPanel);
    canvas.on('selection:cleared', updatePropsPanel);
    canvas.on('object:modified', () => { keepGuidesOnTop(); pushHistory(); });

    historyStack = [];
    historyIdx = -1;

    let loadedSaved = false;
    if (opts.storageKey) {
      const raw = localStorage.getItem(opts.storageKey);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          const objList = (parsed.fabricJson && parsed.fabricJson.objects) || parsed.objects;
          if (Array.isArray(objList) && objList.length > 0) {
            loadedSaved = true;
            loadSerializableProject(parsed);
          }
        } catch (e) {}
      }
    }

    if (!loadedSaved) {
      if (opts.bgDataUrl) setBackgroundImageDataUrl(opts.bgDataUrl);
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