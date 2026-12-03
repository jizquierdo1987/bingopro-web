// =========================================================================
        // ESTUDIO DE IMPRENTA: CALIBRADOR VISUAL CANVA + IMPOSICIÓN A4/A3/A2/A1 (jsPDF)
        // =========================================================================
        const PAPER_SIZES_MM = {
            A4: { w: 210, h: 297, cols: 2, rows: 2, orient: 'portrait' },
            A3: { w: 297, h: 420, cols: 4, rows: 2, orient: 'landscape' },
            A2: { w: 420, h: 594, cols: 4, rows: 4, orient: 'portrait' },
            A1: { w: 594, h: 841, cols: 8, rows: 4, orient: 'landscape' },
            MEDIO_PLIEGO: { w: 500, h: 700, cols: 4, rows: 4, orient: 'portrait' },
            PLIEGO: { w: 700, h: 1000, cols: 8, rows: 4, orient: 'landscape' }
        };

        let ImprentaState = {
            canvaImgObj: null,
            canvaDataUrl: null,
            canvaFormat: 'PNG',
            canvaFileId: '',
            canvaModificado: false,
            fontBase64: null,
            fontNameLoaded: null
        };

        async function loadFechasFisicos() {
            const r = await call('apiListarFechasAdmin');
            const s = document.getElementById('af-evento');
            s.innerHTML = '<option value="">-- Seleccionar Evento --</option>';
            for (let i = 0; i < r.length; i++) {
                s.innerHTML += '<option value="' + r[i] + '">' + r[i] + '</option>';
            }

            // Cargar fuentes .TTF disponibles en Drive dentro del selector de Imprenta
            const selFont = document.getElementById('af-font');
            if (selFont && selFont.options.length <= 1) {
                try {
                    const rf = await call('apiListarFuentesDrive');
                    if (rf && rf.success && rf.fonts.length > 0) {
                        selFont.innerHTML = '<option value="">Helvetica Bold (Nativa)</option>';
                        rf.fonts.forEach(f => {
                            selFont.innerHTML += `<option value="${f.id}">🔤 ${f.nombre}</option>`;
                        });
                    }
                } catch (e) {}
            }

            restaurarCalibracionLocal();
            actualizarPreviewCalibrador();
        }

        function aplicarPresetPapelImprenta() {
            const val = document.getElementById('af-paper').value;
            const customDiv = document.getElementById('af-custom-size');
            if (val === 'CUSTOM') {
                customDiv.classList.remove('hidden');
                customDiv.classList.add('grid');
            } else {
                customDiv.classList.add('hidden');
                customDiv.classList.remove('grid');
                const p = PAPER_SIZES_MM[val];
                if (p) {
                    document.getElementById('af-orient').value = p.orient;
                    document.getElementById('af-cols').value = p.cols;
                    document.getElementById('af-rows').value = p.rows;
                }
            }
            actualizarPreviewCalibrador();
        }
        function aplicarRangoSugeridoImprenta(nuevoFin) {
    const elFin = document.getElementById('af-fin');
    if (!elFin) return;
    elFin.value = nuevoFin;
    actualizarPreviewCalibrador();
    showT(`Rango ajustado hasta #${nuevoFin} para llenar pliegos exactos`);
}

function calcularAprovechamientoYRangoImprenta(cfg) {
    const el = document.getElementById('af-waste-info');
    if (!el) return;

    const perSheetPieces = Math.max(1, cfg.cols * cfg.rows);
    const cardsPerPiece = cfg.subGrid ? cfg.subGrid.count : 1;
    const cardsPerSheet = perSheetPieces * cardsPerPiece;

    const totalArea = cfg.pageW * cfg.pageH;
    const usedArea = perSheetPieces * cfg.cardW * cfg.cardH;
    const pctPapel = Math.min(100, (usedArea / totalArea) * 100);

    const inicio = parseInt(document.getElementById('af-inicio')?.value, 10) || 1;
    const fin = parseInt(document.getElementById('af-fin')?.value, 10) || 1;
    const cant = Math.max(0, fin - inicio + 1);
    const piezas = cant > 0 ? Math.ceil(cant / cardsPerPiece) : 0;
    const pliegos = piezas > 0 ? Math.ceil(piezas / perSheetPieces) : 0;
    const sobrantesCartones = pliegos * cardsPerSheet - cant;

    const detallePiezas = cardsPerPiece > 1
        ? ` (${piezas} hojas de ${cardsPerPiece} cartones)`
        : '';
    let avisoHtml = `<div>📐 Aprovechamiento del pliego: <b>${pctPapel.toFixed(1)}%</b> · <b>${pliegos} pliego(s)</b> para ${cant} cartones${detallePiezas}.</div>`;

    if (cant > 0 && sobrantesCartones > 0) {
        const finAbajo = inicio + (Math.max(1, pliegos - 1) * cardsPerSheet) - 1;
        const finArriba = inicio + (pliegos * cardsPerSheet) - 1;
        const btns = [];
        if (pliegos > 1) {
            btns.push(`<button type="button" onclick="aplicarRangoSugeridoImprenta(${finAbajo})" class="underline font-black text-emerald-700">Ajustar a ${finAbajo - inicio + 1} (${pliegos - 1} pliegos)</button>`);
        }
        btns.push(`<button type="button" onclick="aplicarRangoSugeridoImprenta(${finArriba})" class="underline font-black text-indigo-700">Completar ${finArriba - inicio + 1} (${pliegos} pliegos)</button>`);
        avisoHtml += `<div class="mt-1 text-amber-800">⚠️ Quedan <b>${sobrantesCartones} cartón(es) vacío(s)</b> en el último pliego. ${btns.join(' · ')}</div>`;
    } else if (cant > 0) {
        avisoHtml += `<div class="mt-1 text-emerald-700 font-bold">✅ Cero desperdicio: todos los pliegos salen completos.</div>`;
    }

    el.innerHTML = avisoHtml;
}

