// =========================================================================
        // VERIFICADOR DUAL + BOLILLERO AUTOMÁTICO / MANUAL
        // =========================================================================
        let vMem = [], vLlamados = [], vOrden = [], vWins = new Set();
        let curGrid = [];
        let globalWinnersLog = [];
        let vModalidad = "75";
        let patDef = {};
        let activePatternKeys = new Set();

        // Estado del Bolillero Automático
        let modoCanto = 'manual'; // 'manual' o 'auto'
        let autoCallerTimer = null;
        let isAutoRunning = false;

        function cambiarModoCanto(modo) {
            modoCanto = modo;
            if (modo === 'manual') {
                pausarAutoCaller();
                // Móvil
                document.getElementById('btn-mode-man-m').className = "py-1.5 rounded-lg text-xs font-black bg-white text-blue-900 shadow-sm transition";
                document.getElementById('btn-mode-aut-m').className = "py-1.5 rounded-lg text-xs font-bold text-blue-200 hover:text-white transition";
                document.getElementById('box-manual-m').classList.remove('hidden');
                document.getElementById('box-auto-m').classList.add('hidden');
                document.getElementById('box-auto-m').classList.remove('flex');
                // Escritorio
                document.getElementById('btn-mode-man-d').className = "py-1.5 rounded-lg text-xs font-black bg-white text-blue-900 shadow-sm transition";
                document.getElementById('btn-mode-aut-d').className = "py-1.5 rounded-lg text-xs font-bold text-gray-600 hover:text-gray-900 transition";
                document.getElementById('box-manual-d').classList.remove('hidden');
                document.getElementById('box-auto-d').classList.add('hidden');
                document.getElementById('box-auto-d').classList.remove('flex');
            } else {
                // Móvil
                document.getElementById('btn-mode-aut-m').className = "py-1.5 rounded-lg text-xs font-black bg-emerald-400 text-gray-900 shadow-sm transition";
                document.getElementById('btn-mode-man-m').className = "py-1.5 rounded-lg text-xs font-bold text-blue-200 hover:text-white transition";
                document.getElementById('box-manual-m').classList.add('hidden');
                document.getElementById('box-auto-m').classList.remove('hidden');
                document.getElementById('box-auto-m').classList.add('flex');
                // Escritorio
                document.getElementById('btn-mode-aut-d').className = "py-1.5 rounded-lg text-xs font-black bg-indigo-600 text-white shadow-sm transition";
                document.getElementById('btn-mode-man-d').className = "py-1.5 rounded-lg text-xs font-bold text-gray-600 hover:text-gray-900 transition";
                document.getElementById('box-manual-d').classList.add('hidden');
                document.getElementById('box-auto-d').classList.remove('hidden');
                document.getElementById('box-auto-d').classList.add('flex');
            }
        }

        function sincronizarSegundosAuto(val) {
            let s = parseInt(val, 10);
            if (isNaN(s) || s < 1) s = 1;
            if (s > 60) s = 60;
            document.getElementById('v-auto-sec').value = s;
            document.getElementById('d-auto-sec').value = s;
            if (isAutoRunning) {
                pausarAutoCaller();
                iniciarAutoCaller();
            }
        }

        function sacarUnaBolaAlAzar() {
            const maxBola = (vModalidad === "90") ? 90 : 75;
            if (vLlamados.length >= maxBola) {
                pausarAutoCaller();
                return showT("¡Ya salieron todas las bolas del sorteo!", true);
            }
            const disponibles = [];
            for (let n = 1; n <= maxBola; n++) {
                if (!vLlamados.includes(n)) disponibles.push(n);
            }
            const randomIndex = Math.floor(Math.random() * disponibles.length);
            const bolaElegida = disponibles[randomIndex];
            procesarNuevaBola(bolaElegida);
        }

        function toggleAutoCaller() {
            if (isAutoRunning) {
                pausarAutoCaller();
            } else {
                iniciarAutoCaller();
            }
        }

        function iniciarAutoCaller() {
            const maxBola = (vModalidad === "90") ? 90 : 75;
            if (vLlamados.length >= maxBola) return showT("Ya salieron todas las bolas", true);

            let seg = parseInt(document.getElementById('d-auto-sec').value || document.getElementById('v-auto-sec').value, 10) || 4;
            if (seg < 1) seg = 1;

            isAutoRunning = true;
            actualizarBotonesAutoUI();

            // Sacar la primera bola inmediatamente al darle Play y luego cada X segundos
            sacarUnaBolaAlAzar();
            if (isAutoRunning) {
                autoCallerTimer = setInterval(() => {
                    sacarUnaBolaAlAzar();
                }, seg * 1000);
            }
        }

        function pausarAutoCaller() {
            isAutoRunning = false;
            if (autoCallerTimer) {
                clearInterval(autoCallerTimer);
                autoCallerTimer = null;
            }
            actualizarBotonesAutoUI();
        }

        function actualizarBotonesAutoUI() {
            const btnM = document.getElementById('btn-play-auto-m');
            const btnD = document.getElementById('btn-play-auto-d');
            const badgeD = document.getElementById('d-auto-status-badge');

            if (isAutoRunning) {
                if (btnM) {
                    btnM.className = "flex-1 bg-amber-500 hover:bg-amber-600 text-white font-black h-12 rounded-xl text-sm flex items-center justify-center gap-2 shadow animate-pulse";
                    btnM.innerHTML = '<i class="fa-solid fa-pause"></i> PAUSAR AUTO';
                }
                if (btnD) {
                    btnD.className = "w-full !h-11 bg-amber-500 hover:bg-amber-600 text-white font-black rounded-xl shadow text-xs flex items-center justify-center gap-2 transition animate-pulse";
                    btnD.innerHTML = '<i class="fa-solid fa-pause"></i> PAUSAR BOLILLERO AUTO';
                }
                if (badgeD) badgeD.classList.remove('hidden');
            } else {
                if (btnM) {
                    btnM.className = "flex-1 bg-emerald-500 hover:bg-emerald-400 text-white font-black h-12 rounded-xl text-sm flex items-center justify-center gap-2 shadow";
                    btnM.innerHTML = '<i class="fa-solid fa-play"></i> INICIAR AUTO';
                }
                if (btnD) {
                    btnD.className = "w-full !h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl shadow text-xs flex items-center justify-center gap-2 transition";
                    btnD.innerHTML = '<i class="fa-solid fa-play"></i> INICIAR BOLILLERO AUTO';
                }
                if (badgeD) badgeD.classList.add('hidden');
            }
        }

        const defaultPatterns = {
            "carton-lleno": { name: "Cartón Lleno", grid: [[true,true,true,true,true],[true,true,true,true,true],[true,true,true,true,true],[true,true,true,true,true],[true,true,true,true,true]] },
            "4-esquinas": { name: "4 Esquinas", grid: [[true,false,false,false,true],[false,false,false,false,false],[false,false,false,false,false],[false,false,false,false,false],[true,false,false,false,true]] },
            "letra-a": { name: "Letra A", grid: [[true,true,true,true,true],[true,false,false,false,true],[true,true,true,true,true],[true,false,false,false,true],[true,false,false,false,true]] },
            "letra-b": { name: "Letra B", grid: [[true,true,true,true,true],[true,false,false,false,true],[true,true,true,true,false],[true,false,false,false,true],[true,true,true,true,true]] },
            "letra-c": { name: "Letra C", grid: [[true,true,true,true,true],[true,false,false,false,false],[true,false,false,false,false],[true,false,false,false,false],[true,true,true,true,true]] },
            "letra-d": { name: "Letra D", grid: [[true,true,true,true,false],[false,true,false,false,true],[false,true,false,false,true],[false,true,false,false,true],[true,true,true,true,false]] },
            "letra-e": { name: "Letra E", grid: [[true,true,true,true,true],[true,false,false,false,false],[true,true,true,true,true],[true,false,false,false,false],[true,true,true,true,true]] },
            "letra-f": { name: "Letra F", grid: [[true,true,true,true,true],[true,false,false,false,false],[true,true,true,true,true],[true,false,false,false,false],[true,false,false,false,false]] },
            "letra-g": { name: "Letra G", grid: [[true,true,true,true,true],[true,false,false,false,false],[true,false,true,true,true],[true,false,false,false,true],[true,true,true,true,true]] },
            "letra-h": { name: "Letra H", grid: [[true,false,false,false,true],[true,false,false,false,true],[true,true,true,true,true],[true,false,false,false,true],[true,false,false,false,true]] },
            "letra-i": { name: "Letra I", grid: [[true,true,true,true,true],[false,false,true,false,false],[false,false,true,false,false],[false,false,true,false,false],[true,true,true,true,true]] },
            "letra-j": { name: "Letra J", grid: [[true,true,true,true,true],[false,false,true,false,false],[false,false,true,false,false],[true,false,true,false,false],[true,true,true,false,false]] },
            "letra-k": { name: "Letra K", grid: [[true,false,false,false,true],[true,false,false,true,false],[true,true,true,false,false],[true,false,false,true,false],[true,false,false,false,true]] },
            "letra-l": { name: "Letra L", grid: [[true,false,false,false,false],[true,false,false,false,false],[true,false,false,false,false],[true,false,false,false,false],[true,true,true,true,true]] },
            "letra-m": { name: "Letra M", grid: [[true,false,false,false,true],[true,true,false,true,true],[true,false,true,false,true],[true,false,true,false,true],[true,false,false,false,true]] },
            "letra-n": { name: "Letra N", grid: [[true,false,false,false,true],[true,true,false,false,true],[true,false,true,false,true],[true,false,false,true,true],[true,false,false,false,true]] },
            "letra-o": { name: "Letra O", grid: [[true,true,true,true,true],[true,false,false,false,true],[true,false,false,false,true],[true,false,false,false,true],[true,true,true,true,true]] },
            "letra-p": { name: "Letra P", grid: [[true,true,true,true,true],[true,false,false,false,true],[true,true,true,true,true],[true,false,false,false,false],[true,false,false,false,false]] },
            "letra-q": { name: "Letra Q", grid: [[true,true,true,true,true],[true,false,false,false,true],[true,false,true,false,true],[true,false,false,true,true],[true,true,true,true,true]] },
            "letra-r": { name: "Letra R", grid: [[true,true,true,true,true],[true,false,false,false,true],[true,true,true,true,false],[true,false,false,true,false],[true,false,false,false,true]] },
            "letra-s": { name: "Letra S", grid: [[true,true,true,true,true],[true,false,false,false,false],[true,true,true,true,true],[false,false,false,false,true],[true,true,true,true,true]] },
            "letra-t": { name: "Letra T", grid: [[true,true,true,true,true],[false,false,true,false,false],[false,false,true,false,false],[false,false,true,false,false],[false,false,true,false,false]] },
            "letra-u": { name: "Letra U", grid: [[true,false,false,false,true],[true,false,false,false,true],[true,false,false,false,true],[true,false,false,false,true],[true,true,true,true,true]] },
            "letra-v": { name: "Letra V", grid: [[true,false,false,false,true],[true,false,false,false,true],[true,false,false,false,true],[false,true,false,true,false],[false,false,true,false,false]] },
            "letra-w": { name: "Letra W", grid: [[true,false,false,false,true],[true,false,true,false,true],[true,false,true,false,true],[true,true,false,true,true],[true,false,false,false,true]] },
            "letra-x": { name: "Letra X", grid: [[true,false,false,false,true],[false,true,false,true,false],[false,false,true,false,false],[false,true,false,true,false],[true,false,false,false,true]] },
            "letra-y": { name: "Letra Y", grid: [[true,false,false,false,true],[false,true,false,true,false],[false,false,true,false,false],[false,false,true,false,false],[false,false,true,false,false]] },
            "letra-z": { name: "Letra Z", grid: [[true,true,true,true,true],[false,false,false,true,false],[false,false,true,false,false],[false,true,false,false,false],[true,true,true,true,true]] }
        };

        const defaultPatterns90 = {
            "90-1linea": { name: "1 Línea Horizontal", type: "rule90", lines: 1 },
            "90-2lineas": { name: "2 Líneas Horizontales", type: "rule90", lines: 2 },
            "90-bingo": { name: "Cartón Lleno (15 N°)", type: "rule90", lines: 3 }
        };

        function cargarPatronesMemoria() {
            const guardados = localStorage.getItem('bingoPatronesAppV1');
            patDef = guardados ? JSON.parse(guardados) : JSON.parse(JSON.stringify(defaultPatterns));
        }
        
        function restaurarPatrones() { 
            if(confirm("¿Seguro que deseas restaurar a las figuras originales?")) { 
                patDef = JSON.parse(JSON.stringify(defaultPatterns)); 
                localStorage.setItem('bingoPatronesAppV1', JSON.stringify(patDef)); 
                dibujarPatronesV(); 
                showT("Restaurados con éxito"); 
            } 
        }

        async function loadFechasVerificador() { 
            const s = document.getElementById('v-fecha'); 
            s.innerHTML = '<option>Buscando bingos vendidos...</option>'; 
            const r = await call('apiListarSorteosVendidos'); 
            s.innerHTML = '<option value="">-- Elige la fecha --</option>'; 
            for(let i=0; i<r.length; i++) s.innerHTML += '<option value="' + r[i] + '">' + r[i] + '</option>';
        }
        
        function resetVerificador() { 
            pausarAutoCaller();
            if(confirm("¿Seguro que deseas salir o cambiar de sorteo? Se reiniciarán las bolas cantadas de esta sesión.")) {
                document.getElementById('v-desktop-sala').classList.add('hidden');
                document.getElementById('v-game').classList.add('hidden'); 
                document.getElementById('v-setup').classList.remove('hidden'); 
                vLlamados = []; vOrden = []; globalWinnersLog = [];
                document.getElementById('v-fecha').value = "";
            }
        }

        function abrirVistaEscritorio() {
            document.getElementById('v-desktop-sala').classList.remove('hidden');
            setTimeout(() => document.getElementById('d-v-num')?.focus(), 100);
        }

        function cerrarVistaEscritorio() {
            document.getElementById('v-desktop-sala').classList.add('hidden');
        }

        function cambiarColorSala() {
            const hColor = document.getElementById('d-color-header')?.value;
            const mColor = document.getElementById('d-color-marker')?.value;
            if (hColor) document.documentElement.style.setProperty('--color-header', hColor);
            if (mColor) document.documentElement.style.setProperty('--color-marker', mColor);
            actUI();
        }

        function toggleDesktopSection(wrapId, iconId) {
            const wrap = document.getElementById(wrapId);
            const icon = document.getElementById(iconId);
            if (wrap.classList.contains('hidden')) {
                wrap.classList.remove('hidden');
                icon.classList.remove('-rotate-90');
            } else {
                wrap.classList.add('hidden');
                icon.classList.add('-rotate-90');
            }
        }

        function abrirTableroBroadcast() {
            const f = document.getElementById('v-fecha').value;
            if (!f) return showT('Elige primero el sorteo que vas a transmitir', true);
            const orgCod = App.org ? App.org.codigo : '';
            const url = `${PUBLIC_DOMAIN_URL}/broadcast.html?org=${encodeURIComponent(orgCod)}&fecha=${encodeURIComponent(f)}`;
            window.open(url, '_blank');
        }

        async function iniciarVerificador(modoVista = 'movil') { 
            const f = document.getElementById('v-fecha').value;
            if (!f) return showT('Elige la fecha del sorteo primero', true);

            pausarAutoCaller();
            const b1 = document.getElementById('btn-init-v');
            const b2 = document.getElementById('btn-init-v-desk');
            const o1 = b1.innerHTML, o2 = b2.innerHTML;
            b1.innerHTML = 'Cargando cartones vendidos...'; b1.disabled = true;
            b2.innerHTML = 'Cargando cartones vendidos...'; b2.disabled = true;

            try {
                const r = await call('apiCargarCartonesParaVerificar', f);
                if (r && r.success) {
                    vModalidad = String(r.modalidad || "75");
                    vLlamados = []; vOrden = []; vWins.clear();
                    vMem = [];
                    globalWinnersLog = [];

                    for (let i = 0; i < r.cartones.length; i++) {
                        let c = r.cartones[i];
                        if (vModalidad === "90") {
                            let m = Array.from({ length: 3 }, () => Array(9).fill(false));
                            vMem.push({ 
                                id: c.id, 
                                rows: c.rows, 
                                marked: m, 
                                won: new Set(),
                                comprador: c.cliente || "Anónimo",
                                vendedor: c.vendedor || "Anónimo"
                            });
                        } else {
                            let m = Array.from({ length: 5 }, () => Array(5).fill(false));
                            m[2][2] = true;
                            vMem.push({ 
                                id: c.id, 
                                rows: c.rows, 
                                marked: m, 
                                won: new Set(),
                                comprador: c.cliente || "Anónimo",
                                vendedor: c.vendedor || "Anónimo"
                            });
                        }
                    }

                    document.getElementById('v-cant-cartones').textContent = vMem.length;
                    document.getElementById('d-sala-cant-cartones').textContent = vMem.length;
                    document.getElementById('d-sala-fecha-txt').textContent = f;
                    document.getElementById('d-sala-badge').textContent = vModalidad === "90" ? "Modo 90 Bolas (3x9)" : "Modo 75 Bolas (5x5)";

                    document.getElementById('v-setup').classList.add('hidden');
                    document.getElementById('v-game').classList.remove('hidden');

                    const fuentePatrones = (vModalidad === "90") ? defaultPatterns90 : patDef;
                    const firstKey = Object.keys(fuentePatrones)[0];
                    activePatternKeys = new Set(firstKey ? [firstKey] : []);

                    dibujarTableroV();
                    dibujarPatronesV();
                    actUI();
                    renderWinnersLog();

                    if (modoVista === 'escritorio') {
                        abrirVistaEscritorio();
                    }
                } else {
                    showT(r.message, true);
                }
            } catch (e) {
                showT("Error al descargar cartones.", true);
            } finally {
                b1.innerHTML = o1; b1.disabled = false;
                b2.innerHTML = o2; b2.disabled = false;
            }
        }

        function dibujarTableroV() { 
            const bMovil = document.getElementById('v-board');
            const bDesk = document.getElementById('d-v-board');
            bMovil.innerHTML = '';
            bDesk.innerHTML = '';

            if (vModalidad === "90") {
                bMovil.className = "grid grid-cols-10 gap-1 text-center";
                bDesk.className = "grid grid-cols-10 gap-1 text-center";
                for (let n = 1; n <= 90; n++) {
                    [ { el: bMovil, prefix: 'bn-' }, { el: bDesk, prefix: 'dbn-' } ].forEach(target => {
                        const d = document.createElement('div');
                        d.className = 'board-num !w-6 !h-6 !text-[11px]';
                        d.id = target.prefix + n;
                        d.textContent = n;
                        d.onclick = function() { if (vLlamados.includes(n)) intentarBorrarBola(n); };
                        target.el.appendChild(d);
                    });
                }
            } else {
                bMovil.className = "grid grid-cols-5 gap-1 text-center";
                bDesk.className = "grid grid-cols-5 gap-1 text-center";
                let letras = ['B','I','N','G','O'];
                [bMovil, bDesk].forEach(board => {
                    for (let i = 0; i < letras.length; i++) {
                        const d = document.createElement('div');
                        d.className = 'font-black text-blue-900 mb-1 text-sm';
                        d.textContent = letras[i];
                        board.appendChild(d);
                    }
                });
                for (let i = 1; i <= 15; i++) {
                    for (let j = 0; j < 5; j++) {
                        const n = j * 15 + i;
                        [ { el: bMovil, prefix: 'bn-' }, { el: bDesk, prefix: 'dbn-' } ].forEach(target => {
                            const d = document.createElement('div');
                            d.className = 'board-num';
                            d.id = target.prefix + n;
                            d.textContent = n;
                            d.onclick = function() { if (vLlamados.includes(n)) intentarBorrarBola(n); };
                            target.el.appendChild(d);
                        });
                    }
                }
            }
        }

        function dibujarPatronesV() { 
            const bMovil = document.getElementById('v-patterns');
            const bDesk = document.getElementById('d-v-patterns');
            bMovil.innerHTML = '';
            bDesk.innerHTML = '';

            const fuentePatrones = (vModalidad === "90") ? defaultPatterns90 : patDef;
            let keys = Object.keys(fuentePatrones);

            for (let i = 0; i < keys.length; i++) {
                let k = keys[i];
                let pName = fuentePatrones[k].name;
                let isChecked = activePatternKeys.has(k) ? 'checked' : '';
                let btnEdit = (vModalidad === "90") ? '' : '<button onclick="abrirModalPatron(\'' + k + '\')" class="text-gray-400 hover:text-blue-600 px-2 py-1"><i class="fa-solid fa-pen"></i></button>';

                let dMov = document.createElement('div');
                dMov.className = "flex items-center justify-between p-2 bg-gray-50 rounded border gap-1";
                dMov.innerHTML = '<label class="flex items-center gap-2 flex-grow overflow-hidden cursor-pointer">' +
                              '<input type="checkbox" value="' + k + '" onchange="sincronizarPatronActivo(\'' + k + '\', this.checked)" class="v-pat-cb w-5 h-5 text-blue-600 rounded" ' + isChecked + '> ' +
                              '<span class="text-[11px] font-bold uppercase truncate text-gray-700">' + pName + '</span>' +
                              '</label>' + btnEdit;
                bMovil.appendChild(dMov);

                let dDesk = document.createElement('div');
                dDesk.className = "flex items-center justify-between p-1.5 hover:bg-gray-100 rounded transition";
                dDesk.innerHTML = '<label class="flex items-center gap-2 flex-grow overflow-hidden cursor-pointer">' +
                              '<input type="checkbox" value="' + k + '" onchange="sincronizarPatronActivo(\'' + k + '\', this.checked)" class="d-pat-cb w-4 h-4 text-blue-600 rounded" ' + isChecked + '> ' +
                              '<span class="text-xs font-bold truncate text-gray-700">' + pName + '</span>' +
                              '</label>' + btnEdit;
                bDesk.appendChild(dDesk);
            }
        }

        function sincronizarPatronActivo(key, checked) {
            if (checked) activePatternKeys.add(key);
            else activePatternKeys.delete(key);

            document.querySelectorAll(`.v-pat-cb[value="${key}"], .d-pat-cb[value="${key}"]`).forEach(cb => {
                cb.checked = checked;
            });

            if (vOrden.length > 0) {
                evaluarTodosLosCartones(false);
            }
        }

        function abrirModalPatron(id = null) { 
            const m = document.getElementById('modal-patron');
            m.classList.remove('hidden');
            m.style.display = 'flex'; 
            
            document.getElementById('mp-id').value = id || ''; 
            document.getElementById('mp-name').value = id ? patDef[id].name : ''; 
            document.getElementById('btn-mp-del').style.display = id ? 'block' : 'none'; 
            document.getElementById('mp-title').textContent = id ? 'Editar Patrón' : 'Nuevo Patrón'; 
            
            let gridHTML = ''; 
            curGrid = id ? JSON.parse(JSON.stringify(patDef[id].grid)) : Array(5).fill().map(() => Array(5).fill(false)); 
            curGrid[2][2] = true;
            
            for(let r=0; r<5; r++){ 
                for(let c=0; c<5; c++){ 
                    let isFree = (r===2 && c===2); 
                    let isActive = curGrid[r][c]; 
                    let bg = isFree ? 'bg-gray-300' : (isActive ? 'bg-blue-600 text-white' : 'bg-white text-gray-300'); 
                    let cursor = isFree ? 'cursor-not-allowed' : 'cursor-pointer';
                    let clickAccion = isFree ? '' : 'onclick="toggleModCel(' + r + ',' + c + ', this)"';
                    let texto = isFree ? 'FREE' : '';
                    gridHTML += '<div ' + clickAccion + ' class="h-10 border border-gray-200 rounded flex items-center justify-center text-[10px] font-black ' + bg + ' ' + cursor + ' transition-all">' + texto + '</div>'; 
                } 
            } 
            document.getElementById('mp-grid').innerHTML = gridHTML; 
        }

        function toggleModCel(r, c, el) { 
            if(r === 2 && c === 2) return; 
            curGrid[r][c] = !curGrid[r][c]; 
            if(curGrid[r][c]) { 
                el.classList.remove('bg-white', 'text-gray-300');
                el.classList.add('bg-blue-600', 'text-white'); 
            } else { 
                el.classList.remove('bg-blue-600', 'text-white');
                el.classList.add('bg-white', 'text-gray-300'); 
            } 
        }

        function guardarPatron() {
            const nombre = document.getElementById('mp-name').value.trim();
            const idExistente = document.getElementById('mp-id').value;
            if(!nombre) return showT("Asigna un nombre al patrón", true);
            
            const idFinal = idExistente || "p-" + Date.now();
            patDef[idFinal] = { name: nombre, grid: curGrid };
            localStorage.setItem('bingoPatronesAppV1', JSON.stringify(patDef));
            activePatternKeys.add(idFinal);
            
            cerrarModalPatron();
            dibujarPatronesV();
            showT("Patrón guardado correctamente");
        }

        function cerrarModalPatron() { 
            const modal = document.getElementById('modal-patron');
            modal.classList.remove('active'); 
            modal.style.display = 'none';
        }

        function borrarPatron() { 
            let id = document.getElementById('mp-id').value; 
            if(id && confirm("¿Eliminar este patrón?")) { 
                delete patDef[id]; 
                activePatternKeys.delete(id);
                localStorage.setItem('bingoPatronesAppV1', JSON.stringify(patDef)); 
                cerrarModalPatron(); 
                dibujarPatronesV(); 
                showT("Patrón eliminado"); 
            } 
        }

        function cantarBola() {
            const num = parseInt(document.getElementById('v-num').value, 10);
            procesarNuevaBola(num);
            document.getElementById('v-num').value = '';
            document.getElementById('v-num').focus();
        }

        function cantarBolaDesdeEscritorio() {
            const num = parseInt(document.getElementById('d-v-num').value, 10);
            procesarNuevaBola(num);
            document.getElementById('d-v-num').value = '';
            document.getElementById('d-v-num').focus();
        }

        document.addEventListener('DOMContentLoaded', () => {
            const dInput = document.getElementById('d-v-num');
            if (dInput) {
                dInput.addEventListener('keypress', (e) => {
                    if (e.key === 'Enter') cantarBolaDesdeEscritorio();
                });
            }
            const mInput = document.getElementById('v-num');
            if (mInput) {
                mInput.addEventListener('keypress', (e) => {
                    if (e.key === 'Enter') cantarBola();
                });
            }
        });

        // =========================================================================
        // MOTOR DE VOZ (WEB SPEECH API) Y ALERTA SONORA DE GANADOR (WEB AUDIO API)
        // =========================================================================
        let audioBingoActivo = true;
        let audioCtxBingo = null;

        function toggleAudioBingo() {
            audioBingoActivo = !audioBingoActivo;
            const btnM = document.getElementById('btn-audio-m');
            const btnD = document.getElementById('btn-audio-d');

            if (!audioBingoActivo && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
            }

            if (audioBingoActivo) {
                if (btnM) {
                    btnM.className = "bg-emerald-500 hover:bg-emerald-400 text-white px-2.5 py-1 rounded-full text-[10px] font-black flex items-center gap-1 shadow-sm transition";
                    btnM.innerHTML = '<i class="fa-solid fa-volume-high"></i> Audio ON';
                }
                if (btnD) {
                    btnD.className = "bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl text-xs font-black shadow-sm flex items-center gap-1.5 transition";
                    btnD.innerHTML = '<i class="fa-solid fa-volume-high"></i> Voz y Sonido: ON';
                }
                showT("🔊 Voz y alertas sonoras activadas");
            } else {
                if (btnM) {
                    btnM.className = "bg-gray-600 hover:bg-gray-500 text-gray-200 px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 shadow-sm transition";
                    btnM.innerHTML = '<i class="fa-solid fa-volume-xmark"></i> Mudo';
                }
                if (btnD) {
                    btnD.className = "bg-gray-200 hover:bg-gray-300 text-gray-700 px-3 py-1.5 rounded-xl text-xs font-bold shadow-sm flex items-center gap-1.5 transition";
                    btnD.innerHTML = '<i class="fa-solid fa-volume-xmark"></i> Voz y Sonido: OFF';
                }
                showT("🔇 Audio silenciado");
            }
        }

        function obtenerLetraColumna75(num) {
            if (num <= 15) return "B";
            if (num <= 30) return "I";
            if (num <= 45) return "N";
            if (num <= 60) return "G";
            return "O";
        }

        let voiceSessionId = 0;
        let voiceTimerId = null;

        function detenerVozActual() {
            voiceSessionId++;
            if (voiceTimerId) {
                clearTimeout(voiceTimerId);
                voiceTimerId = null;
            }
            if ('speechSynthesis' in window) {
                window.speechSynthesis.cancel();
            }
        }

        function cantarBolaPorVoz(num) {
            if (!audioBingoActivo || !('speechSynthesis' in window)) return;

            detenerVozActual();
            const miSesion = voiceSessionId;

            const cfgLang = I18N[getIdiomaActivo()] || I18N.es;
            const nombresDigitos = cfgLang.vozDigits;
            const pasosVoz = [];

            // Paso 1: Número completo (En 75 bolas incluye la letra, en 90 bolas dice directo el número)
            if (vModalidad === "75") {
                const letra = obtenerLetraColumna75(num);
                pasosVoz.push({ texto: `${letra}, ${num}`, pausaDespues: 380 });
            } else {
                pasosVoz.push({ texto: `${num}`, pausaDespues: 380 });
            }

            // Paso 2: Si tiene 2 dígitos (10 al 90), pronuncia cada dígito por separado con pausa humana
            if (num >= 10) {
                const digitos = String(num).split('');
                digitos.forEach((d, idx) => {
                    pasosVoz.push({
                        texto: nombresDigitos[parseInt(d, 10)],
                        pausaDespues: idx < digitos.length - 1 ? 260 : 0
                    });
                });
            }

            const voces = window.speechSynthesis.getVoices();
            const vozEspanol = voces.find(v => v.lang.startsWith('es'));

            function hablarPaso(index) {
                if (!audioBingoActivo || miSesion !== voiceSessionId || index >= pasosVoz.length) return;

                const paso = pasosVoz[index];
                const u = new SpeechSynthesisUtterance(paso.texto);
                u.lang = 'es-EC';
                u.rate = 0.92; // Velocidad natural humana
                u.pitch = 1.0;
                if (vozEspanol) u.voice = vozEspanol;

                u.onend = () => {
                    if (miSesion !== voiceSessionId) return;
                    if (index + 1 < pasosVoz.length) {
                        voiceTimerId = setTimeout(() => hablarPaso(index + 1), paso.pausaDespues);
                    }
                };

                window.speechSynthesis.speak(u);
            }

            hablarPaso(0);
        }

        function reproducirAlertaGanador() {
            if (!audioBingoActivo) return;

            // 1. Fanfarria musical generada con Web Audio API (Do5 - Mi5 - Sol5 - Do6)
            try {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (!audioCtxBingo) audioCtxBingo = new AudioCtx();
                if (audioCtxBingo.state === 'suspended') audioCtxBingo.resume();

                const notas = [
                    { freq: 523.25, start: 0.0, dur: 0.14 }, // Do5
                    { freq: 659.25, start: 0.15, dur: 0.14 }, // Mi5
                    { freq: 783.99, start: 0.30, dur: 0.14 }, // Sol5
                    { freq: 1046.50, start: 0.45, dur: 0.55 } // Do6 (Nota larga triunfal)
                ];

                notas.forEach(n => {
                    const osc = audioCtxBingo.createOscillator();
                    const gain = audioCtxBingo.createGain();
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(n.freq, audioCtxBingo.currentTime + n.start);

                    gain.gain.setValueAtTime(0.001, audioCtxBingo.currentTime + n.start);
                    gain.gain.exponentialRampToValueAtTime(0.35, audioCtxBingo.currentTime + n.start + 0.03);
                    gain.gain.exponentialRampToValueAtTime(0.001, audioCtxBingo.currentTime + n.start + n.dur);

                    osc.connect(gain);
                    gain.connect(audioCtxBingo.destination);

                    osc.start(audioCtxBingo.currentTime + n.start);
                    osc.stop(audioCtxBingo.currentTime + n.start + n.dur);
                });
            } catch (e) {
                console.warn("No se pudo iniciar Web Audio API:", e);
            }

            // 2. Anuncio de voz de ¡BINGO! tras sonar la fanfarria
            if ('speechSynthesis' in window) {
                setTimeout(() => {
                    window.speechSynthesis.cancel();
                    const anuncio = new SpeechSynthesisUtterance("¡Atención! ¡Bingo! ¡Tenemos cartón ganador!");
                    anuncio.lang = 'es-EC';
                    anuncio.rate = 1.05;
                    anuncio.pitch = 1.1;
                    const voces = window.speechSynthesis.getVoices();
                    const vozEspanol = voces.find(v => v.lang.startsWith('es'));
                    if (vozEspanol) anuncio.voice = vozEspanol;
                    window.speechSynthesis.speak(anuncio);
                }, 650);
            }
        }

        function procesarNuevaBola(num) {
            const maxBola = (vModalidad === "90") ? 90 : 75;
            if (isNaN(num) || num < 1 || num > maxBola) return showT('Número inválido (1-' + maxBola + ')', true);
            if (vLlamados.includes(num)) return showT('¡El número ' + num + ' ya salió!', true);

            vLlamados.push(num);
            vOrden.push(num);
            ultimaBolaCantada = num;

            marcarBolaEnCartones(num);
            actUI();
            cantarBolaPorVoz(num); // <-- Canta la bola en voz alta
            evaluarTodosLosCartones(false);

            if (vLlamados.length >= maxBola) {
                pausarAutoCaller();
            }
        }

        function marcarBolaEnCartones(num) {
            const maxR = (vModalidad === "90") ? 3 : 5;
            const maxC = (vModalidad === "90") ? 9 : 5;
            for (let i = 0; i < vMem.length; i++) {
                let carton = vMem[i];
                for (let r = 0; r < maxR; r++) {
                    for (let c = 0; c < maxC; c++) {
                        if (Number(carton.rows[r][c]) === num && carton.rows[r][c] !== "") {
                            carton.marked[r][c] = true;
                        }
                    }
                }
            }
        }

        function borrarBolaDesdeInputEscritorio() {
            const delInput = document.getElementById('d-v-del');
            const num = parseInt(delInput.value, 10);
            delInput.value = '';
            if (isNaN(num)) {
                if (vOrden.length > 0) {
                    intentarBorrarBola(vOrden[vOrden.length - 1]);
                } else {
                    showT("No hay bolas cantadas para borrar", true);
                }
            } else {
                if (!vLlamados.includes(num)) return showT(`La bola ${num} no ha sido cantada`, true);
                intentarBorrarBola(num);
            }
        }

        function cerrarModalDelete() { 
            const m = document.getElementById('modal-confirm-delete');
            m.classList.add('hidden');
            m.style.display = 'none';
        }

        function intentarBorrarBola(n) { 
            pausarAutoCaller();
            document.getElementById('del-num-text').textContent = n; 
            const m = document.getElementById('modal-confirm-delete');
            m.classList.remove('hidden');
            m.style.display = 'flex';
            
            document.getElementById('btn-confirm-del').onclick = function() { 
                vLlamados = vLlamados.filter(x => x !== n); 
                vOrden = vOrden.filter(x => x !== n); 
                ultimaBolaCantada = vOrden.length > 0 ? vOrden[vOrden.length - 1] : 0;
                
                reconstruirEstadoVerificador();
                cerrarModalDelete(); 
                showT("Bola " + n + " anulada y cartones recalculados"); 
            }; 
        }

        function reconstruirEstadoVerificador() {
            const maxR = (vModalidad === "90") ? 3 : 5;
            const maxC = (vModalidad === "90") ? 9 : 5;
            const patronesHistoricos = vMem.map(c => Array.from(c.won));

            vMem.forEach(c => {
                c.marked = Array.from({ length: maxR }, () => Array(maxC).fill(false));
                if (vModalidad !== "90") c.marked[2][2] = true;
                c.won = new Set();
            });

            vOrden.forEach(bola => marcarBolaEnCartones(bola));
            evaluarTodosLosCartones(true, patronesHistoricos);

            globalWinnersLog = globalWinnersLog.filter(w => {
                const cardObj = vMem.find(c => String(c.id) === String(w.id));
                return cardObj && cardObj.won.has(w.patKey);
            });

            actUI();
            renderWinnersLog();
        }

        function actUI() { 
            const maxBalls = vModalidad === "90" ? '90' : '75';
            const counterEl = document.getElementById('v-counter');
            if (counterEl && counterEl.parentElement) {
                counterEl.parentElement.innerHTML = '<span id="v-counter">' + vLlamados.length + '</span>/' + maxBalls + ' Bolas';
            }
            const dCounterEl = document.getElementById('d-sala-counter');
            if (dCounterEl) {
                dCounterEl.textContent = `${vLlamados.length}/${maxBalls}`;
            }

            let elements = document.querySelectorAll('.board-num');
            for(let i=0; i<elements.length; i++) elements[i].classList.remove('is-called', 'is-last-called');
            
            const last = vOrden.length > 0 ? vOrden[vOrden.length-1] : null; 
            
            for(let i=0; i<vLlamados.length; i++) {
                let n = vLlamados[i];
                ['bn-', 'dbn-'].forEach(prefix => {
                    const c = document.getElementById(prefix + n); 
                    if(c) { 
                        c.classList.add('is-called'); 
                        if(n === last) c.classList.add('is-last-called'); 
                    }
                });
            }
            
            const l5 = document.getElementById('v-last5'); 
            if (l5) {
                l5.innerHTML = ''; 
                let last5 = vOrden.slice(-5).reverse();
                for(let i=0; i<last5.length; i++) {
                    let n = last5[i]; 
                    let bgClass = (i === 0) ? 'bg-red-500 scale-110' : 'bg-blue-700 opacity-75';
                    let d = document.createElement('div');
                    d.className = "last-five-btn w-10 h-10 rounded-full flex items-center justify-center font-bold text-white shadow " + bgClass;
                    d.onclick = function() { intentarBorrarBola(n); }; 
                    d.textContent = n; 
                    l5.appendChild(d);
                }
            }

            const dHist = document.getElementById('d-called-history');
            if (dHist) {
                dHist.innerHTML = '';
                if (vOrden.length === 0) {
                    dHist.innerHTML = '<span class="text-xs text-gray-400 italic">Aún no se han cantado números...</span>';
                } else {
                    const reversed = [...vOrden].reverse();
                    reversed.forEach((n, idx) => {
                        const isLast = idx === 0;
                        const isRecent = idx < 5;
                        const ball = document.createElement('div');
                        ball.className = `flex-shrink-0 flex items-center justify-center font-black rounded-full shadow-sm transition-all cursor-pointer ${
                            isLast ? 'w-11 h-11 text-lg text-white ring-4 ring-red-200' :
                            isRecent ? 'w-9 h-9 text-sm text-white' : 'w-7 h-7 text-xs bg-gray-200 text-gray-600'
                        }`;
                        if (isLast) ball.style.backgroundColor = 'var(--color-last-marker)';
                        else if (isRecent) ball.style.backgroundColor = 'var(--color-header)';
                        ball.textContent = n;
                        ball.title = "Doble clic para anular la bola " + n;
                        ball.ondblclick = () => intentarBorrarBola(n);
                        dHist.appendChild(ball);
                    });
                    const scrollBox = document.getElementById('d-history-container');
                    if (scrollBox) scrollBox.scrollLeft = 0;
                }
            }

            const bigBall = document.getElementById('d-big-last-ball');
            if (bigBall) bigBall.textContent = last ? last : '--';
        }

        function checkWin90(carton, linesRequired) {
            let lineasCompletas = 0;
            for (let r = 0; r < 3; r++) {
                let numerosEnFila = 0;
                let marcadosEnFila = 0;
                for (let c = 0; c < 9; c++) {
                    let val = carton.rows[r][c];
                    if (val !== "" && val !== null && val !== 0) {
                        numerosEnFila++;
                        if (carton.marked[r][c]) marcadosEnFila++;
                    }
                }
                if (numerosEnFila > 0 && marcadosEnFila === numerosEnFila) {
                    lineasCompletas++;
                }
            }
            return lineasCompletas >= linesRequired;
        }

        function checkWin(marked, pattern) { 
            for(let r=0; r<5; r++) { 
                for(let c=0; c<5; c++) { 
                    if(pattern[r][c] && !marked[r][c]) return false; 
                } 
            } 
            return true; 
        }

        let listaGanadoresActual = []; 
        let indiceGanadorActual = 0; 
        let ultimaBolaCantada = 0;

        function evaluarTodosLosCartones(silent = false, patronesHistoricos = []) {
            let winsNow = [];
            const num = ultimaBolaCantada;

            for (let i = 0; i < vMem.length; i++) {
                let carton = vMem[i];
                let keysToEvaluate = new Set(activePatternKeys);
                if (patronesHistoricos.length > 0 && patronesHistoricos[i]) {
                    patronesHistoricos[i].forEach(pk => keysToEvaluate.add(pk));
                }

                keysToEvaluate.forEach(pk => {
                    if (carton.won.has(pk)) return;

                    if (vModalidad === "90") {
                        let rule = defaultPatterns90[pk];
                        if (rule && checkWin90(carton, rule.lines)) {
                            carton.won.add(pk);
                            const winObj = { 
                                id: carton.id, 
                                patKey: pk,
                                pat: rule.name, 
                                bola: num, 
                                rows: carton.rows, 
                                marked: carton.marked,
                                comprador: carton.comprador,
                                vendedor: carton.vendedor
                            };
                            if (!silent) {
                                winsNow.push(winObj);
                                globalWinnersLog.unshift(winObj);
                            }
                        }
                    } else {
                        if (patDef[pk] && checkWin(carton.marked, patDef[pk].grid)) {
                            carton.won.add(pk);
                            const winObj = { 
                                id: carton.id, 
                                patKey: pk,
                                pat: patDef[pk].name, 
                                bola: num, 
                                rows: carton.rows, 
                                marked: carton.marked,
                                comprador: carton.comprador,
                                vendedor: carton.vendedor
                            };
                            if (!silent) {
                                winsNow.push(winObj);
                                globalWinnersLog.unshift(winObj);
                            }
                        }
                    }
                });
            }

            if (winsNow.length > 0) {
                // PAUSA AUTOMÁTICA DEL BOLILLERO CUANDO ALGUIEN CANTA ¡BINGO!
                pausarAutoCaller();
                renderWinnersLog();
                iniciarVisualizacionGanadores(winsNow);
            }
        }

        function construirHtmlMatrizCarton(rows, marked, bolaGanadora) {
            if (vModalidad === "90") {
                const colHeaders = ['1-9','10-19','20-29','30-39','40-49','50-59','60-69','70-79','80-90'];
                let html = '<div class="bingo-card-90 bg-white mt-2 shadow-sm">';
                colHeaders.forEach(h => {
                    html += `<div class="custom-header-bg text-[9px] font-bold py-1 text-center">${h}</div>`;
                });
                for (let r = 0; r < 3; r++) {
                    for (let c = 0; c < 9; c++) {
                        let val = rows[r][c];
                        let isEmpty = (val === "" || val === null || val === 0);
                        let isM = marked[r][c];
                        let isL = (!isEmpty && Number(val) === Number(bolaGanadora));

                        let classes = "bingo-cell-90 text-gray-800 ";
                        if (isEmpty) classes += "is-empty-90 ";
                        if (isM) classes += "is-marked ";
                        if (isL) classes += "is-last-marked ";

                        html += '<div class="' + classes + '"><span>' + (isEmpty ? '' : val) + '</span></div>';
                    }
                }
                html += '</div>';
                return html;
            } else {
                let html = '<div class="bingo-card bg-white mt-2 shadow-sm"><div class="col-span-5 grid grid-cols-5 text-white custom-header-bg font-bold py-1 text-center"><div>B</div><div>I</div><div>N</div><div>G</div><div>O</div></div>';
                for (let r = 0; r < 5; r++) {
                    for (let c = 0; c < 5; c++) {
                        let isF = (r === 2 && c === 2);
                        let isM = marked[r][c];
                        let isL = Number(rows[r][c]) === Number(bolaGanadora);

                        let classes = "bingo-cell text-gray-800 ";
                        if (isF) classes += "is-free ";
                        if (isM) classes += "is-marked ";
                        if (isL) classes += "is-last-marked ";

                        let text = isF ? "FREE" : rows[r][c];
                        html += '<div class="' + classes + '"><span>' + text + '</span></div>';
                    }
                }
                html += '</div>';
                return html;
            }
        }

        function renderWinnersLog() {
            const logDiv = document.getElementById('v-winners-log');
            const dLogDiv = document.getElementById('d-v-winners-log');
            const dGrid = document.getElementById('d-winners-cards-grid');
            const dWaitBox = document.getElementById('d-waiting-winners-box');
            const dWinSec = document.getElementById('d-winners-section');

            document.getElementById('c-wins').textContent = globalWinnersLog.length + " premios";
            if (document.getElementById('d-c-wins')) {
                document.getElementById('d-c-wins').textContent = globalWinnersLog.length;
            }
            
            if (globalWinnersLog.length === 0) {
                const emptyMsg = '<div class="p-4 text-center text-xs text-gray-400">Sin ganadores aún.</div>';
                logDiv.innerHTML = emptyMsg;
                if (dLogDiv) dLogDiv.innerHTML = emptyMsg;
                if (dGrid) dGrid.innerHTML = '';
                if (dWaitBox) dWaitBox.classList.remove('hidden');
                if (dWinSec) dWinSec.classList.add('hidden');
                return;
            }
            
            if (dWaitBox) dWaitBox.classList.add('hidden');
            if (dWinSec) dWinSec.classList.remove('hidden');

            let htmlList = '';
            let htmlCardsDesktop = '';

            globalWinnersLog.forEach((w, index) => {
                htmlList += `
                <div onclick="verGanadorDesdeHistorial(${index})" class="py-2.5 border-b border-gray-100 hover:bg-green-50 transition px-2 cursor-pointer rounded">
                    <div class="flex justify-between items-center mb-1">
                        <span class="font-black text-blue-700 text-base">#${String(w.id).padStart(4, '0')}</span>
                        <span class="text-[10px] font-bold px-2 py-0.5 bg-green-100 text-green-800 rounded-full uppercase">${w.pat}</span>
                        <span class="text-[10px] text-red-600 font-black">BOLA ${w.bola}</span>
                    </div>
                    <div class="flex flex-col text-[11px] text-gray-600 leading-tight">
                        <span><i class="fa-solid fa-user text-[9px] mr-1"></i><b>Cliente:</b> ${w.comprador || 'Anónimo'}</span>
                        <span><i class="fa-solid fa-id-badge text-[9px] mr-1"></i><b>Vende:</b> ${w.vendedor || 'Anónimo'}</span>
                    </div>
                </div>`;

                const cardObj = vMem.find(c => String(c.id) === String(w.id));
                const rowsUsar = cardObj ? cardObj.rows : w.rows;
                const markedUsar = cardObj ? cardObj.marked : w.marked;

                htmlCardsDesktop += `
                <div class="bg-white rounded-2xl shadow-md border-2 border-green-400 overflow-hidden p-4 flex flex-col justify-between transition hover:shadow-lg">
                    <div>
                        <div class="flex justify-between items-center border-b border-gray-100 pb-2 mb-2">
                            <span class="text-xl font-black text-gray-900">Cartón #${String(w.id).padStart(4, '0')}</span>
                            <span class="bg-red-600 text-white text-xs font-black px-2.5 py-1 rounded-full shadow-sm">Bola #${w.bola}</span>
                        </div>
                        <div class="bg-green-50 border border-green-200 rounded-xl p-2.5 mb-2 text-xs">
                            <div class="font-black text-green-800 uppercase text-center mb-1">🏆 Premio: ${w.pat}</div>
                            <div class="text-gray-700 truncate">👤 <b>Cliente:</b> ${w.comprador || 'Anónimo'}</div>
                            <div class="text-gray-600 truncate">🏷️ <b>Vendedor:</b> ${w.vendedor || 'Anónimo'}</div>
                        </div>
                    </div>
                    <div class="overflow-x-auto pb-1">
                        ${construirHtmlMatrizCarton(rowsUsar, markedUsar, w.bola)}
                    </div>
                </div>`;
            });

            logDiv.innerHTML = htmlList;
            if (dLogDiv) dLogDiv.innerHTML = htmlList;
            if (dGrid) dGrid.innerHTML = htmlCardsDesktop;
        }

        function verGanadorDesdeHistorial(idx) {
            if (!globalWinnersLog[idx]) return;
            iniciarVisualizacionGanadores([globalWinnersLog[idx]]);
        }

        function iniciarVisualizacionGanadores(ganadores) { 
            pausarAutoCaller();
            reproducirAlertaGanador(); // <-- Toca la trompeta/fanfarria y anuncia ¡BINGO!
            listaGanadoresActual = ganadores; 
            indiceGanadorActual = 0; 
            dibujarGanadorActual(); 
            document.getElementById('modal-winner').classList.remove('hidden'); 
        }

        function dibujarGanadorActual() {
            const winData = listaGanadoresActual[indiceGanadorActual];
            const navDiv = document.getElementById('w-navigation');

            if (listaGanadoresActual.length > 1) {
                navDiv.classList.add('is-multiple');
                document.getElementById('w-counter-text').textContent = (indiceGanadorActual + 1) + " de " + listaGanadoresActual.length;
            } else {
                navDiv.classList.remove('is-multiple');
            }

            document.getElementById('w-id').textContent = String(winData.id).padStart(4, '0');
            document.getElementById('w-patron').textContent = winData.pat;
            document.getElementById('w-comprador').textContent = winData.comprador || 'Anónimo';
            document.getElementById('w-vendedor').textContent = winData.vendedor || 'Anónimo';

            const bolaRef = winData.bola || ultimaBolaCantada;
            document.getElementById('w-render').innerHTML = construirHtmlMatrizCarton(winData.rows, winData.marked, bolaRef);
        }

        function ganadorSiguiente() { if(listaGanadoresActual.length <= 1) return; indiceGanadorActual = (indiceGanadorActual + 1) % listaGanadoresActual.length; dibujarGanadorActual(); }
        function ganadorAnterior() { if(listaGanadoresActual.length <= 1) return; indiceGanadorActual = (indiceGanadorActual - 1 + listaGanadoresActual.length) % listaGanadoresActual.length; dibujarGanadorActual(); }
        function cerrarGanadorModal() { 
            document.getElementById('modal-winner').classList.add('hidden'); 
            listaGanadoresActual = []; 
            indiceGanadorActual = 0; 
            if (!document.getElementById('v-desktop-sala').classList.contains('hidden')) {
                document.getElementById('d-v-num').focus();
            } else {
                document.getElementById('v-num').focus();
            }
        }
