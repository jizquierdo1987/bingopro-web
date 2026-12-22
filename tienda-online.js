(function () {
  const StoreState = {
    mounted: false,
    config: {
      activa: false,
      titulo: 'Compra tus Cartones Oficiales',
      subtitulo: 'Selecciona tu sorteo, realiza el pago y sube tu comprobante.',
      whatsappSoporte: '',
      instrucciones: 'Una vez verificado tu pago, recibirás tus cartones oficiales en PDF por WhatsApp.',
      permitirSuerte: true,
      copiaAdminPrincipal: false,
      cuentas: []
    },
    pedidos: [],
    filtroEstado: 'PENDIENTE',
    pedidoRechazandoId: null,
    editCuentaIdx: -1,
    ncQrBase64: '',
    ecQrBase64: '',
    ecClearQr: false
  };

  function getAppRef() {
    try {
      if (typeof App !== 'undefined' && App) return App;
    } catch (_) {}
    return window.App || null;
  }

  function hasMultiAprobador() {
    const app = getAppRef();
    return Boolean(app && app.org && app.org.permisos && app.org.permisos.permiteMultiAprobador === true);
  }

  function getTiendaPublicUrl() {
    const base = String((window.BINGO_CONFIG && window.BINGO_CONFIG.PUBLIC_DOMAIN_URL) || window.location.origin).replace(/\/$/, '');
    const app = getAppRef();
    const cod = (app && app.org && app.org.codigo) ? app.org.codigo : '';
    return `${base}/comprar.html?org=${encodeURIComponent(cod)}`;
  }

  function escHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function mount(containerId = 'adm-tienda') {
    const host = document.getElementById(containerId);
    if (!host) return;

    const app = getAppRef();
    if (!app || !app.org || !app.org.permisos || app.org.permisos.permiteTiendaOnline !== true) {
      host.innerHTML = `
        <div class="bg-white p-6 rounded-3xl border border-amber-200 text-center space-y-2">
          <div class="text-3xl">🔒</div>
          <h3 class="font-black text-gray-900">Módulo Tienda Online no incluido en tu plan</h3>
          <p class="text-xs text-gray-500">Solicita al administrador de la plataforma activar <b>Tienda Online</b> en tu organización para vender 24/7 con comprobantes.</p>
        </div>`;
      return;
    }

    if (!StoreState.mounted || !document.getElementById('to-url-input')) {
      host.innerHTML = renderShellHtml();
      StoreState.mounted = true;
    }

    const urlInput = document.getElementById('to-url-input');
    const openBtn = document.getElementById('to-btn-open-url');
    const url = getTiendaPublicUrl();
    if (urlInput) urlInput.value = url;
    if (openBtn) openBtn.href = url;

    cargarTodo();
  }

  function renderShellHtml() {
    return `
      <div class="space-y-4">
        <!-- BARRA SUPERIOR: ENLACE PÚBLICO Y ESTADO -->
        <div class="bg-white p-4 sm:p-5 rounded-3xl shadow-sm border border-gray-100 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 class="text-lg font-black text-gray-900 flex items-center gap-2">
                <i class="fa-solid fa-store text-emerald-600"></i> Tienda de Venta Online (24/7)
              </h3>
              <p class="text-xs text-gray-500">Comparte tu enlace público para que los clientes paguen y suban su comprobante; tú verificas y despachas en 1 clic.</p>
            </div>
            <label class="flex items-center gap-2.5 bg-emerald-50 border border-emerald-200 px-3.5 py-2 rounded-2xl cursor-pointer">
              <input type="checkbox" id="to-cfg-activa" onchange="window.BingoTiendaOnline.guardarConfig(true)">
              <span id="to-cfg-activa-lbl" class="text-xs font-black text-emerald-900">Tienda Pausada</span>
            </label>
          </div>

          <div class="flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200 p-2 rounded-2xl">
            <input type="text" id="to-url-input" readonly class="!mb-0 !h-10 flex-1 min-w-[200px] text-xs font-mono font-bold bg-white border-slate-200">
            <button type="button" onclick="window.BingoTiendaOnline.copiarLink()" class="px-3.5 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center gap-1.5 shadow-sm transition">
              <i class="fa-regular fa-copy"></i> Copiar Link
            </button>
            <a id="to-btn-open-url" href="#" target="_blank" rel="noopener noreferrer" class="px-3.5 h-10 rounded-xl bg-slate-800 hover:bg-black text-white font-bold text-xs flex items-center gap-1.5 transition">
              <i class="fa-solid fa-arrow-up-right-from-square"></i> Abrir
            </a>
            <button type="button" onclick="window.BingoTiendaOnline.abrirModalQr()" class="px-3 h-10 rounded-xl bg-indigo-100 hover:bg-indigo-200 text-indigo-800 font-black text-xs flex items-center gap-1.5 transition">
              <i class="fa-solid fa-qrcode"></i> QR
            </button>
          </div>
        </div>

        <!-- 2 COLUMNAS EN ESCRITORIO: IZQUIERDA PEDIDOS | DERECHA CUENTAS Y CONFIG -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">

          <!-- BANDEJA DE PEDIDOS ONLINE -->
          <div class="lg:col-span-7 bg-white p-4 sm:p-5 rounded-3xl shadow-sm border border-gray-100 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
              <div class="flex items-center gap-2">
                <h4 class="font-black text-sm text-gray-900 uppercase tracking-wide">
                  <i class="fa-solid fa-inbox text-amber-500 mr-1"></i> Bandeja de Pedidos Online
                </h4>
                <span id="to-badge-pendientes-inner" class="px-2 py-0.5 rounded-full text-[11px] font-black bg-amber-100 text-amber-800">0 pendientes</span>
              </div>
              <div class="flex items-center gap-1.5">
                <select id="to-filtro-estado" onchange="window.BingoTiendaOnline.cambiarFiltro(this.value)" class="!mb-0 !h-9 !w-auto px-2.5 text-xs font-bold bg-slate-50 border-slate-200">
                  <option value="PENDIENTE">Pendientes</option>
                  <option value="APROBADO">Aprobados</option>
                  <option value="RECHAZADO">Rechazados</option>
                  <option value="TODOS">Todos</option>
                </select>
                <button type="button" onclick="window.BingoTiendaOnline.cargarPedidos()" class="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center text-xs transition" title="Actualizar pedidos">
                  <i class="fa-solid fa-rotate-right"></i>
                </button>
              </div>
            </div>

            <div id="to-cuadre-cuentas" class="hidden"></div>
            <div id="to-lista-pedidos" class="space-y-3 max-h-[640px] overflow-y-auto pr-1">
              <div class="p-6 text-center text-xs text-gray-400">Cargando pedidos online...</div>
            </div>
          </div>

          <!-- CONFIGURACIÓN DE CUENTAS DE COBRO Y TEXTOS -->
          <div class="lg:col-span-5 bg-white p-4 sm:p-5 rounded-3xl shadow-sm border border-gray-100 space-y-4">
            <div class="flex items-center justify-between border-b pb-2.5">
              <h4 class="font-black text-sm text-gray-900 uppercase tracking-wide">
                <i class="fa-solid fa-building-columns text-emerald-600 mr-1"></i> Cuentas de Cobro y Textos
              </h4>
              <button type="button" id="to-btn-save-cfg" onclick="window.BingoTiendaOnline.guardarConfig(false)" class="px-3.5 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-sm transition">
                💾 Guardar
              </button>
            </div>

            <!-- Cuentas configuradas -->
            <div class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-black uppercase text-gray-600">Cuentas Bancarias / PayPal</span>
                <button type="button" onclick="window.BingoTiendaOnline.toggleFormNuevaCuenta()" class="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px] border border-indigo-200">
                  + Agregar Cuenta
                </button>
              </div>

              <!-- Formulario inline para agregar cuenta -->
              <div id="to-form-cuenta" class="hidden p-3 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                <div class="grid grid-cols-2 gap-2">
                  <select id="to-nc-tipo" onchange="window.BingoTiendaOnline.adaptarCamposTipoCuenta('to-nc')" class="!mb-0 !h-9 text-xs font-bold bg-white">
                    <option value="Banco Local">🏦 Banco Local</option>
                    <option value="Billetera Digital">📱 DeUna / PeiGo / Billetera</option>
                    <option value="PayPal">💳 PayPal</option>
                    <option value="Otro">💵 Otro método</option>
                  </select>
                  <input type="text" id="to-nc-entidad" placeholder="Entidad (Ej: Banco Pichincha)" class="!mb-0 !h-9 text-xs font-bold bg-white">
                </div>
                <div class="grid grid-cols-2 gap-2">
                  <input type="text" id="to-nc-tipocuenta" placeholder="Tipo (Ahorros / Corriente)" class="!mb-0 !h-9 text-xs bg-white">
                  <input type="text" id="to-nc-numero" placeholder="N.° Cuenta o Celular" class="!mb-0 !h-9 text-xs font-mono font-bold bg-white">
                </div>
                <div class="grid grid-cols-2 gap-2">
                  <input type="text" id="to-nc-titular" placeholder="Nombre del Titular" class="!mb-0 !h-9 text-xs bg-white">
                  <input type="text" id="to-nc-id" placeholder="Cédula / RUC (Opcional)" class="!mb-0 !h-9 text-xs font-mono bg-white">
                </div>
                <input type="url" id="to-nc-link" placeholder="Link de pago opcional (Ej: https://paypal.me/...)" class="!mb-0 !h-9 text-xs bg-white">
                <input type="text" id="to-nc-nota" placeholder="Nota corta opcional (Ej: Enviar captura legible)" class="!mb-0 !h-9 text-xs bg-white">
                <div class="p-2.5 rounded-xl bg-white border border-indigo-200 space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[10px] font-black uppercase text-indigo-900 flex items-center gap-1">
                      <i class="fa-solid fa-qrcode text-indigo-600"></i> Imagen QR de Cobro (DeUna / Banco)
                    </span>
                    <button type="button" id="to-nc-qr-clear" onclick="window.BingoTiendaOnline.quitarQrFormulario('to-nc')" class="hidden text-[10px] font-bold text-red-600 hover:underline">Quitar QR</button>
                  </div>
                  <div class="flex items-center gap-2">
                    <input type="file" id="to-nc-qr-file" accept="image/*" class="hidden" onchange="window.BingoTiendaOnline.seleccionarQrCuenta(this, 'to-nc')">
                    <button type="button" onclick="document.getElementById('to-nc-qr-file').click()" class="flex-1 h-9 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold text-[11px] flex items-center justify-center gap-1.5 transition">
                      <i class="fa-solid fa-cloud-arrow-up"></i> <span id="to-nc-qr-lbl">Subir captura del QR (Opcional)</span>
                    </button>
                    <img id="to-nc-qr-prev" alt="QR" class="hidden w-11 h-11 object-contain rounded-lg border border-indigo-200 bg-white p-0.5 shrink-0">
                  </div>
                </div>
                <div id="to-nc-multi-box" class="hidden p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                  <div class="text-[10px] font-black uppercase text-emerald-800 flex items-center gap-1">
                    <i class="fa-solid fa-user-shield"></i> Aprobador WhatsApp de esta cuenta (Plus)
                  </div>
                  <div class="grid grid-cols-2 gap-2">
                    <input type="tel" id="to-nc-wa-aprob" placeholder="WhatsApp ej: 59398..." class="!mb-0 !h-9 text-xs font-mono font-bold bg-white">
                    <input type="text" id="to-nc-responsable" placeholder="Alias / Tesorero (Ej: Carlos)" class="!mb-0 !h-9 text-xs bg-white">
                  </div>
                  <div class="text-[10px] text-emerald-700">Si lo dejas vacío, los comprobantes de esta cuenta se enviarán al Administrador Principal.</div>
                </div>
                <div class="flex gap-2 pt-1">
                  <button type="button" onclick="window.BingoTiendaOnline.toggleFormNuevaCuenta(false)" class="flex-1 h-9 rounded-xl bg-white border border-gray-300 text-gray-700 font-bold text-xs">Cancelar</button>
                  <button type="button" onclick="window.BingoTiendaOnline.agregarCuentaLista()" class="flex-1 h-9 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs">Agregar a lista</button>
                </div>
              </div>

              <div id="to-lista-cuentas" class="space-y-2"></div>
            </div>

            <!-- Datos generales de la página -->
            <div class="pt-3 border-t border-gray-100 space-y-2.5">
              <div>
                <label class="block text-[10px] font-bold text-gray-500 mb-1">WhatsApp de Soporte / Confirmación (con cód. país)</label>
                <input type="tel" id="to-cfg-wa" placeholder="Ej: 593984885933" class="!mb-0 !h-10 text-xs font-bold">
              </div>
              <div>
                <label class="block text-[10px] font-bold text-gray-500 mb-1">Título en la página de compra</label>
                <input type="text" id="to-cfg-titulo" placeholder="Compra tus Cartones Oficiales" class="!mb-0 !h-10 text-xs font-bold">
              </div>
              <div>
                <label class="block text-[10px] font-bold text-gray-500 mb-1">Subtítulo</label>
                <input type="text" id="to-cfg-subtitulo" placeholder="Selecciona tu sorteo, paga y sube tu comprobante." class="!mb-0 !h-10 text-xs">
              </div>
              <div>
                <label class="block text-[10px] font-bold text-gray-500 mb-1">Instrucciones finales</label>
                <textarea id="to-cfg-instrucciones" rows="2" class="!mb-0 text-xs"></textarea>
              </div>
              <label class="flex items-center justify-between bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-xs font-bold text-gray-700 cursor-pointer">
                <span>🍀 Permitir elegir N° de la Suerte</span>
                <input type="checkbox" id="to-cfg-suerte" checked>
              </label>
              <label id="to-cfg-copia-wrap" class="hidden flex items-center justify-between bg-emerald-50 p-2.5 rounded-xl border border-emerald-200 text-xs font-bold text-emerald-900 cursor-pointer">
                <span>📩 Copia al Admin Principal cuando otro aprobador reciba un comprobante</span>
                <input type="checkbox" id="to-cfg-copia-admin">
              </label>
              <div id="to-multi-upsell" class="hidden p-2.5 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-[11px] text-slate-600">
                <i class="fa-solid fa-users-gear text-indigo-500 mr-1"></i> <b>Plus Multi-Aprobador:</b> solicita al administrador de la plataforma activar este complemento para asignar un WhatsApp aprobador distinto a cada cuenta bancaria.
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- MODAL VISOR DE COMPROBANTE -->
      <div id="to-modal-comp" class="fixed inset-0 z-[95] hidden bg-slate-950/85 backdrop-blur-sm items-center justify-center p-4" onclick="if(event.target===this) window.BingoTiendaOnline.cerrarModalComprobante()">
        <div class="bg-white rounded-3xl max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
          <div class="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
            <div>
              <h4 id="to-mc-titulo" class="font-black text-sm">Comprobante de Pago</h4>
              <p id="to-mc-sub" class="text-[11px] text-slate-300">--</p>
            </div>
            <button type="button" onclick="window.BingoTiendaOnline.cerrarModalComprobante()" class="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold">✕</button>
          </div>
          <div id="to-mc-body" class="p-4 overflow-y-auto flex-1 flex items-center justify-center bg-slate-100 min-h-[260px]">
            <span class="text-xs text-gray-500">Cargando comprobante...</span>
          </div>
          <div class="px-5 py-3 bg-gray-50 border-t flex items-center justify-between gap-2">
            <a id="to-mc-drive-link" href="#" target="_blank" rel="noopener noreferrer" class="text-xs font-bold text-blue-600 hover:underline">
              <i class="fa-solid fa-up-right-from-square mr-1"></i> Abrir en Drive
            </a>
            <button type="button" onclick="window.BingoTiendaOnline.cerrarModalComprobante()" class="px-4 h-9 rounded-xl bg-slate-900 text-white font-bold text-xs">Cerrar</button>
          </div>
        </div>
      </div>

      <!-- MODAL RECHAZAR PEDIDO -->
      <div id="to-modal-rechazar" class="fixed inset-0 z-[95] hidden bg-slate-950/75 backdrop-blur-sm items-center justify-center p-4" onclick="if(event.target===this) window.BingoTiendaOnline.cerrarModalRechazar()">
        <div class="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl space-y-3">
          <h4 class="font-black text-base text-gray-900">❌ Rechazar Pedido <span id="to-mr-id" class="text-red-600 font-mono">--</span></h4>
          <p class="text-xs text-gray-500">Elige un motivo rápido o escribe uno personalizado:</p>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" onclick="document.getElementById('to-mr-motivo').value='Comprobante ilegible o borroso'" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700">Ilegible</button>
            <button type="button" onclick="document.getElementById('to-mr-motivo').value='Monto incompleto respecto al total'" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700">Monto incompleto</button>
            <button type="button" onclick="document.getElementById('to-mr-motivo').value='Transferencia aún no refleja en cuenta'" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700">No refleja en banco</button>
            <button type="button" onclick="document.getElementById('to-mr-motivo').value='Comprobante duplicado'" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700">Duplicado</button>
          </div>
          <input type="text" id="to-mr-motivo" placeholder="Escribe el motivo del rechazo..." class="!mb-0 !h-10 text-xs font-bold">
          <div class="grid grid-cols-2 gap-2 pt-1">
            <button type="button" onclick="window.BingoTiendaOnline.cerrarModalRechazar()" class="h-10 rounded-xl bg-gray-200 text-gray-800 font-bold text-xs">Cancelar</button>
            <button type="button" id="to-mr-btn-ok" onclick="window.BingoTiendaOnline.confirmarRechazo()" class="h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs">Confirmar Rechazo</button>
          </div>
        </div>
      </div>

      <!-- MODAL QR DE TIENDA -->
      <div id="to-modal-qr" class="fixed inset-0 z-[95] hidden bg-slate-950/75 backdrop-blur-sm items-center justify-center p-4" onclick="if(event.target===this) window.BingoTiendaOnline.cerrarModalQr()">
        <div class="bg-white rounded-3xl max-w-xs w-full p-6 text-center shadow-2xl space-y-3">
          <h4 class="font-black text-base text-gray-900">📱 QR de tu Tienda Online</h4>
          <p class="text-[11px] text-gray-500">Compártelo en redes sociales o ponlo en pantalla durante tu transmisión.</p>
          <div class="flex justify-center py-2">
            <canvas id="to-qr-canvas" class="border-4 border-slate-100 rounded-2xl shadow-sm bg-white"></canvas>
          </div>
          <div class="flex gap-2">
            <button type="button" onclick="window.BingoTiendaOnline.descargarQr()" class="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs">Descargar PNG</button>
            <button type="button" onclick="window.BingoTiendaOnline.cerrarModalQr()" class="px-4 h-10 rounded-xl bg-gray-200 text-gray-800 font-bold text-xs">Cerrar</button>
          </div>
        </div>
      </div>

      <!-- MODAL PROFESIONAL: EDITAR CUENTA Y APROBADOR -->
      <div id="to-modal-cuenta" class="fixed inset-0 z-[96] hidden bg-slate-950/75 backdrop-blur-sm items-center justify-center p-4" onclick="if(event.target===this) window.BingoTiendaOnline.cerrarModalEditarCuenta()">
        <div class="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl">
          <div class="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-sm">
                <i class="fa-solid fa-building-columns"></i>
              </div>
              <div>
                <h4 class="font-black text-sm leading-tight">Editar Cuenta de Cobro</h4>
                <p id="to-ec-sub" class="text-[11px] text-slate-300">Actualiza los datos bancarios y aprobador asignado</p>
              </div>
            </div>
            <button type="button" onclick="window.BingoTiendaOnline.cerrarModalEditarCuenta()" class="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition">✕</button>
          </div>

          <div class="p-5 space-y-3 max-h-[75vh] overflow-y-auto">
            <div id="to-ec-error" class="hidden p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold"></div>

            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="block text-[10px] font-black uppercase text-slate-500 mb-1">Tipo de método</label>
                <select id="to-ec-tipo" onchange="window.BingoTiendaOnline.adaptarCamposTipoCuenta('to-ec')" class="!mb-0 !h-10 text-xs font-bold bg-slate-50">
                  <option value="Banco Local">🏦 Banco Local</option>
                  <option value="Billetera Digital">📱 DeUna / PeiGo / Billetera</option>
                  <option value="PayPal">💳 PayPal</option>
                  <option value="Otro">💵 Otro método</option>
                </select>
              </div>
              <div>
                <label class="block text-[10px] font-black uppercase text-slate-500 mb-1">Entidad / Banco *</label>
                <input type="text" id="to-ec-entidad" placeholder="Ej: Banco Pichincha" class="!mb-0 !h-10 text-xs font-bold bg-white">
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2.5">
              <div id="to-ec-tipocuenta-wrap">
                <label class="block text-[10px] font-black uppercase text-slate-500 mb-1">Tipo de cuenta</label>
                <input type="text" id="to-ec-tipocuenta" placeholder="Ahorros / Corriente" class="!mb-0 !h-10 text-xs bg-white">
              </div>
              <div id="to-ec-numero-wrap">
                <label id="to-ec-numero-lbl" class="block text-[10px] font-black uppercase text-slate-500 mb-1">N.° Cuenta / Celular</label>
                <input type="text" id="to-ec-numero" placeholder="N.° Cuenta o Celular" class="!mb-0 !h-10 text-xs font-mono font-bold bg-white">
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="block text-[10px] font-black uppercase text-slate-500 mb-1">Titular</label>
                <input type="text" id="to-ec-titular" placeholder="Nombre del Titular" class="!mb-0 !h-10 text-xs bg-white">
              </div>
              <div id="to-ec-id-wrap">
                <label class="block text-[10px] font-black uppercase text-slate-500 mb-1">Cédula / RUC</label>
                <input type="text" id="to-ec-id" placeholder="Opcional" class="!mb-0 !h-10 text-xs font-mono bg-white">
              </div>
            </div>

            <div>
              <label id="to-ec-link-lbl" class="block text-[10px] font-black uppercase text-slate-500 mb-1">Link de pago (Opcional)</label>
              <input type="url" id="to-ec-link" placeholder="https://paypal.me/..." class="!mb-0 !h-10 text-xs bg-white">
            </div>

            <div>
              <label class="block text-[10px] font-black uppercase text-slate-500 mb-1">Nota visible para el comprador</label>
              <input type="text" id="to-ec-nota" placeholder="Ej: Enviar captura legible" class="!mb-0 !h-10 text-xs bg-white">
            </div>

            <div class="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] font-black uppercase text-indigo-900 flex items-center gap-1.5">
                  <i class="fa-solid fa-qrcode text-indigo-600"></i> Imagen QR de Cobro (DeUna / Banco)
                </span>
                <button type="button" id="to-ec-qr-clear" onclick="window.BingoTiendaOnline.quitarQrFormulario('to-ec')" class="hidden text-[10px] font-bold text-red-600 hover:underline">
                  Quitar QR
                </button>
              </div>
              <div class="flex items-center gap-3">
                <img id="to-ec-qr-prev" alt="QR de cobro" class="hidden w-16 h-16 object-contain rounded-xl border border-indigo-200 bg-white p-1 shrink-0 shadow-sm">
                <div class="flex-1 space-y-1">
                  <input type="file" id="to-ec-qr-file" accept="image/*" class="hidden" onchange="window.BingoTiendaOnline.seleccionarQrCuenta(this, 'to-ec')">
                  <button type="button" onclick="document.getElementById('to-ec-qr-file').click()" class="w-full h-9 rounded-xl bg-white hover:bg-indigo-100 text-indigo-800 border border-indigo-300 font-bold text-xs flex items-center justify-center gap-1.5 transition">
                    <i class="fa-solid fa-cloud-arrow-up"></i> <span id="to-ec-qr-lbl">Subir / Cambiar imagen QR</span>
                  </button>
                  <p class="text-[10px] text-indigo-800 leading-snug">El bot enviará esta imagen en WhatsApp y se mostrará en la tienda web para pagar desde galería.</p>
                </div>
              </div>
            </div>

            <div id="to-ec-multi-box" class="hidden p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] font-black uppercase text-emerald-900 flex items-center gap-1.5">
                  <i class="fa-brands fa-whatsapp text-emerald-600 text-sm"></i> Aprobador WhatsApp (Plus)
                </span>
                <button type="button" onclick="window.BingoTiendaOnline.usarAdminPrincipalEnModal()" class="text-[10px] font-bold text-emerald-800 hover:underline">
                  Usar Admin Principal
                </button>
              </div>
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block text-[10px] font-bold text-emerald-800 mb-1">WhatsApp (con cód. país)</label>
                  <input type="tel" id="to-ec-wa-aprob" placeholder="Ej: 593984885933" class="!mb-0 !h-10 text-xs font-mono font-bold bg-white">
                </div>
                <div>
                  <label class="block text-[10px] font-bold text-emerald-800 mb-1">Alias / Tesorero</label>
                  <input type="text" id="to-ec-responsable" placeholder="Ej: Carlos - JEP" class="!mb-0 !h-10 text-xs bg-white">
                </div>
              </div>
              <p class="text-[10px] text-emerald-800 leading-snug">
                Los comprobantes que lleguen a esta cuenta se enviarán directamente a este WhatsApp para aprobar o rechazar. Si queda vacío, se enrutan al Administrador Principal.
              </p>
            </div>
          </div>

          <div class="px-5 py-3.5 bg-slate-50 border-t flex items-center justify-end gap-2">
            <button type="button" onclick="window.BingoTiendaOnline.cerrarModalEditarCuenta()" class="px-4 h-10 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-xs transition">
              Cancelar
            </button>
            <button type="button" onclick="window.BingoTiendaOnline.guardarEdicionCuenta()" class="px-5 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-sm flex items-center gap-1.5 transition">
              <i class="fa-solid fa-floppy-disk"></i> Guardar Cambios
            </button>
          </div>
        </div>
      </div>
    `;
  }

  async function cargarTodo() {
    await Promise.all([cargarConfig(), cargarPedidos()]);
  }

  async function cargarConfig() {
    try {
      const r = await window.BingoApi.call('apiCargarConfigTiendaOnline');
      if (r && r.success && r.config) {
        StoreState.config = Object.assign({}, StoreState.config, r.config);
        if (!Array.isArray(StoreState.config.cuentas)) StoreState.config.cuentas = [];
        syncConfigInputs();
      }
    } catch (e) {}
  }

  function syncConfigInputs() {
    const c = StoreState.config;
    const chkAct = document.getElementById('to-cfg-activa');
    const lblAct = document.getElementById('to-cfg-activa-lbl');
    if (chkAct) chkAct.checked = Boolean(c.activa);
    if (lblAct) lblAct.textContent = c.activa ? '🟢 Tienda Activa' : '⏸️ Tienda Pausada';

    if (document.getElementById('to-cfg-wa')) document.getElementById('to-cfg-wa').value = c.whatsappSoporte || '';
    if (document.getElementById('to-cfg-titulo')) document.getElementById('to-cfg-titulo').value = c.titulo || '';
    if (document.getElementById('to-cfg-subtitulo')) document.getElementById('to-cfg-subtitulo').value = c.subtitulo || '';
    if (document.getElementById('to-cfg-instrucciones')) document.getElementById('to-cfg-instrucciones').value = c.instrucciones || '';
    if (document.getElementById('to-cfg-suerte')) document.getElementById('to-cfg-suerte').checked = c.permitirSuerte !== false;
    const multiOn = hasMultiAprobador();
    const multiBox = document.getElementById('to-nc-multi-box');
    const copiaWrap = document.getElementById('to-cfg-copia-wrap');
    const upsellBox = document.getElementById('to-multi-upsell');
    if (multiBox) multiBox.classList.toggle('hidden', !multiOn);
    if (copiaWrap) copiaWrap.classList.toggle('hidden', !multiOn);
    if (upsellBox) upsellBox.classList.toggle('hidden', multiOn);
    if (document.getElementById('to-cfg-copia-admin')) {
      document.getElementById('to-cfg-copia-admin').checked = Boolean(c.copiaAdminPrincipal);
    }
    renderListaCuentas();
  }

  function renderListaCuentas() {
    const cont = document.getElementById('to-lista-cuentas');
    if (!cont) return;
    const cuentas = StoreState.config.cuentas || [];
    if (cuentas.length === 0) {
      cont.innerHTML = '<div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800 text-center">Aún no has agregado cuentas bancarias ni PayPal.</div>';
      return;
    }
    const multiOn = hasMultiAprobador();
    cont.innerHTML = cuentas.map((c, idx) => {
      const waApr = String(c.whatsappAprobador || '').replace(/\D/g, '');
      const resp = String(c.responsable || '').trim();
      const badgeApr = multiOn
        ? (waApr
          ? `<div class="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-900 text-[10px] font-bold"><i class="fa-brands fa-whatsapp"></i> Aprobador: ${escHtml(resp || 'Co-Admin')} (+${escHtml(waApr)})</div>`
          : `<div class="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-200 text-slate-700 text-[10px] font-bold"><i class="fa-solid fa-user-tie"></i> Aprobador: Admin Principal</div>`)
        : '';
      return `
      <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-2">
        <div class="text-xs min-w-0">
          <div class="font-black text-gray-900">${escHtml(c.entidad)} <span class="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">${escHtml(c.tipo)}</span></div>
          <div class="text-[11px] text-gray-600 mt-0.5">
            ${c.tipoCuenta ? escHtml(c.tipoCuenta) + ' · ' : ''}${c.numero ? `<b class="font-mono">${escHtml(c.numero)}</b>` : ''}
          </div>
          ${c.titular ? `<div class="text-[11px] text-gray-500">Titular: ${escHtml(c.titular)}${c.identificacion ? ' · ID: ' + escHtml(c.identificacion) : ''}</div>` : ''}
          ${c.link ? `<div class="text-[10px] text-blue-600 truncate">${escHtml(c.link)}</div>` : ''}
          ${(c.qrUrl || c.qrFileId) ? `<div class="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-900 text-[10px] font-bold mr-1"><i class="fa-solid fa-qrcode"></i> QR de cobro activo</div>` : ''}
          ${badgeApr}
        </div>
        <div class="flex flex-col gap-1 shrink-0">
          <button type="button" onclick="window.BingoTiendaOnline.abrirModalEditarCuenta(${idx})" class="w-8 h-8 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs transition" title="${multiOn ? 'Editar cuenta y aprobador WhatsApp' : 'Editar datos de la cuenta'}"><i class="fa-solid fa-pen-to-square"></i></button>
          <button type="button" onclick="window.BingoTiendaOnline.eliminarCuenta(${idx})" class="w-8 h-8 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs transition" title="Eliminar cuenta"><i class="fa-solid fa-trash-can"></i></button>
        </div>
      </div>`;
    }).join('');
  }

  function compressQrImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('No se pudo leer la imagen del QR.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Formato de imagen inválido. Usa PNG o JPG.'));
        img.onload = () => {
          const maxDim = 760;
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) { h = Math.round(h * (maxDim / w)); w = maxDim; }
            else { w = Math.round(w * (maxDim / h)); h = maxDim; }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          // Fondo blanco sólido para garantizar contraste al escanear QR transparentes
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.9));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function seleccionarQrCuenta(inputEl, prefix) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;
    const lbl = document.getElementById(prefix + '-qr-lbl');
    const prev = document.getElementById(prefix + '-qr-prev');
    const clr = document.getElementById(prefix + '-qr-clear');
    const origTxt = lbl ? lbl.textContent : '';
    if (lbl) lbl.textContent = 'Optimizando QR...';
    try {
      const dataUrl = await compressQrImageFile(file);
      if (prefix === 'to-nc') {
        StoreState.ncQrBase64 = dataUrl;
      } else {
        StoreState.ecQrBase64 = dataUrl;
        StoreState.ecClearQr = false;
      }
      if (prev) { prev.src = dataUrl; prev.classList.remove('hidden'); }
      if (clr) clr.classList.remove('hidden');
      if (lbl) lbl.textContent = '✅ QR listo (pulsa Guardar)';
    } catch (e) {
      if (lbl) lbl.textContent = origTxt || 'Subir captura del QR';
      window.showT(e.message || 'No se pudo cargar la imagen QR.', true);
    } finally {
      inputEl.value = '';
    }
  }

  function quitarQrFormulario(prefix) {
    const prev = document.getElementById(prefix + '-qr-prev');
    const clr = document.getElementById(prefix + '-qr-clear');
    const lbl = document.getElementById(prefix + '-qr-lbl');
    if (prefix === 'to-nc') {
      StoreState.ncQrBase64 = '';
      if (lbl) lbl.textContent = 'Subir captura del QR (Opcional)';
    } else {
      StoreState.ecQrBase64 = '';
      StoreState.ecClearQr = true;
      if (lbl) lbl.textContent = 'Subir imagen QR (eliminado)';
    }
    if (prev) { prev.src = ''; prev.classList.add('hidden'); }
    if (clr) clr.classList.add('hidden');
  }

  function toggleFormNuevaCuenta(forceState) {
    const box = document.getElementById('to-form-cuenta');
    if (!box) return;
    if (typeof forceState === 'boolean') box.classList.toggle('hidden', !forceState);
    else box.classList.toggle('hidden');
    if (!box.classList.contains('hidden')) {
      adaptarCamposTipoCuenta('to-nc');
    } else {
      quitarQrFormulario('to-nc');
    }
  }

  function agregarCuentaLista() {
    const entidad = (document.getElementById('to-nc-entidad')?.value || '').trim();
    const numero = (document.getElementById('to-nc-numero')?.value || '').trim();
    const link = (document.getElementById('to-nc-link')?.value || '').trim();
    if (!entidad) return window.showT('Escribe el nombre del banco o plataforma (Ej: Banco Pichincha o PayPal).', true);
    if (!numero && !link) return window.showT('Ingresa el número de cuenta o el enlace de pago.', true);

    StoreState.config.cuentas.push({
      id: 'cta_' + Date.now(),
      tipo: document.getElementById('to-nc-tipo').value,
      entidad: entidad,
      tipoCuenta: (document.getElementById('to-nc-tipocuenta')?.value || '').trim(),
      numero: numero,
      titular: (document.getElementById('to-nc-titular')?.value || '').trim(),
      identificacion: (document.getElementById('to-nc-id')?.value || '').trim(),
      link: link,
      nota: (document.getElementById('to-nc-nota')?.value || '').trim(),
      qrBase64: StoreState.ncQrBase64 || '',
      whatsappAprobador: hasMultiAprobador() ? (document.getElementById('to-nc-wa-aprob')?.value || '').replace(/\D/g, '') : '',
      responsable: hasMultiAprobador() ? (document.getElementById('to-nc-responsable')?.value || '').trim() : ''
    });
    quitarQrFormulario('to-nc');

    ['to-nc-entidad', 'to-nc-tipocuenta', 'to-nc-numero', 'to-nc-titular', 'to-nc-id', 'to-nc-link', 'to-nc-nota', 'to-nc-wa-aprob', 'to-nc-responsable'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    toggleFormNuevaCuenta(false);
    renderListaCuentas();
    guardarConfig(false);
  }

  function eliminarCuenta(idx) {
    StoreState.config.cuentas.splice(idx, 1);
    renderListaCuentas();
    guardarConfig(false);
  }

  function adaptarCamposTipoCuenta(prefix) {
    const tipo = document.getElementById(prefix + '-tipo')?.value || 'Banco Local';
    const inpEnt = document.getElementById(prefix + '-entidad');
    const inpTipoC = document.getElementById(prefix + '-tipocuenta');
    const inpNum = document.getElementById(prefix + '-numero');
    const inpId = document.getElementById(prefix + '-id');
    const inpLink = document.getElementById(prefix + '-link');

    const wrapTipoC = document.getElementById(prefix + '-tipocuenta-wrap');
    const wrapId = document.getElementById(prefix + '-id-wrap');
    const lblNum = document.getElementById(prefix + '-numero-lbl');
    const lblLink = document.getElementById(prefix + '-link-lbl');

    if (tipo === 'PayPal') {
      if (inpEnt) {
        inpEnt.placeholder = 'Ej: PayPal Oficial';
        if (!inpEnt.value.trim()) inpEnt.value = 'PayPal';
      }
      if (inpNum) inpNum.placeholder = 'Correo PayPal (pagos@...)';
      if (inpLink) inpLink.placeholder = 'Link PayPal.me (Ej: https://paypal.me/tunombre)';
      if (inpTipoC) inpTipoC.classList.toggle('hidden', prefix === 'to-nc');
      if (inpId) inpId.classList.toggle('hidden', prefix === 'to-nc');
      if (wrapTipoC) wrapTipoC.classList.add('hidden');
      if (wrapId) wrapId.classList.add('hidden');
      if (lblNum) lblNum.textContent = 'Correo PayPal';
      if (lblLink) lblLink.textContent = 'Enlace PayPal.me';
    } else if (tipo === 'Billetera Digital') {
      if (inpEnt) inpEnt.placeholder = 'Ej: DeUna / PeiGo / Yape';
      if (inpTipoC) { inpTipoC.placeholder = 'Tipo (Billetera / QR)'; inpTipoC.classList.remove('hidden'); }
      if (inpNum) inpNum.placeholder = 'Celular o usuario';
      if (inpId) { inpId.placeholder = 'Cédula / ID (Opcional)'; inpId.classList.remove('hidden'); }
      if (inpLink) inpLink.placeholder = 'Link de pago opcional';
      if (wrapTipoC) wrapTipoC.classList.remove('hidden');
      if (wrapId) wrapId.classList.remove('hidden');
      if (lblNum) lblNum.textContent = 'Celular / Usuario';
      if (lblLink) lblLink.textContent = 'Link de pago (Opcional)';
    } else {
      if (inpEnt) inpEnt.placeholder = 'Entidad (Ej: Banco Pichincha)';
      if (inpTipoC) { inpTipoC.placeholder = 'Tipo (Ahorros / Corriente)'; inpTipoC.classList.remove('hidden'); }
      if (inpNum) inpNum.placeholder = 'N.° Cuenta o Celular';
      if (inpId) { inpId.placeholder = 'Cédula / RUC (Opcional)'; inpId.classList.remove('hidden'); }
      if (inpLink) inpLink.placeholder = 'Link de pago opcional (Ej: https://paypal.me/...)';
      if (wrapTipoC) wrapTipoC.classList.remove('hidden');
      if (wrapId) wrapId.classList.remove('hidden');
      if (lblNum) lblNum.textContent = 'N.° Cuenta / Celular';
      if (lblLink) lblLink.textContent = 'Link de pago (Opcional)';
    }
  }

  function abrirModalEditarCuenta(idx) {
    const c = (StoreState.config.cuentas || [])[idx];
    if (!c) return;
    StoreState.editCuentaIdx = idx;

    const errBox = document.getElementById('to-ec-error');
    if (errBox) { errBox.classList.add('hidden'); errBox.textContent = ''; }

    const sub = document.getElementById('to-ec-sub');
    if (sub) sub.textContent = `${c.entidad || 'Cuenta'}${c.numero ? ' · ' + c.numero : ''}`;

    const setV = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };
    setV('to-ec-tipo', c.tipo || 'Banco Local');
    setV('to-ec-entidad', c.entidad || '');
    setV('to-ec-tipocuenta', c.tipoCuenta || '');
    setV('to-ec-numero', c.numero || '');
    setV('to-ec-titular', c.titular || '');
    setV('to-ec-id', c.identificacion || '');
    setV('to-ec-link', c.link || '');
    setV('to-ec-nota', c.nota || '');
    setV('to-ec-wa-aprob', c.whatsappAprobador || '');
    setV('to-ec-responsable', c.responsable || '');

    adaptarCamposTipoCuenta('to-ec');

    StoreState.ecQrBase64 = '';
    StoreState.ecClearQr = false;
    const ecPrev = document.getElementById('to-ec-qr-prev');
    const ecClr = document.getElementById('to-ec-qr-clear');
    const ecLbl = document.getElementById('to-ec-qr-lbl');
    if (c.qrUrl) {
      if (ecPrev) { ecPrev.src = c.qrUrl; ecPrev.classList.remove('hidden'); }
      if (ecClr) ecClr.classList.remove('hidden');
      if (ecLbl) ecLbl.textContent = 'Cambiar imagen QR';
    } else {
      if (ecPrev) { ecPrev.src = ''; ecPrev.classList.add('hidden'); }
      if (ecClr) ecClr.classList.add('hidden');
      if (ecLbl) ecLbl.textContent = 'Subir imagen QR de cobro';
    }

    const multiBox = document.getElementById('to-ec-multi-box');
    if (multiBox) multiBox.classList.toggle('hidden', !hasMultiAprobador());

    const m = document.getElementById('to-modal-cuenta');
    if (m) {
      m.classList.remove('hidden');
      m.style.display = 'flex';
    }
  }

  function editarAprobadorCuenta(idx) {
    abrirModalEditarCuenta(idx);
  }

  function usarAdminPrincipalEnModal() {
    const waEl = document.getElementById('to-ec-wa-aprob');
    const respEl = document.getElementById('to-ec-responsable');
    if (waEl) waEl.value = '';
    if (respEl) respEl.value = '';
  }

  function cerrarModalEditarCuenta() {
    StoreState.editCuentaIdx = -1;
    const m = document.getElementById('to-modal-cuenta');
    if (m) {
      m.classList.add('hidden');
      m.style.display = 'none';
    }
  }

  function guardarEdicionCuenta() {
    const idx = StoreState.editCuentaIdx;
    const c = (StoreState.config.cuentas || [])[idx];
    if (!c) return cerrarModalEditarCuenta();

    const showErr = (msg) => {
      const box = document.getElementById('to-ec-error');
      if (box) { box.textContent = msg; box.classList.remove('hidden'); }
      else window.showT(msg, true);
    };

    const tipo = document.getElementById('to-ec-tipo')?.value || 'Banco Local';
    const entidad = (document.getElementById('to-ec-entidad')?.value || '').trim();
    const tipoCuenta = (document.getElementById('to-ec-tipocuenta')?.value || '').trim();
    const numero = (document.getElementById('to-ec-numero')?.value || '').trim();
    const titular = (document.getElementById('to-ec-titular')?.value || '').trim();
    const identificacion = (document.getElementById('to-ec-id')?.value || '').trim();
    const link = (document.getElementById('to-ec-link')?.value || '').trim();
    const nota = (document.getElementById('to-ec-nota')?.value || '').trim();

    if (!entidad) return showErr('Ingresa el nombre del banco o método de pago.');
    if (!numero && !link) return showErr('Ingresa el número de cuenta, correo o enlace de pago.');

    let waClean = c.whatsappAprobador || '';
    let respClean = c.responsable || '';
    if (hasMultiAprobador()) {
      waClean = (document.getElementById('to-ec-wa-aprob')?.value || '').replace(/\D/g, '');
      if (waClean && (waClean.length < 10 || waClean.length > 15)) {
        return showErr('WhatsApp de aprobador inválido. Incluye código de país (10 a 15 dígitos, ej: 593984885933).');
      }
      respClean = waClean ? (document.getElementById('to-ec-responsable')?.value || '').trim() : '';
    }

    const updatedCuenta = Object.assign({}, c, {
      tipo,
      entidad,
      tipoCuenta: tipo === 'PayPal' ? '' : tipoCuenta,
      numero,
      titular,
      identificacion: tipo === 'PayPal' ? '' : identificacion,
      link,
      nota,
      whatsappAprobador: waClean,
      responsable: respClean
    });
    if (StoreState.ecClearQr) {
      updatedCuenta.clearQr = true;
      updatedCuenta.qrBase64 = '';
      updatedCuenta.qrFileId = '';
      updatedCuenta.qrUrl = '';
      updatedCuenta.qrDownloadUrl = '';
    } else if (StoreState.ecQrBase64) {
      updatedCuenta.qrBase64 = StoreState.ecQrBase64;
      updatedCuenta.clearQr = false;
    }
    StoreState.config.cuentas[idx] = updatedCuenta;
    StoreState.ecQrBase64 = '';
    StoreState.ecClearQr = false;

    cerrarModalEditarCuenta();
    renderListaCuentas();
    guardarConfig(false);
  }

  async function guardarConfig(esToggleRapido = false) {
    StoreState.config.activa = Boolean(document.getElementById('to-cfg-activa')?.checked);
    StoreState.config.whatsappSoporte = (document.getElementById('to-cfg-wa')?.value || '').replace(/\D/g, '');
    StoreState.config.titulo = (document.getElementById('to-cfg-titulo')?.value || '').trim() || 'Compra tus Cartones Oficiales';
    StoreState.config.subtitulo = (document.getElementById('to-cfg-subtitulo')?.value || '').trim();
    StoreState.config.instrucciones = (document.getElementById('to-cfg-instrucciones')?.value || '').trim();
    StoreState.config.permitirSuerte = document.getElementById('to-cfg-suerte')?.checked !== false;
    if (hasMultiAprobador()) {
      StoreState.config.copiaAdminPrincipal = Boolean(document.getElementById('to-cfg-copia-admin')?.checked);
    }

    if (StoreState.config.activa && StoreState.config.cuentas.length === 0) {
      window.showT('Agrega al menos una cuenta bancaria o PayPal antes de activar tu tienda.', true);
      StoreState.config.activa = false;
      syncConfigInputs();
      return;
    }

    const btn = document.getElementById('to-btn-save-cfg');
    const orig = btn ? btn.innerHTML : '';
    if (btn && !esToggleRapido) { btn.disabled = true; btn.textContent = 'Guardando...'; }

    try {
      const r = await window.BingoApi.call('apiGuardarConfigTiendaOnline', { config: StoreState.config });
      if (r && r.success) {
        StoreState.config = r.config || StoreState.config;
        syncConfigInputs();
        window.showT(StoreState.config.activa ? '✅ Tienda Online guardada y ACTIVA' : '✅ Configuración guardada (Tienda Pausada)');
      } else {
        window.showT(r ? r.message : 'Error guardando tienda', true);
      }
    } catch (e) {
      window.showT('Error de conexión al guardar tienda', true);
    } finally {
      if (btn && !esToggleRapido) { btn.disabled = false; btn.innerHTML = orig; }
    }
  }

  async function cargarPedidos() {
    const cont = document.getElementById('to-lista-pedidos');
    if (cont && StoreState.pedidos.length === 0) {
      cont.innerHTML = '<div class="p-6 text-center text-xs text-gray-400"><span class="loader border-t-blue-600 mr-2"></span>Consultando pedidos...</div>';
    }
    try {
      const r = await window.BingoApi.call('apiListarPedidosOnline');
      if (r && r.success) {
        StoreState.pedidos = r.data || [];
        actualizarBadgesPendientes(r.pendientes || 0);
        renderPedidos();
      } else if (cont) {
        cont.innerHTML = `<div class="p-4 text-center text-xs text-red-500">${escHtml(r ? r.message : 'Error cargando pedidos')}</div>`;
      }
    } catch (e) {
      if (cont) cont.innerHTML = '<div class="p-4 text-center text-xs text-red-500">Error de conexión leyendo pedidos.</div>';
    }
  }

  function actualizarBadgesPendientes(count) {
    const tabBadge = document.getElementById('badge-pedidos-tienda');
    const innerBadge = document.getElementById('to-badge-pendientes-inner');
    if (tabBadge) {
      tabBadge.textContent = count;
      tabBadge.classList.toggle('hidden', count <= 0);
    }
    if (innerBadge) {
      innerBadge.textContent = `${count} pendiente${count === 1 ? '' : 's'}`;
    }
  }

  function cambiarFiltro(val) {
    StoreState.filtroEstado = val || 'PENDIENTE';
    renderPedidos();
  }

  function renderCuadreCuentas() {
    const box = document.getElementById('to-cuadre-cuentas');
    if (!box) return;
    const aprobados = (StoreState.pedidos || []).filter(p => p.estado === 'APROBADO');
    if (!hasMultiAprobador() || aprobados.length === 0) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }
    const mon = typeof window.getMonedaActiva === 'function' ? window.getMonedaActiva() : '$';
    const byKey = {};
    aprobados.forEach(p => {
      const ctaObj = (StoreState.config.cuentas || []).find(c => c.id && c.id === p.cuentaId);
      const label = ctaObj
        ? `${ctaObj.entidad}${ctaObj.responsable ? ' · ' + ctaObj.responsable : (ctaObj.titular ? ' · ' + ctaObj.titular : '')}`
        : (p.metodoPago || 'Sin cuenta');
      if (!byKey[label]) byKey[label] = { count: 0, total: 0 };
      byKey[label].count += 1;
      byKey[label].total += Number(p.montoEsperado || 0);
    });
    const pills = Object.keys(byKey).map(k => `
      <div class="px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px]">
        <div class="font-black text-emerald-900 truncate max-w-[180px]">${escHtml(k)}</div>
        <div class="text-emerald-700 font-bold">${mon}${byKey[k].total.toFixed(2)} <span class="font-normal">(${byKey[k].count} aprob.)</span></div>
      </div>`).join('');
    box.className = 'p-2.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5';
    box.innerHTML = `<div class="text-[10px] font-black uppercase text-slate-600"><i class="fa-solid fa-scale-balanced text-emerald-600 mr-1"></i>Cuadre rápido por cuenta (Aprobados)</div><div class="flex flex-wrap gap-1.5">${pills}</div>`;
  }

  function renderPedidos() {
    renderCuadreCuentas();
    const cont = document.getElementById('to-lista-pedidos');
    if (!cont) return;
    const f = StoreState.filtroEstado;
    const lista = StoreState.pedidos.filter(p => f === 'TODOS' || p.estado === f);

    if (lista.length === 0) {
      cont.innerHTML = `<div class="p-8 text-center text-xs text-gray-400">No hay pedidos en estado <b>${escHtml(f)}</b>.</div>`;
      return;
    }

    const mon = typeof window.getMonedaActiva === 'function' ? window.getMonedaActiva() : '$';
    cont.innerHTML = lista.map(p => {
      const badgeEst = p.estado === 'APROBADO'
        ? '<span class="px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-100 text-emerald-800">APROBADO</span>'
        : (p.estado === 'RECHAZADO'
          ? '<span class="px-2 py-0.5 rounded-md text-[10px] font-black bg-red-100 text-red-800">RECHAZADO</span>'
          : '<span class="px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-100 text-amber-800">⏳ PENDIENTE</span>');

      const badgeOrigen = p.origen === 'BOT_WA'
        ? '<span class="px-1.5 py-0.5 rounded text-[9px] font-black bg-purple-100 text-purple-800">🤖 BOT</span>'
        : '<span class="px-1.5 py-0.5 rounded text-[9px] font-black bg-sky-100 text-sky-800">🌐 WEB</span>';

      const telFmt = typeof window.formatearWhatsAppLegible === 'function'
        ? window.formatearWhatsAppLegible(p.clienteTelefono)
        : ('+' + p.clienteTelefono);

      let accionesHtml = '';
      if (p.estado === 'PENDIENTE') {
        accionesHtml = `
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
            <button type="button" id="btn-aprob-${escHtml(p.pedidoId)}" onclick="window.BingoTiendaOnline.aprobarPedido('${escHtml(p.pedidoId)}')" class="h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm transition">
              <i class="fa-solid fa-circle-check"></i> Aprobar y Despachar
            </button>
            <button type="button" onclick="window.BingoTiendaOnline.abrirModalRechazar('${escHtml(p.pedidoId)}')" class="h-10 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold text-xs flex items-center justify-center gap-1.5 transition">
              <i class="fa-solid fa-xmark"></i> Rechazar
            </button>
          </div>`;
      } else if (p.estado === 'APROBADO') {
        const msg = typeof window.construirMensajeWhatsAppVenta === 'function'
          ? window.construirMensajeWhatsAppVenta(p.clienteNombre, p.fechaSolo, p.horaSolo, p.urlPdf)
          : `Hola ${p.clienteNombre}, tus cartones: ${p.urlPdf}`;
        const waUrl = typeof window.construirUrlWhatsAppDirecto === 'function'
          ? window.construirUrlWhatsAppDirecto(p.clienteTelefono, msg)
          : `https://api.whatsapp.com/send?phone=${p.clienteTelefono}&text=${encodeURIComponent(msg)}`;
        accionesHtml = `
          <div class="pt-2 space-y-1.5">
            <div class="text-[11px] font-mono font-black text-blue-700 bg-blue-50 border border-blue-200 rounded-xl px-2.5 py-1.5 break-words">
              🎫 Cartones: ${escHtml(p.cartonesIds || '-')}
            </div>
            <div class="flex flex-wrap gap-1.5">
              <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] flex items-center gap-1 shadow-sm">
                <i class="fa-brands fa-whatsapp"></i> Reenviar WhatsApp
              </a>
              <button type="button" onclick="window.BingoTiendaOnline.copiarMensajePedido('${escHtml(p.pedidoId)}')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] flex items-center gap-1">
                <i class="fa-regular fa-copy"></i> Copiar
              </button>
              ${p.urlPdf ? `<a href="${escHtml(p.urlPdf)}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold text-[11px] flex items-center gap-1"><i class="fa-solid fa-file-pdf"></i> PDF</a>` : ''}
            </div>
          </div>`;
      } else if (p.estado === 'RECHAZADO' && p.motivoRechazo) {
        accionesHtml = `<div class="mt-2 text-[11px] font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-2.5 py-1.5">Motivo: ${escHtml(p.motivoRechazo)}</div>`;
      }

      return `
        <div class="p-3.5 rounded-2xl border ${p.estado === 'PENDIENTE' ? 'border-amber-300 bg-amber-50/30' : 'border-slate-200 bg-slate-50/70'} space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="font-mono font-black text-xs text-slate-900">${escHtml(p.pedidoId)}</span>
                ${badgeEst}
                ${badgeOrigen}
              </div>
              <div class="font-black text-sm text-gray-900 mt-1 truncate">${escHtml(p.clienteNombre)}</div>
              <div class="text-[11px] text-gray-500 font-semibold">${escHtml(telFmt)} · ${escHtml(p.fechaPedido)}</div>
            </div>
            <div class="text-right shrink-0">
              <div class="font-black text-base text-emerald-700">${mon}${Number(p.montoEsperado || 0).toFixed(2)}</div>
              <div class="text-[10px] font-bold text-gray-500">${p.totalCartones} cart. (${p.numPaquetes}×${p.cantidad})</div>
            </div>
          </div>

          <div class="bg-white rounded-xl border border-slate-200 p-2.5 text-[11px] space-y-1">
            <div class="flex justify-between gap-2"><span class="text-gray-500 font-semibold">Sorteo:</span><span class="font-bold text-gray-800">${escHtml(p.fechaBingo)}</span></div>
            <div class="flex justify-between gap-2"><span class="text-gray-500 font-semibold">Pago:</span><span class="font-bold text-gray-800">${escHtml(p.metodoPago)}${p.referenciaPago ? ' · Ref: ' + escHtml(p.referenciaPago) : ''}</span></div>
            ${p.aprobadorWhatsapp ? `<div class="flex justify-between gap-2"><span class="text-emerald-700 font-semibold">Aprobador asignado:</span><span class="font-mono font-bold text-emerald-800">+${escHtml(p.aprobadorWhatsapp)}</span></div>` : ''}
            ${p.revisadoPor ? `<div class="flex justify-between gap-2"><span class="text-gray-500 font-semibold">Revisado por:</span><span class="font-bold text-slate-700">${escHtml(p.revisadoPor)}${p.fechaRevision ? ' · ' + escHtml(p.fechaRevision) : ''}</span></div>` : ''}
            ${p.numerosSuerte ? `<div class="flex justify-between gap-2"><span class="text-amber-700 font-bold">🍀 Suerte:</span><span class="font-black text-amber-800">${escHtml(p.numerosSuerte)}</span></div>` : ''}
            ${(p.fileIdComprobante || p.urlComprobante) ? `
              <div class="pt-1.5">
                <button type="button" onclick="window.BingoTiendaOnline.verComprobante('${escHtml(p.pedidoId)}')" class="w-full h-8 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-black text-[11px] flex items-center justify-center gap-1.5 transition">
                  <i class="fa-solid fa-receipt"></i> Ver Foto del Comprobante
                </button>
              </div>` : ''}
          </div>

          ${accionesHtml}
        </div>`;
    }).join('');
  }

  async function verComprobante(pedidoId) {
    const p = StoreState.pedidos.find(x => x.pedidoId === pedidoId);
    if (!p) return;
    const m = document.getElementById('to-modal-comp');
    const body = document.getElementById('to-mc-body');
    const mon = typeof window.getMonedaActiva === 'function' ? window.getMonedaActiva() : '$';

    document.getElementById('to-mc-titulo').textContent = `Comprobante · ${p.pedidoId}`;
    document.getElementById('to-mc-sub').textContent = `${p.clienteNombre} · ${mon}${Number(p.montoEsperado).toFixed(2)} · ${p.metodoPago}${p.referenciaPago ? ' (Ref: ' + p.referenciaPago + ')' : ''}`;
    const driveA = document.getElementById('to-mc-drive-link');
    if (driveA) {
      driveA.href = p.urlComprobante || '#';
      driveA.classList.toggle('hidden', !p.urlComprobante);
    }

    body.innerHTML = '<div class="py-10 text-center text-xs font-bold text-gray-500"><span class="loader border-t-blue-600 mr-2"></span>Cargando imagen...</div>';
    m.classList.remove('hidden');
    m.style.display = 'flex';

    try {
      if (p.fileIdComprobante) {
        const r = await window.BingoApi.call('apiObtenerComprobanteBase64', p.fileIdComprobante);
        if (r && r.success && r.dataUrl) {
          body.innerHTML = `<img src="${r.dataUrl}" alt="Comprobante" class="max-w-full max-h-[68vh] object-contain rounded-xl shadow border border-slate-200 bg-white">`;
          return;
        }
      }
      body.innerHTML = `<div class="text-center space-y-2 p-4"><p class="text-xs text-gray-600 font-bold">No se pudo previsualizar aquí.</p><a href="${escHtml(p.urlComprobante)}" target="_blank" class="inline-block px-4 py-2 rounded-xl bg-blue-600 text-white font-bold text-xs">Abrir comprobante en Drive</a></div>`;
    } catch (e) {
      body.innerHTML = '<p class="text-xs text-red-500 font-bold">Error cargando imagen del comprobante.</p>';
    }
  }

  function cerrarModalComprobante() {
    const m = document.getElementById('to-modal-comp');
    if (m) { m.classList.add('hidden'); m.style.display = 'none'; }
  }

  async function aprobarPedido(pedidoId) {
    const p = StoreState.pedidos.find(x => x.pedidoId === pedidoId);
    if (!p) return;
    const btn = document.getElementById('btn-aprob-' + pedidoId);
    const orig = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span class="loader border-t-white !w-4 !h-4"></span> Despachando...';
    }

    let trxRevertir = '';
    try {
      const res = await window.BingoApi.call('apiAprobarPedidoOnline', { pedidoId: pedidoId });
      if (!res || !res.success || !res.venta) {
        window.showT(res ? res.message : 'No se pudo aprobar el pedido.', true);
        if (btn) { btn.disabled = false; btn.innerHTML = orig; }
        return;
      }

      const v = res.venta;
      if (v.usarDigitalA4) {
        trxRevertir = v.trx;
        if (!window.BingoDigitalA4) {
          throw new Error('No cargó digital-a4-studio.js. Recarga la página.');
        }
        if (btn) btn.innerHTML = '<span class="loader border-t-white !w-4 !h-4"></span> Generando PDF A4...';
        const pdfOut = await window.BingoDigitalA4.generarPdfDigitalA4(v.cartonesDigitalA4 || [], {
          comprador: res.clienteNombre,
          fechaSorteo: res.fechaBingo,
          streamUrl: v.linkQrVideo || '',
          fileName: `Cartones_${v.cant}_${res.clienteTelefono}_${v.trx}.pdf`,
          returnResult: true
        });
        if (!pdfOut || !pdfOut.ok) {
          throw new Error('No hay diseño Digital A4 guardado. Abre Admin > Digital A4 y pulsa Guardar.');
        }
        if (pdfOut.deliveryMode === 'drive_link' || pdfOut.deliveryMode === 'ambos') {
          if (btn) btn.innerHTML = '<span class="loader border-t-white !w-4 !h-4"></span> Subiendo PDF...';
          const up = await window.BingoApi.call('apiSubirPdfDigitalA4', {
            pdfBase64: pdfOut.pdfBase64,
            nombreArchivo: pdfOut.fileName,
            trx: v.trx
          });
          if (!up || !up.success || !up.url) {
            throw new Error(up && up.message ? up.message : 'Error subiendo PDF A4 a Drive.');
          }
          v.linkCarton = up.url;
          await window.BingoApi.call('apiActualizarPdfPedidoOnline', { pedidoId: pedidoId, urlPdf: up.url });
        }
        trxRevertir = '';
      }

      const textoMensaje = typeof window.construirMensajeWhatsAppVenta === 'function'
        ? window.construirMensajeWhatsAppVenta(res.clienteNombre, v.fecha, v.hora, v.linkCarton || '')
        : `Hola ${res.clienteNombre}, tus cartones: ${v.linkCarton || ''}`;
      const waUrl = typeof window.construirUrlWhatsAppDirecto === 'function'
        ? window.construirUrlWhatsAppDirecto(res.clienteTelefono, textoMensaje)
        : `https://api.whatsapp.com/send?phone=${res.clienteTelefono}&text=${encodeURIComponent(textoMensaje)}`;

      await cargarPedidos();
      if (typeof window.abrirModalPostDespacho === 'function') {
        window.abrirModalPostDespacho({
          trx: v.trx,
          clienteNombre: res.clienteNombre,
          clienteTelefono: res.clienteTelefono,
          fechaBingoFull: res.fechaBingo,
          fecha: v.fecha,
          hora: v.hora,
          cant: v.cant,
          cartonesIds: v.cartonesIds,
          linkCarton: v.linkCarton || '',
          textoMensaje: textoMensaje,
          waUrl: waUrl,
          waAbierto: false
        });
      } else {
        window.showT(`✅ Pedido ${pedidoId} aprobado y despachado.`);
      }
    } catch (err) {
      if (trxRevertir) {
        try {
          await window.BingoApi.call('apiRevertirAprobacionPedidoOnline', { pedidoId: pedidoId, trx: trxRevertir });
        } catch (_) {}
      }
      window.showT('Error aprobando pedido: ' + (err && err.message ? err.message : err), true);
      if (btn) { btn.disabled = false; btn.innerHTML = orig; }
      cargarPedidos();
    }
  }

  function abrirModalRechazar(pedidoId) {
    StoreState.pedidoRechazandoId = pedidoId;
    document.getElementById('to-mr-id').textContent = pedidoId;
    document.getElementById('to-mr-motivo').value = '';
    const m = document.getElementById('to-modal-rechazar');
    m.classList.remove('hidden');
    m.style.display = 'flex';
  }

  function cerrarModalRechazar() {
    StoreState.pedidoRechazandoId = null;
    const m = document.getElementById('to-modal-rechazar');
    if (m) { m.classList.add('hidden'); m.style.display = 'none'; }
  }

  async function confirmarRechazo() {
    if (!StoreState.pedidoRechazandoId) return;
    const motivo = (document.getElementById('to-mr-motivo')?.value || '').trim() || 'Comprobante no verificado';
    const btn = document.getElementById('to-mr-btn-ok');
    const orig = btn.innerHTML;
    btn.disabled = true;
    btn.textContent = 'Rechazando...';
    try {
      const r = await window.BingoApi.call('apiRechazarPedidoOnline', {
        pedidoId: StoreState.pedidoRechazandoId,
        motivo: motivo
      });
      if (r && r.success) {
        cerrarModalRechazar();
        window.showT(r.message || 'Pedido rechazado');
        cargarPedidos();
      } else {
        window.showT(r ? r.message : 'No se pudo rechazar', true);
      }
    } catch (e) {
      window.showT('Error de conexión al rechazar', true);
    } finally {
      btn.disabled = false;
      btn.innerHTML = orig;
    }
  }

  function copiarMensajePedido(pedidoId) {
    const p = StoreState.pedidos.find(x => x.pedidoId === pedidoId);
    if (!p) return;
    const msg = typeof window.construirMensajeWhatsAppVenta === 'function'
      ? window.construirMensajeWhatsAppVenta(p.clienteNombre, p.fechaSolo, p.horaSolo, p.urlPdf)
      : `Hola ${p.clienteNombre}, tus cartones: ${p.urlPdf}`;
    if (typeof window.copiarTextoPortapapeles_ === 'function') {
      window.copiarTextoPortapapeles_(msg, 'Mensaje y link del PDF copiados');
    }
  }

  function copiarLink() {
    const url = getTiendaPublicUrl();
    if (typeof window.copiarTextoPortapapeles_ === 'function') {
      window.copiarTextoPortapapeles_(url, 'Enlace de tu Tienda Online copiado');
    }
  }

  function abrirModalQr() {
    const url = getTiendaPublicUrl();
    const m = document.getElementById('to-modal-qr');
    m.classList.remove('hidden');
    m.style.display = 'flex';
    const canvas = document.getElementById('to-qr-canvas');
    if (canvas && typeof window.qrcode === 'function') {
      const qr = window.qrcode(0, 'M');
      qr.addData(url);
      qr.make();
      const count = qr.getModuleCount();
      const size = 220;
      const cell = size / count;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#0f172a';
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (qr.isDark(r, c)) ctx.fillRect(c * cell, r * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
  }

  function cerrarModalQr() {
    const m = document.getElementById('to-modal-qr');
    if (m) { m.classList.add('hidden'); m.style.display = 'none'; }
  }

  function descargarQr() {
    const canvas = document.getElementById('to-qr-canvas');
    if (!canvas) return;
    const app = getAppRef();
    const cod = (app && app.org && app.org.codigo) ? app.org.codigo : 'BINGO';
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `QR_Tienda_Online_${cod}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  async function refrescarBadgeSilencioso() {
    const app = getAppRef();
    if (!app || !app.org || !app.org.permisos || app.org.permisos.permiteTiendaOnline !== true) return;
    try {
      const r = await window.BingoApi.call('apiListarPedidosOnline');
      if (r && r.success) {
        actualizarBadgesPendientes(r.pendientes || 0);
      }
    } catch (_) {}
  }

  function clearCache() {
    StoreState.mounted = false;
    StoreState.pedidos = [];
  }

  window.BingoTiendaOnline = {
    mount,
    cargarTodo,
    cargarPedidos,
    cambiarFiltro,
    guardarConfig,
    toggleFormNuevaCuenta,
    agregarCuentaLista,
    eliminarCuenta,
    editarAprobadorCuenta,
    abrirModalEditarCuenta,
    cerrarModalEditarCuenta,
    guardarEdicionCuenta,
    usarAdminPrincipalEnModal,
    adaptarCamposTipoCuenta,
    seleccionarQrCuenta,
    quitarQrFormulario,
    verComprobante,
    cerrarModalComprobante,
    aprobarPedido,
    abrirModalRechazar,
    cerrarModalRechazar,
    confirmarRechazo,
    copiarMensajePedido,
    copiarLink,
    abrirModalQr,
    cerrarModalQr,
    descargarQr,
    refrescarBadgeSilencioso,
    clearCache
  };
})();