function optimizarPliegoInteligente() {
    const paper = document.getElementById('af-paper').value;
    let rawW = 297, rawH = 420;
    if (paper === 'CUSTOM') {
        rawW = parseFloat(document.getElementById('af-w-mm').value) || 330;
        rawH = parseFloat(document.getElementById('af-h-mm').value) || 480;
    } else if (PAPER_SIZES_MM[paper]) {
        rawW = PAPER_SIZES_MM[paper].w;
        rawH = PAPER_SIZES_MM[paper].h;
    }

    const margin = Math.max(0, parseFloat(document.getElementById('af-margin').value) || 0);
    const gap = Math.max(0, parseFloat(document.getElementById('af-gap').value) || 0);
    const mod = document.getElementById('af-prev-mod')?.value || '75';

    // Usa el tamaño deseado (o el estándar según modalidad 75/90)
    let targetW = parseFloat(document.getElementById('af-target-w')?.value) || (mod === '90' ? 130 : 95);
    let targetH = parseFloat(document.getElementById('af-target-h')?.value) || (mod === '90' ? 65 : 135);

    // Si hay arte de Canva cargado, respeta su proporción exacta manteniendo el ancho objetivo
    if (ImprentaState.canvaImgObj && ImprentaState.canvaImgObj.width > 0) {
        const ratio = ImprentaState.canvaImgObj.height / ImprentaState.canvaImgObj.width;
        targetH = Math.round(targetW * ratio);
        if (document.getElementById('af-target-h')) document.getElementById('af-target-h').value = targetH;
    }

    const candidatos = [
        { orient: 'portrait',  pw: Math.min(rawW, rawH), ph: Math.max(rawW, rawH) },
        { orient: 'landscape', pw: Math.max(rawW, rawH), ph: Math.min(rawW, rawH) }
    ];

    let mejor = null;
    candidatos.forEach((cand) => {
        const usableW = cand.pw - 2 * margin;
        const usableH = cand.ph - 2 * margin;
        const cols = Math.max(1, Math.min(12, Math.floor((usableW + gap) / (targetW + gap))));
        const rows = Math.max(1, Math.min(12, Math.floor((usableH + gap) / (targetH + gap))));
        const count = cols * rows;
        const cardW = (usableW - (cols - 1) * gap) / cols;
        const cardH = (usableH - (rows - 1) * gap) / rows;
        const ratioReal = cardH / cardW;
        const ratioObjetivo = targetH / targetW;
        const distorsion = Math.abs(ratioReal - ratioObjetivo) / ratioObjetivo;
        const usoPapel = (count * cardW * cardH) / (cand.pw * cand.ph);
        // Prioriza mayor cantidad de cartones con menor distorsión respecto al diseño Canva
        const score = count * 10 + usoPapel * 5 - distorsion * 8;

        if (!mejor || score > mejor.score) {
            mejor = { orient: cand.orient, cols, rows, count, usoPapel, score };
        }
    });

    if (mejor) {
        document.getElementById('af-orient').value = mejor.orient;
        document.getElementById('af-cols').value = mejor.cols;
        document.getElementById('af-rows').value = mejor.rows;
        actualizarPreviewCalibrador();
        showT(`⚡ Óptimo aplicado: ${mejor.count} cartones/pliego (${mejor.cols}×${mejor.rows} ${mejor.orient === 'landscape' ? 'Horizontal' : 'Vertical'})`);
    }
}
        function togglePanelQrFisicos() {
            const on = document.getElementById('af-qr-enable')?.checked || false;
            const pos = document.getElementById('af-qr-pos')?.value || 'frente';
            document.getElementById('af-qr-options')?.classList.toggle('hidden', !on);
            document.getElementById('af-qr-frente-coords')?.classList.toggle('hidden', pos !== 'frente');
            document.getElementById('af-qr-reverso-opts')?.classList.toggle('hidden', pos !== 'reverso');
            actualizarPreviewCalibrador();
        }

        // Dibuja un código QR 100% VECTORIAL (nitidez perfecta y 0 KB) directamente en jsPDF
        function dibujarQrVectorEnPdf(doc, textoUrl, xCenterMm, yCenterMm, sizeMm, opts = {}) {
            if (typeof qrcode !== 'function') return;
            const qr = qrcode(0, 'M');
            qr.addData(textoUrl);
            qr.make();
            const count = qr.getModuleCount();
            const quiet = 1.2;
            const topTxt = (opts.topText || '').trim();
            const botTxt = (opts.bottomText || '').trim();
            const lblPt = parseFloat(opts.fontSizePt) || 7;
            const lblH = (lblPt * 0.352778) + 1.3;
            const topPad = topTxt ? lblH : 0;
            const botPad = botTxt ? lblH : 0;

            const xStart = xCenterMm - sizeMm / 2;
            const yStart = yCenterMm - sizeMm / 2;

            doc.setFillColor(255, 255, 255);
            doc.rect(xStart - quiet, yStart - quiet - topPad, sizeMm + quiet * 2, sizeMm + quiet * 2 + topPad + botPad, 'F');

            const modSize = sizeMm / count;
            doc.setFillColor(0, 0, 0);
            for (let r = 0; r < count; r++) {
                for (let c = 0; c < count; c++) {
                    if (qr.isDark(r, c)) {
                        doc.rect(xStart + c * modSize, yStart + r * modSize, modSize + 0.04, modSize + 0.04, 'F');
                    }
                }
            }

            if (topTxt || botTxt) {
                const rgb = hexToRgbArr(opts.colorHex || '#000000');
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(lblPt);
                doc.setTextColor(rgb[0], rgb[1], rgb[2]);
                if (topTxt) {
                    doc.text(topTxt, xCenterMm, yStart - (topPad / 2) - 0.2, { align: 'center', baseline: 'middle' });
                }
                if (botTxt) {
                    doc.text(botTxt, xCenterMm, yStart + sizeMm + (botPad / 2) + 0.2, { align: 'center', baseline: 'middle' });
                }
            }
        }

        function obtenerSubGridPieza(val) {
            const map = {
                '1':  { key: '1',  count: 1, subCols: 1, subRows: 1 },
                '2':  { key: '2',  count: 2, subCols: 1, subRows: 2 },
                '2h': { key: '2h', count: 2, subCols: 2, subRows: 1 },
                '4':  { key: '4',  count: 4, subCols: 2, subRows: 2 },
                '6':  { key: '6',  count: 6, subCols: 1, subRows: 6 },
                '6g': { key: '6g', count: 6, subCols: 2, subRows: 3 }
            };
            return map[String(val || '1')] || map['1'];
        }

        function cambiarCartonesPorPieza() {
            const val = document.getElementById('af-cards-per-piece')?.value || '1';
            const sg = obtenerSubGridPieza(val);
            const wrap = document.getElementById('af-subgap-wrap');
            if (wrap) wrap.classList.toggle('hidden', sg.count <= 1);

            // Sugerir medida física cómoda según el formato (sin bloquear edición manual)
            const tw = document.getElementById('af-target-w');
            const th = document.getElementById('af-target-h');
            if (tw && th) {
                if (sg.count === 1) { tw.value = 95; th.value = 135; }
                else if (sg.count === 2) { tw.value = 140; th.value = 200; }
                else { tw.value = 195; th.value = 280; }
            }
            actualizarPreviewCalibrador();
        }
        function obtenerConfigImprenta() {
            const paper = document.getElementById('af-paper').value;
            const orient = document.getElementById('af-orient').value;
            let rawW = 297, rawH = 420;
            if (paper === 'CUSTOM') {
                rawW = parseFloat(document.getElementById('af-w-mm').value) || 330;
                rawH = parseFloat(document.getElementById('af-h-mm').value) || 480;
            } else if (PAPER_SIZES_MM[paper]) {
                rawW = PAPER_SIZES_MM[paper].w;
                rawH = PAPER_SIZES_MM[paper].h;
            }
            let pageW = rawW, pageH = rawH;
            if (orient === 'landscape' && pageW < pageH) [pageW, pageH] = [pageH, pageW];
            if (orient === 'portrait' && pageW > pageH) [pageW, pageH] = [pageH, pageW];

            const cols = Math.max(1, parseInt(document.getElementById('af-cols').value, 10) || 1);
            const rows = Math.max(1, parseInt(document.getElementById('af-rows').value, 10) || 1);
            const margin = Math.max(0, parseFloat(document.getElementById('af-margin').value) || 0);
            const gap = Math.max(0, parseFloat(document.getElementById('af-gap').value) || 0);

            const cardW = (pageW - 2 * margin - (cols - 1) * gap) / cols;
            const cardH = (pageH - 2 * margin - (rows - 1) * gap) / rows;

            return {
                paper, orient, pageW, pageH, cols, rows, margin, gap, cardW, cardH,
                cropMarks: document.getElementById('af-crop-marks').checked,
                cutStack: document.getElementById('af-cut-stack').checked,
                gx: parseFloat(document.getElementById('cal-gx').value) / 100,
                gy: parseFloat(document.getElementById('cal-gy').value) / 100,
                gw: parseFloat(document.getElementById('cal-gw').value) / 100,
                gh: parseFloat(document.getElementById('cal-gh').value) / 100,
                showId: document.getElementById('cal-show-id').checked,
                idx: parseFloat(document.getElementById('cal-idx').value) / 100,
                idy: parseFloat(document.getElementById('cal-idy').value) / 100,
                idPrefix: document.getElementById('cal-id-prefix').value,
                numPt: parseFloat(document.getElementById('cal-num-pt').value) || 22,
                idPt: parseFloat(document.getElementById('cal-id-pt').value) || 11,
                numColor: document.getElementById('cal-num-color').value || '#000000',
                idColor: document.getElementById('cal-id-color').value || '#000000',
                showGuides: document.getElementById('cal-show-grid-lines').checked,
                qrEnable: document.getElementById('af-qr-enable')?.checked || false,
                qrPos: document.getElementById('af-qr-pos')?.value || 'frente',
                qrMm: parseFloat(document.getElementById('cal-qr-mm')?.value) || 18,
                qrx: (parseFloat(document.getElementById('cal-qrx')?.value) || 18) / 100,
                qry: (parseFloat(document.getElementById('cal-qry')?.value) || 22) / 100,
                qrRevTxt: document.getElementById('af-qr-rev-txt')?.value || 'Escanea este código QR para registrar tu cartón oficial',
                qrLblTop: (document.getElementById('cal-qr-lbl-top')?.value || '').trim(),
                qrLblBot: (document.getElementById('cal-qr-lbl-bot')?.value || '').trim(),
                qrLblPt: parseFloat(document.getElementById('cal-qr-lbl-pt')?.value) || 7,
                qrLblColor: document.getElementById('cal-qr-lbl-color')?.value || '#000000',
                subGrid: obtenerSubGridPieza(document.getElementById('af-cards-per-piece')?.value || '1'),
                subGap: Math.max(0, parseFloat(document.getElementById('af-subgap')?.value) || 3)
                
            };
        }

        function cargarArteCanvaCalibrador(inputEl) {
            const file = inputEl.files && inputEl.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    // Comprimir suavemente a máx 1200px para alta calidad de imprenta + PDF liviano
                    const canvas = document.createElement('canvas');
                    const maxDim = 1200;
                    let w = img.width, h = img.height;
                    if (w > maxDim || h > maxDim) {
                        if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
                        else { w = Math.round((w * maxDim) / h); h = maxDim; }
                    }
                    canvas.width = w;
                    canvas.height = h;
                    canvas.getContext('2d').drawImage(img, 0, 0, w, h);

                    const isPng = file.type === 'image/png';
                    ImprentaState.canvaFormat = isPng ? 'PNG' : 'JPEG';
                    ImprentaState.canvaDataUrl = canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.92);
                    ImprentaState.canvaModificado = true;

                    const finalImg = new Image();
                    finalImg.onload = () => {
                        ImprentaState.canvaImgObj = finalImg;
                        document.getElementById('lbl-canva-file').textContent = '✅ Arte Canva Cargado';
                        const tw = parseFloat(document.getElementById('af-target-w')?.value) || 95;
                        if (document.getElementById('af-target-h') && finalImg.width > 0) {
                            document.getElementById('af-target-h').value = Math.round(tw * (finalImg.height / finalImg.width));
                        }
                        actualizarPreviewCalibrador();
                        showT('🎨 Diseño de Canva cargado en el calibrador');
                    };
                    finalImg.src = ImprentaState.canvaDataUrl;
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        }

        async function cargarFuenteParaCalibrador(fontId) {
            if (!fontId) {
                ImprentaState.fontBase64 = null;
                ImprentaState.fontNameLoaded = null;
                actualizarPreviewCalibrador();
                return;
            }
            showT('Cargando fuente .TTF desde Drive...');
            try {
                const r = await call('apiObtenerFuenteBase64Drive', fontId);
                if (r && r.success && r.base64) {
                    ImprentaState.fontBase64 = r.base64;
                    ImprentaState.fontNameLoaded = 'ImprentaCustomFont_' + Date.now();
                    try {
                        const ff = new FontFace(ImprentaState.fontNameLoaded, `url(data:font/ttf;base64,${r.base64})`);
                        await ff.load();
                        document.fonts.add(ff);
                    } catch (eFont) {}
                    actualizarPreviewCalibrador();
                    showT('✅ Fuente lista para vista previa y PDF');
                } else {
                    showT('No se pudo cargar la fuente', true);
                }
            } catch (e) {
                showT('Error descargando fuente', true);
            }
        }

        function obtenerEquivalenciaTamanoCarton(wMm, hMm) {
            const corto = Math.min(wMm, hMm);
            const largo = Math.max(wMm, hMm);

            const estandares = [
                { nombre: '≈ A7 (⅛ de A4)',  s: 74,  l: 105 },
                { nombre: '≈ A6 (¼ de A4)',  s: 105, l: 148 },
                { nombre: '≈ A5 (½ de A4)',  s: 148, l: 210 },
                { nombre: '≈ A4 (Hoja)',     s: 210, l: 297 },
                { nombre: '≈ A3 (Doble A4)', s: 297, l: 420 }
            ];

            let mejor = null;
            for (const est of estandares) {
                const errS = Math.abs(corto - est.s) / est.s;
                const errL = Math.abs(largo - est.l) / est.l;
                const errMax = Math.max(errS, errL);
                if (errMax <= 0.18 && (!mejor || errMax < mejor.err)) {
                    mejor = { nombre: est.nombre, err: errMax };
                }
            }

            if (mejor) return mejor.nombre;
            if (largo / corto >= 1.75) return 'Formato Tira / Personalizado';
            return 'Medida Personalizada';
        }

        function actualizarPreviewCalibrador() {
            const cfg = obtenerConfigImprenta();
            document.getElementById('val-gx').textContent = (cfg.gx * 100).toFixed(1) + '%';
            document.getElementById('val-gy').textContent = (cfg.gy * 100).toFixed(1) + '%';
            document.getElementById('val-gw').textContent = (cfg.gw * 100).toFixed(1) + '%';
            document.getElementById('val-gh').textContent = (cfg.gh * 100).toFixed(1) + '%';
            document.getElementById('val-idx').textContent = (cfg.idx * 100).toFixed(1) + '%';
            document.getElementById('val-idy').textContent = (cfg.idy * 100).toFixed(1) + '%';

            const infoEl = document.getElementById('af-sheet-info');
            if (infoEl) {
                const wCm = (cfg.cardW / 10).toFixed(1);
                const hCm = (cfg.cardH / 10).toFixed(1);
                const equiv = obtenerEquivalenciaTamanoCarton(cfg.cardW, cfg.cardH);
                const piecesPerSheet = cfg.cols * cfg.rows;
                const cPerPiece = cfg.subGrid ? cfg.subGrid.count : 1;
                const resumenCapacidad = cPerPiece > 1
                    ? `<b>${piecesPerSheet} piezas/pliego (${piecesPerSheet * cPerPiece} cartones)</b>`
                    : `<b>${piecesPerSheet} cartones/pliego</b>`;
                const etiquetaTam = cPerPiece > 1 ? 'Pieza' : 'Cartón';
                infoEl.innerHTML = `${resumenCapacidad} (${cfg.pageW}×${cfg.pageH} mm) • ${etiquetaTam}: <b>${wCm} × ${hCm} cm</b> (${cfg.cardW.toFixed(1)}×${cfg.cardH.toFixed(1)} mm) • <b>${equiv}</b>`;
            }
            calcularAprovechamientoYRangoImprenta(cfg);

            const canvas = document.getElementById('af-cal-canvas');
            if (!canvas || cfg.cardW <= 5 || cfg.cardH <= 5) return;

            // Escala fija de 5 píxeles por milímetro para que los tamaños en pt sean 100% reales
            const pxPerMm = 5;
            canvas.width = Math.round(cfg.cardW * pxPerMm);
            canvas.height = Math.round(cfg.cardH * pxPerMm);
            const ctx = canvas.getContext('2d');

            // 1. Fondo del cartón (Canva o plantilla base de referencia)
            if (ImprentaState.canvaImgObj) {
                ctx.drawImage(ImprentaState.canvaImgObj, 0, 0, canvas.width, canvas.height);
            } else {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.strokeStyle = '#cbd5e1';
                ctx.lineWidth = 4;
                ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
                ctx.fillStyle = '#e2e8f0';
                ctx.fillRect(0, 0, canvas.width, canvas.height * 0.28);
                ctx.fillStyle = '#64748b';
                ctx.font = 'bold 20px Arial';
                ctx.textAlign = 'center';
                ctx.fillText('SUBE TU ARTE DE CANVA AQUÍ', canvas.width / 2, canvas.height * 0.14);
            }

            const fontFam = ImprentaState.fontNameLoaded ? `"${ImprentaState.fontNameLoaded}", Arial, sans-serif` : 'Helvetica, Arial, sans-serif';
            const fontWeight = ImprentaState.fontNameLoaded ? 'normal' : 'bold';

            // 2. Matriz(ces) de ejemplo (1 individual o 2/4/6 por pieza)
            const mod = document.getElementById('af-prev-mod').value;
            const nRows = (mod === '90') ? 3 : 5;
            const nCols = (mod === '90') ? 9 : 5;
            const sample75 = [[12,18,34,49,64],[5,27,41,58,71],[9,22,'FREE',52,68],[14,19,37,60,74],[3,30,45,47,62]];
            const sample90 = [[4,'',23,'',45,'',61,72,''],['',14,'',36,'',54,'',77,85],[9,'',29,'',48,59,'','',90]];

            const gxPx = cfg.gx * canvas.width;
            const gyPx = cfg.gy * canvas.height;
            const gwPx = cfg.gw * canvas.width;
            const ghPx = cfg.gh * canvas.height;
            const sg = cfg.subGrid || { count: 1, subCols: 1, subRows: 1 };
            const subGapPx = sg.count > 1 ? (cfg.subGap * pxPerMm) : 0;
            const subW = (gwPx - (sg.subCols - 1) * subGapPx) / sg.subCols;
            const subH = (ghPx - (sg.subRows - 1) * subGapPx) / sg.subRows;
            const idPx = cfg.idPt * 0.352778 * pxPerMm;

            let subNum = 1;
            for (let sr = 0; sr < sg.subRows; sr++) {
                for (let sc = 0; sc < sg.subCols; sc++) {
                    const sx = gxPx + sc * (subW + subGapPx);
                    const sy = gyPx + sr * (subH + subGapPx);
                    const topPad = (sg.count > 1 && cfg.showId) ? Math.min(subH * 0.16, idPx * 1.15) : 0;
                    const mY = sy + topPad;
                    const mH = subH - topPad;
                    const cellW = subW / nCols;
                    const cellH = mH / nRows;

                    if (cfg.showGuides) {
                        ctx.strokeStyle = 'rgba(79, 70, 229, 0.75)';
                        ctx.lineWidth = 2;
                        ctx.strokeRect(sx, mY, subW, mH);
                        for (let c = 1; c < nCols; c++) {
                            ctx.beginPath(); ctx.moveTo(sx + c * cellW, mY); ctx.lineTo(sx + c * cellW, mY + mH); ctx.stroke();
                        }
                        for (let r = 1; r < nRows; r++) {
                            ctx.beginPath(); ctx.moveTo(sx, mY + r * cellH); ctx.lineTo(sx + subW, mY + r * cellH); ctx.stroke();
                        }
                    }

                    const numPx = Math.min(cfg.numPt * 0.352778 * pxPerMm, cellH * 0.68);
                    ctx.fillStyle = cfg.numColor;
                    ctx.font = `${fontWeight} ${numPx}px ${fontFam}`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';

                    for (let r = 0; r < nRows; r++) {
                        for (let c = 0; c < nCols; c++) {
                            let val = (mod === '90') ? sample90[r][c] : sample75[r][c];
                            if (val === '' || val === 'FREE') continue;
                            ctx.fillText(String(val), sx + (c + 0.5) * cellW, mY + (r + 0.5) * cellH);
                        }
                    }

                    if (sg.count > 1 && cfg.showId) {
                        ctx.fillStyle = cfg.idColor;
                        ctx.font = `${fontWeight} ${Math.max(8, idPx * 0.85)}px ${fontFam}`;
                        ctx.textAlign = 'right';
                        ctx.textBaseline = 'middle';
                        ctx.fillText((cfg.idPrefix || '') + String(subNum).padStart(4, '0'), sx + subW - 2, sy + topPad * 0.5);
                    }
                    subNum++;
                }
            }

            // 3. Número de Cartón / Paquete en la posición global (#0001 o #0001-0004)
            if (cfg.showId) {
                ctx.fillStyle = cfg.idColor;
                ctx.font = `${fontWeight} ${idPx}px ${fontFam}`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                const mainLabel = sg.count > 1
                    ? `${cfg.idPrefix || ''}0001-${String(sg.count).padStart(4, '0')}`
                    : `${cfg.idPrefix || ''}0001`;
                ctx.fillText(mainLabel, cfg.idx * canvas.width, cfg.idy * canvas.height);
            }

            if (document.getElementById('val-qrx')) document.getElementById('val-qrx').textContent = (cfg.qrx * 100).toFixed(1) + '%';
            if (document.getElementById('val-qry')) document.getElementById('val-qry').textContent = (cfg.qry * 100).toFixed(1) + '%';

            // 4. Vista previa del QR de Auto-Registro (cuando está en el frente)
            // 4. Vista previa del QR de Auto-Registro + Texto Arriba/Abajo
            if (cfg.qrEnable && cfg.qrPos === 'frente' && typeof qrcode === 'function') {
                const qrPx = cfg.qrMm * pxPerMm;
                const qx = cfg.qrx * canvas.width - qrPx / 2;
                const qy = cfg.qry * canvas.height - qrPx / 2;
                const pad = 1.2 * pxPerMm;
                const lblPx = cfg.qrLblPt * 0.352778 * pxPerMm;
                const topPad = cfg.qrLblTop ? (lblPx + 1.3 * pxPerMm) : 0;
                const botPad = cfg.qrLblBot ? (lblPx + 1.3 * pxPerMm) : 0;

                ctx.fillStyle = '#ffffff';
                ctx.fillRect(qx - pad, qy - pad - topPad, qrPx + pad * 2, qrPx + pad * 2 + topPad + botPad);
                ctx.strokeStyle = '#10b981';
                ctx.lineWidth = 2;
                ctx.strokeRect(qx - pad, qy - pad - topPad, qrPx + pad * 2, qrPx + pad * 2 + topPad + botPad);

                const qr = qrcode(0, 'M');
                qr.addData('https://bingo.appnexo.dev/?view=registro&card=0001&k=DEMO99');
                qr.make();
                const cnt = qr.getModuleCount();
                const mPx = qrPx / cnt;
                ctx.fillStyle = '#000000';
                for (let r = 0; r < cnt; r++) {
                    for (let c = 0; c < cnt; c++) {
                        if (qr.isDark(r, c)) ctx.fillRect(qx + c * mPx, qy + r * mPx, Math.ceil(mPx), Math.ceil(mPx));
                    }
                }

                if (cfg.qrLblTop || cfg.qrLblBot) {
                    ctx.fillStyle = cfg.qrLblColor || '#000000';
                    ctx.font = `bold ${lblPx}px Helvetica, Arial, sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    if (cfg.qrLblTop) ctx.fillText(cfg.qrLblTop, qx + qrPx / 2, qy - topPad / 2 - 1);
                    if (cfg.qrLblBot) ctx.fillText(cfg.qrLblBot, qx + qrPx / 2, qy + qrPx + botPad / 2 + 1);
                }
            }
        }

        async function guardarCalibracionLocal() {
            const ids = [
                'af-paper','af-orient','af-w-mm','af-h-mm','af-cols','af-rows','af-margin','af-gap',
                'cal-gx','cal-gy','cal-gw','cal-gh','cal-idx','cal-idy','cal-id-prefix',
                'cal-num-pt','cal-id-pt','cal-num-color','cal-id-color','af-font','af-prev-mod',
                'af-qr-pos','cal-qr-mm','cal-qrx','cal-qry','af-qr-rev-txt','af-qr-pos','cal-qr-mm','cal-qrx','cal-qry','af-qr-rev-txt',
                'cal-qr-lbl-top','cal-qr-lbl-bot','cal-qr-lbl-pt','cal-qr-lbl-color','af-cards-per-piece', 'af-subgap'
            ];
            const save = {};
            ids.forEach(id => { const el = document.getElementById(id); if (el) save[id] = el.value; });
            save['cal-show-id'] = document.getElementById('cal-show-id').checked;
            save['af-crop-marks'] = document.getElementById('af-crop-marks').checked;
            save['af-cut-stack'] = document.getElementById('af-cut-stack').checked;
            save['af-qr-enable'] = document.getElementById('af-qr-enable').checked;

            // Respaldo inmediato local
            localStorage.setItem('bingoCalibracionCanvaV1', JSON.stringify(save));

            // Guardado permanente en la nube (Google Sheet de la organización + Drive)
            showT('☁️ Guardando calibración y diseño en la nube...');
            try {
                let canvaB64 = '';
                let canvaMime = ImprentaState.canvaFormat === 'PNG' ? 'image/png' : 'image/jpeg';
                if (ImprentaState.canvaModificado && ImprentaState.canvaDataUrl) {
                    canvaB64 = ImprentaState.canvaDataUrl.split(',')[1];
                }

                const r = await call('apiGuardarCalibracionImprenta', {
                    codigoOrg: App.org ? App.org.codigo : 'MASTER',
                    configObj: save,
                    canvaBase64: canvaB64,
                    canvaMime: canvaMime,
                    canvaFileIdActual: ImprentaState.canvaFileId
                });

                if (r && r.success) {
                    ImprentaState.canvaFileId = r.canvaFileId || ImprentaState.canvaFileId;
                    ImprentaState.canvaModificado = false;
                    showT(r.message);
                } else {
                    showT(r ? r.message : 'Guardado solo localmente', true);
                }
            } catch (e) {
                showT('Error guardando en la nube: ' + (e.message || e), true);
            }
        }

        async function restaurarCalibracionLocal() {
            const aplicarObjeto = async (save) => {
                Object.keys(save).forEach(id => {
                    const el = document.getElementById(id);
                    if (!el) return;
                    if (el.type === 'checkbox') el.checked = save[id];
                    else el.value = save[id];
                });
                const customDiv = document.getElementById('af-custom-size');
                if (document.getElementById('af-paper').value === 'CUSTOM') {
                    customDiv.classList.remove('hidden'); customDiv.classList.add('grid');
                } else {
                    customDiv.classList.add('hidden'); customDiv.classList.remove('grid');
                }
                if (save['af-font']) {
                    await cargarFuenteParaCalibrador(save['af-font']);
                }
                togglePanelQrFisicos();
                const sgRest = obtenerSubGridPieza(document.getElementById('af-cards-per-piece')?.value || '1');
                document.getElementById('af-subgap-wrap')?.classList.toggle('hidden', sgRest.count <= 1);
            };

            try {
                const r = await call('apiCargarCalibracionImprenta');
                if (r && r.success && r.existe) {
                    if (r.configObj) await aplicarObjeto(r.configObj);
                    ImprentaState.canvaFileId = r.canvaFileId || '';
                    ImprentaState.canvaModificado = false;

                    if (r.canvaDataUrl) {
                        ImprentaState.canvaDataUrl = r.canvaDataUrl;
                        ImprentaState.canvaFormat = r.canvaFormat || 'PNG';
                        const imgNube = new Image();
                        imgNube.onload = () => {
                            ImprentaState.canvaImgObj = imgNube;
                            document.getElementById('lbl-canva-file').textContent = '☁️ Arte Canva Cargado (Nube)';
                            actualizarPreviewCalibrador();
                        };
                        imgNube.src = r.canvaDataUrl;
                    } else {
                        actualizarPreviewCalibrador();
                    }
                    return;
                }
            } catch (e) {}

            // Respaldo si aún no existe configuración en la nube
            const raw = localStorage.getItem('bingoCalibracionCanvaV1');
            if (raw) {
                try { await aplicarObjeto(JSON.parse(raw)); } catch (e2) {}
            }
            actualizarPreviewCalibrador();
        }

        function hexToRgbArr(hex) {
            const clean = (hex || '#000000').replace('#', '');
            return [parseInt(clean.substring(0, 2), 16) || 0, parseInt(clean.substring(2, 4), 16) || 0, parseInt(clean.substring(4, 6), 16) || 0];
        }

        async function ejecutarGenerarFisicos(esPrueba = false) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
        return showT('No cargó jsPDF. Recarga la página e intenta de nuevo.', true);
    }

    const fechaHora = document.getElementById('af-evento').value;
    const inicio = parseInt(document.getElementById('af-inicio').value, 10);
    const fin = parseInt(document.getElementById('af-fin').value, 10);
    const incluirYaFisicos = document.getElementById('af-reimprimir').checked;

    if (!fechaHora || isNaN(inicio) || isNaN(fin)) {
        return showT('Selecciona el Evento y el rango Desde/Hasta ID', true);
    }

    const cfg = obtenerConfigImprenta();
    if (cfg.cardW < 15 || cfg.cardH < 15) {
        return showT('Las medidas de columnas/filas dejan cartones demasiado pequeños. Ajusta el pliego.', true);
    }

    const perSheet = cfg.cols * cfg.rows;
    const sg = cfg.subGrid || { count: 1, subCols: 1, subRows: 1 };
    const cardsPerPiece = sg.count;
    const finReal = esPrueba ? Math.min(fin, inicio + (perSheet * cardsPerPiece) - 1) : fin;

    if (!esPrueba && !confirm(`Se marcarán los cartones del ${inicio} al ${fin} como "Físico" (bloqueados para venta online) y se generará el PDF ${cfg.paper} para imprenta. ¿Continuar?`)) {
        return;
    }

    const btn = document.getElementById(esPrueba ? 'btn-test-fisicos' : 'btn-gen-fisicos');
    const origHtml = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="loader border-t-white !w-4 !h-4"></span> Obteniendo cartones de Sheets...';

    const progBox = document.getElementById('af-progress-box');
    const progBar = document.getElementById('af-progress-bar');
    const progTxt = document.getElementById('af-progress-txt');
    const progPct = document.getElementById('af-progress-pct');

    try {
        // 1. Pedir y reservar cartones en Apps Script
        const r = await call('apiReservarYObtenerCartonesFisicos', {
            fechaHora: fechaHora,
            inicio: inicio,
            fin: finReal,
            incluirYaFisicos: esPrueba ? true : incluirYaFisicos,
            soloSimulacion: esPrueba,
            responsable: document.getElementById('af-responsable') ? document.getElementById('af-responsable').value.trim() : '',
            generarQr: cfg.qrEnable,
            cartonesPorPieza: cardsPerPiece
        });

        if (!r || !r.success) {
            showT(r ? r.message : 'Error consultando cartones', true);
            return;
        }

        const cards = r.cartones;
        const pieces = [];
        for (let i = 0; i < cards.length; i += cardsPerPiece) {
            const chunk = cards.slice(i, i + cardsPerPiece);
            if (!chunk.length) continue;
            const first = chunk[0];
            const last = chunk[chunk.length - 1];
            pieces.push({
                cards: chunk,
                token: first.token || '',
                idsCsv: chunk.map(c => c.id).join(','),
                idLabel: chunk.length === 1
                    ? (cfg.idPrefix || '') + String(first.id).padStart(4, '0')
                    : `${cfg.idPrefix || ''}${String(first.id).padStart(4, '0')}-${String(last.id).padStart(4, '0')}`
            });
        }

        const totalSheets = Math.ceil(pieces.length / perSheet);
        const modalidad = String(r.modalidad || '75');
        const nRows = (modalidad === '90') ? 3 : 5;
        const nCols = (modalidad === '90') ? 9 : 5;

        progBox.classList.remove('hidden');
        progTxt.textContent = `Armando ${totalSheets} pliego(s) (${cards.length} cartones)...`;

        // 2. Inicializar jsPDF con tamaño exacto en milímetros
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({
            orientation: cfg.orient === 'landscape' ? 'l' : 'p',
            unit: 'mm',
            format: [cfg.pageW, cfg.pageH],
            compress: true
        });

        // 3. Incrustar fuente .TTF personalizada si fue seleccionada
        let fontUsar = 'helvetica';
        let fontStyle = 'bold';
        if (ImprentaState.fontBase64) {
            try {
                doc.addFileToVFS('CustomDrive.ttf', ImprentaState.fontBase64);
                doc.addFont('CustomDrive.ttf', 'CustomDrive', 'normal');
                fontUsar = 'CustomDrive';
                fontStyle = 'normal';
            } catch (eF) {
                showT('⚠️ Esta fuente no es compatible con jsPDF, se usó Helvetica Bold', true);
            }
        }

        const rgbNum = hexToRgbArr(cfg.numColor);
        const rgbId = hexToRgbArr(cfg.idColor);
        const orgCodQr = App.org ? App.org.codigo : '';

        // 4. Dibujar cada pliego (con Cut & Stack opcional para corte en guillotina)
        for (let s = 0; s < totalSheets; s++) {
            if (s > 0) doc.addPage([cfg.pageW, cfg.pageH], cfg.orient === 'landscape' ? 'l' : 'p');

            for (let slot = 0; slot < perSheet; slot++) {
                const pieceIdx = cfg.cutStack ? (slot * totalSheets + s) : (s * perSheet + slot);
                if (pieceIdx >= pieces.length) continue;

                const piece = pieces[pieceIdx];
                const colPos = slot % cfg.cols;
                const rowPos = Math.floor(slot / cfg.cols);
                const x0 = cfg.margin + colPos * (cfg.cardW + cfg.gap);
                const y0 = cfg.margin + rowPos * (cfg.cardH + cfg.gap);

                // A. Fondo Canva de la pieza
                if (ImprentaState.canvaDataUrl) {
                    doc.addImage(ImprentaState.canvaDataUrl, ImprentaState.canvaFormat, x0, y0, cfg.cardW, cfg.cardH, 'CANVA_BG', 'FAST');
                } else {
                    doc.setDrawColor(20, 20, 20);
                    doc.setLineWidth(0.5);
                    doc.rect(x0, y0, cfg.cardW, cfg.cardH);
                }

                // B. Imprimir Matriz (1 individual o 2/4/6 sub-cartones)
                const gx = x0 + cfg.gx * cfg.cardW;
                const gy = y0 + cfg.gy * cfg.cardH;
                const gw = cfg.gw * cfg.cardW;
                const gh = cfg.gh * cfg.cardH;
                const subGapMm = cardsPerPiece > 1 ? cfg.subGap : 0;
                const subW = (gw - (sg.subCols - 1) * subGapMm) / sg.subCols;
                const subH = (gh - (sg.subRows - 1) * subGapMm) / sg.subRows;
                const idMmH = cfg.idPt * 0.352778;

                piece.cards.forEach((subCard, idxSub) => {
                    const sc = idxSub % sg.subCols;
                    const sr = Math.floor(idxSub / sg.subCols);
                    const sx = gx + sc * (subW + subGapMm);
                    const sy = gy + sr * (subH + subGapMm);
                    const topPad = (cardsPerPiece > 1 && cfg.showId) ? Math.min(subH * 0.16, idMmH * 1.15) : 0;
                    const mY = sy + topPad;
                    const mH = subH - topPad;
                    const cellW = subW / nCols;
                    const cellH = mH / nRows;

                    if (!ImprentaState.canvaDataUrl) {
                        doc.setDrawColor(40, 40, 40);
                        doc.setLineWidth(0.3);
                        for (let rIdx = 0; rIdx < nRows; rIdx++) {
                            for (let cIdx = 0; cIdx < nCols; cIdx++) {
                                doc.rect(sx + cIdx * cellW, mY + rIdx * cellH, cellW, cellH);
                            }
                        }
                    }

                    const ptAjustado = Math.min(cfg.numPt, (cellH * 0.68) / 0.352778);
                    doc.setFont(fontUsar, fontStyle);
                    doc.setFontSize(ptAjustado);
                    doc.setTextColor(rgbNum[0], rgbNum[1], rgbNum[2]);

                    for (let rIdx = 0; rIdx < nRows; rIdx++) {
                        for (let cIdx = 0; cIdx < nCols; cIdx++) {
                            if (modalidad === '75' && rIdx === 2 && cIdx === 2) continue;
                            let val = subCard.rows[rIdx] ? subCard.rows[rIdx][cIdx] : '';
                            if (val === '' || val === null || val === undefined || val === 0 || val === 'FREE') continue;
                            doc.text(String(val), sx + (cIdx + 0.5) * cellW, mY + (rIdx + 0.5) * cellH, { align: 'center', baseline: 'middle' });
                        }
                    }

                    if (cardsPerPiece > 1 && cfg.showId) {
                        doc.setFont(fontUsar, fontStyle);
                        doc.setFontSize(Math.max(6.5, cfg.idPt * 0.85));
                        doc.setTextColor(rgbId[0], rgbId[1], rgbId[2]);
                        doc.text((cfg.idPrefix || '') + String(subCard.id).padStart(4, '0'), sx + subW - 0.5, sy + topPad * 0.5, { align: 'right', baseline: 'middle' });
                    }
                });

                // C. Número global de Cartón o Rango (#0001 o #0001-0004)
                if (cfg.showId) {
                    doc.setFont(fontUsar, fontStyle);
                    doc.setFontSize(cfg.idPt);
                    doc.setTextColor(rgbId[0], rgbId[1], rgbId[2]);
                    doc.text(piece.idLabel, x0 + cfg.idx * cfg.cardW, y0 + cfg.idy * cfg.cardH, { align: 'center', baseline: 'middle' });
                }

                // C.2 1 solo QR de Auto-Registro por pieza física
                if (cfg.qrEnable && cfg.qrPos === 'frente' && piece.token) {
                    const qrUrl = `${PUBLIC_DOMAIN_URL}/registro.html?org=${encodeURIComponent(orgCodQr)}&card=${encodeURIComponent(piece.idsCsv)}&k=${encodeURIComponent(piece.token)}`;
                    dibujarQrVectorEnPdf(doc, qrUrl, x0 + cfg.qrx * cfg.cardW, y0 + cfg.qry * cfg.cardH, cfg.qrMm, {
                        topText: cfg.qrLblTop,
                        bottomText: cfg.qrLblBot,
                        fontSizePt: cfg.qrLblPt,
                        colorHex: cfg.qrLblColor
                    });
                }

                // D. Guías de corte (guillotina)
                if (cfg.cropMarks) {
                    doc.setDrawColor(100, 100, 100);
                    doc.setLineWidth(0.2);
                    const mLen = Math.min(3.5, Math.max(1.5, cfg.margin * 0.6));
                    doc.line(x0 - mLen, y0, x0 - 0.5, y0); doc.line(x0, y0 - mLen, x0, y0 - 0.5);
                    doc.line(x0 + cfg.cardW + 0.5, y0, x0 + cfg.cardW + mLen, y0); doc.line(x0 + cfg.cardW, y0 - mLen, x0 + cfg.cardW, y0 - 0.5);
                    doc.line(x0 - mLen, y0 + cfg.cardH, x0 - 0.5, y0 + cfg.cardH); doc.line(x0, y0 + cfg.cardH + 0.5, x0, y0 + cfg.cardH + mLen);
                    doc.line(x0 + cfg.cardW + 0.5, y0 + cfg.cardH, x0 + cfg.cardW + mLen, y0 + cfg.cardH); doc.line(x0 + cfg.cardW, y0 + cfg.cardH + 0.5, x0 + cfg.cardW, y0 + cfg.cardH + mLen);
                }
            }

            // Actualizar barra de progreso sin congelar el navegador
            if (s % 10 === 0 || s === totalSheets - 1) {
                const pct = Math.round(((s + 1) / totalSheets) * 100);
                progBar.style.width = pct + '%';
                progPct.textContent = pct + '%';
                await new Promise(res => setTimeout(res, 5));
            }
        }

        // 5. Descargar el archivo PDF directamente en la computadora
        const tag = esPrueba ? 'PRUEBA' : `${inicio}_al_${fin}`;
        const orgSlug = (App.org ? App.org.codigo : 'BINGO').replace(/\s+/g, '_');
        doc.save(`Imprenta_${orgSlug}_${cfg.paper}_${tag}.pdf`);

        // 6. SI ELIGIÓ QR EN EL REVERSO: GENERAR 2DO PDF ESPEJO PARA TIRO Y RETIRO
        if (cfg.qrEnable && cfg.qrPos === 'reverso') {
            const docRev = new jsPDF({
                orientation: cfg.orient === 'landscape' ? 'l' : 'p',
                unit: 'mm',
                format: [cfg.pageW, cfg.pageH],
                compress: true
            });

            const orgTitulo = App.org ? App.org.nombre.toUpperCase() : 'BINGO OFICIAL';
            const qrSizeRev = Math.max(22, Math.min(cfg.cardW * 0.55, cfg.qrMm * 1.4));

            for (let s = 0; s < totalSheets; s++) {
                if (s > 0) docRev.addPage([cfg.pageW, cfg.pageH], cfg.orient === 'landscape' ? 'l' : 'p');

                for (let slot = 0; slot < perSheet; slot++) {
                    const pieceIdx = cfg.cutStack ? (slot * totalSheets + s) : (s * perSheet + slot);
                    if (pieceIdx >= pieces.length) continue;

                    const piece = pieces[pieceIdx];
                    const colPosFront = slot % cfg.cols;
                    const rowPos = Math.floor(slot / cfg.cols);
                    const colPosBack = (cfg.cols - 1) - colPosFront;

                    const x0 = cfg.margin + colPosBack * (cfg.cardW + cfg.gap);
                    const y0 = cfg.margin + rowPos * (cfg.cardH + cfg.gap);
                    const cx = x0 + cfg.cardW / 2;
                    const cy = y0 + cfg.cardH / 2;

                    docRev.setFont('helvetica', 'bold');
                    docRev.setFontSize(10);
                    docRev.setTextColor(30, 41, 59);
                    docRev.text(orgTitulo, cx, y0 + 14, { align: 'center' });

                    docRev.setFontSize(13);
                    docRev.setTextColor(0, 0, 0);
                    const tituloPieza = piece.cards.length > 1 ? `CARTONES ${piece.idLabel}` : `CARTÓN ${piece.idLabel}`;
                    docRev.text(tituloPieza, cx, y0 + 22, { align: 'center' });

                    if (piece.token) {
                        const qrUrl = `${PUBLIC_DOMAIN_URL}/registro.html?org=${encodeURIComponent(orgCodQr)}&card=${encodeURIComponent(piece.idsCsv)}&k=${encodeURIComponent(piece.token)}`;
                        dibujarQrVectorEnPdf(docRev, qrUrl, cx, cy, qrSizeRev);
                    }

                    docRev.setFont('helvetica', 'normal');
                    docRev.setFontSize(8.5);
                    docRev.setTextColor(71, 85, 105);
                    const lineasTxt = docRev.splitTextToSize(cfg.qrRevTxt, cfg.cardW - 14);
                    docRev.text(lineasTxt, cx, cy + (qrSizeRev / 2) + 8, { align: 'center' });

                    if (cfg.cropMarks) {
                        docRev.setDrawColor(100, 100, 100);
                        docRev.setLineWidth(0.2);
                        const mLen = Math.min(3.5, Math.max(1.5, cfg.margin * 0.6));
                        docRev.line(x0 - mLen, y0, x0 - 0.5, y0); docRev.line(x0, y0 - mLen, x0, y0 - 0.5);
                        docRev.line(x0 + cfg.cardW + 0.5, y0, x0 + cfg.cardW + mLen, y0); docRev.line(x0 + cfg.cardW, y0 - mLen, x0 + cfg.cardW, y0 - 0.5);
                        docRev.line(x0 - mLen, y0 + cfg.cardH, x0 - 0.5, y0 + cfg.cardH); docRev.line(x0, y0 + cfg.cardH + 0.5, x0, y0 + cfg.cardH + mLen);
                        docRev.line(x0 + cfg.cardW + 0.5, y0 + cfg.cardH, x0 + cfg.cardW + mLen, y0 + cfg.cardH); docRev.line(x0 + cfg.cardW, y0 + cfg.cardH + 0.5, x0 + cfg.cardW, y0 + cfg.cardH + mLen);
                    }
                }
            }
            docRev.save(`Imprenta_${orgSlug}_${cfg.paper}_REVERSO_ESPEJO_${tag}.pdf`);
        }

        const notaOmitidos = (r.omitidosVendidos && r.omitidosVendidos > 0)
            ? ` (Se excluyeron ${r.omitidosVendidos} ya vendidos online)`
            : '';

        showT(esPrueba
            ? `✅ Pliego de prueba (${cards.length} cartones) descargado sin modificar Sheets.${notaOmitidos}`
            : `✅ PDF Imprenta listo (${cards.length} cartones en ${totalSheets} pliegos ${cfg.paper}).${notaOmitidos}`
        );
    } catch (e) {
        showT('Error generando PDF de imprenta: ' + (e.message || e), true);
    } finally {
        btn.disabled = false;
        btn.innerHTML = origHtml;
        setTimeout(() => { progBox.classList.add('hidden'); progBar.style.width = '0%'; }, 2500);
    }
}

        async function ejecutarDevolucionFisicos() {
            const fechaHora = document.getElementById('af-evento').value;
            const rangosTexto = document.getElementById('af-dev-rangos').value.trim();
            const destinoEstado = document.getElementById('af-dev-destino').value;

            if (!fechaHora || !rangosTexto) {
                return showT('Selecciona el Evento e ingresa los IDs o rangos devueltos', true);
            }
            if (!confirm(`¿Cambiar el estado de los cartones físicos (${rangosTexto}) a "${destinoEstado}"?`)) return;

            const btn = document.getElementById('btn-dev-fisicos');
            const orig = btn.innerHTML;
            btn.innerHTML = 'Procesando...';
            btn.disabled = true;

            try {
                const r = await call('apiAnularFisicosDevueltos', { fechaHora, rangosTexto, destinoEstado });
                if (r && r.success) {
                    showT(r.message);
                    document.getElementById('af-dev-rangos').value = '';
                } else {
                    showT(r ? r.message : 'Error procesando devolución', true);
                }
            } catch (e) {
                showT('Error: ' + (e.message || e), true);
            } finally {
                btn.innerHTML = orig;
                btn.disabled = false;
            }
        }

        function abrirEstudioVisualFisicos() {
    if (!window.BingoVisualStudio) {
        return showT('El Estudio Visual Pro aún no está cargado. Recarga la página.', true);
    }
    const cfg = obtenerConfigImprenta();
    const guides = {
        grid: { x: cfg.gx, y: cfg.gy, w: cfg.gw, h: cfg.gh },
        id: cfg.showId ? { cx: cfg.idx, cy: cfg.idy } : null,
        qr: (cfg.qrEnable && cfg.qrPos === 'frente')
            ? { mode: 'center', cx: cfg.qrx, cy: cfg.qry, sizeRatio: cfg.qrMm / cfg.cardW }
            : null
    };

    window.BingoVisualStudio.open({
        title: `Estudio Visual Pro · Cartón Físico (${cfg.cardW.toFixed(0)}×${cfg.cardH.toFixed(0)} mm)`,
        subtitle: 'Diseña textos, insignias y logos, y arrastra las cajas de Matriz, #ID y QR',
        widthMm: cfg.cardW,
        heightMm: cfg.cardH,
        bgDataUrl: ImprentaState.canvaDataUrl || '',
        gridLabel: 'MATRIZ DE NÚMEROS',
        guides: guides,
        storageKey: 'bingoVisualProject_fisicos_' + (App.org ? App.org.codigo : 'DEFAULT'),
        onApply: (res) => {
            if (res.guides && res.guides.grid) {
                document.getElementById('cal-gx').value = (res.guides.grid.x * 100).toFixed(1);
                document.getElementById('cal-gy').value = (res.guides.grid.y * 100).toFixed(1);
                document.getElementById('cal-gw').value = (res.guides.grid.w * 100).toFixed(1);
                document.getElementById('cal-gh').value = (res.guides.grid.h * 100).toFixed(1);
            }
            if (res.guides && res.guides.id) {
                document.getElementById('cal-idx').value = (res.guides.id.cx * 100).toFixed(1);
                document.getElementById('cal-idy').value = (res.guides.id.cy * 100).toFixed(1);
            }
            if (res.guides && res.guides.qr && document.getElementById('cal-qrx')) {
                document.getElementById('cal-qrx').value = (res.guides.qr.cx * 100).toFixed(1);
                document.getElementById('cal-qry').value = (res.guides.qr.cy * 100).toFixed(1);
                document.getElementById('cal-qr-mm').value = Math.max(10, Math.round(res.guides.qr.sizeRatio * cfg.cardW));
            }

            ImprentaState.canvaFormat = 'JPEG';
            ImprentaState.canvaDataUrl = res.dataUrl;
            ImprentaState.canvaModificado = true;

            const img = new Image();
            img.onload = () => {
                ImprentaState.canvaImgObj = img;
                const lbl = document.getElementById('lbl-canva-file');
                if (lbl) lbl.textContent = '✨ Diseño creado en Estudio Visual Pro';
                actualizarPreviewCalibrador();
                showT('✨ Diseño aplicado. Pulsa el ícono Guardar (💾) para subirlo a la nube.');
            };
            img.src = res.dataUrl;
        }
    });
}