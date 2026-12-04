let App = { user: null, cli: null, inv: {}, modo: 1, modoAdm: 1, tipoGen: 'estandar' };
        const WEB_APP_URL = window.BINGO_CONFIG.PUBLIC_DOMAIN_URL;
        const PUBLIC_DOMAIN_URL = window.BINGO_CONFIG.PUBLIC_DOMAIN_URL;
        const WHATSAPP_COMERCIAL = window.BINGO_CONFIG.WHATSAPP_COMERCIAL;

        function actualizarIconosTema(isDark) {
            document.querySelectorAll('.js-theme-icon, #ico-theme-toggle').forEach((ico) => {
                ico.className = isDark
                    ? 'fa-solid fa-sun text-amber-400 js-theme-icon'
                    : 'fa-solid fa-moon js-theme-icon';
            });
        }

        function toggleTemaLanding() {
            const isDark = document.body.classList.toggle('theme-dark');
            localStorage.setItem('bingoProTheme', isDark ? 'dark' : 'light');
            actualizarIconosTema(isDark);
        }

        function inicializarTemaGuardado() {
            const isDark = localStorage.getItem('bingoProTheme') === 'dark';
            if (isDark) document.body.classList.add('theme-dark');
            actualizarIconosTema(isDark);
        }

        function irALoginDesdeLanding() {
            document.getElementById('v-landing')?.classList.add('hidden');
            document.getElementById('main-mobile-container')?.classList.remove('hidden');
            document.getElementById('v-login').style.display = 'flex';
            document.getElementById('v-login').classList.add('active');
            window.scrollTo(0, 0);
        }

        function irALoginConCodigo() {
            const cod = (document.getElementById('lp-quick-org')?.value || '').trim().toUpperCase();
            if (cod && document.getElementById('login-org')) {
                document.getElementById('login-org').value = cod;
            }
            irALoginDesdeLanding();
            setTimeout(() => document.getElementById(cod ? 'login-user' : 'login-org')?.focus(), 100);
        }

        function volverALanding() {
            document.getElementById('main-mobile-container').classList.add('hidden');
            document.getElementById('v-landing').classList.remove('hidden');
            window.scrollTo(0, 0);
        }

        function abrirWhatsAppComercialDirecto() {
            const txt = "Hola equipo de AppNexo, me interesa información para usar BingoPro en mi evento/organización.";
            window.open(`https://wa.me/${WHATSAPP_COMERCIAL}?text=${encodeURIComponent(txt)}`, '_blank');
        }

        async function enviarSolicitudComercialUI(e) {
            e.preventDefault();
            const payload = {
                nombre: document.getElementById('lc-nom').value.trim(),
                organizacion: document.getElementById('lc-org').value.trim(),
                whatsapp: document.getElementById('lc-wa').value.trim(),
                correo: document.getElementById('lc-email').value.trim(),
                modalidad: document.getElementById('lc-mod').value,
                mensaje: document.getElementById('lc-msg').value.trim()
            };
            const btn = document.getElementById('btn-lc-send');
            const orig = btn.innerHTML;
            btn.disabled = true;
            btn.innerHTML = 'Enviando solicitud...';

            try {
                const r = await call('apiEnviarSolicitudComercial', payload);
                if (r && r.success) {
                    showT(r.message);
                    ['lc-nom','lc-org','lc-wa','lc-email','lc-msg'].forEach(id => document.getElementById(id).value = '');
                } else {
                    showT(r ? r.message : 'No se pudo enviar', true);
                }
            } catch (err) {
                showT('Error de conexión, puedes escribirnos directo por WhatsApp', true);
            } finally {
                btn.disabled = false;
                btn.innerHTML = orig;
            }
        }

        document.addEventListener('DOMContentLoaded', inicializarTemaGuardado);
        function detectarOrgEnUrl() {
          const params = new URLSearchParams(window.location.search);
          const orgParam = (params.get('org') || '').trim().toUpperCase();
          if (!orgParam) return;
          const inpOrg = document.getElementById('login-org');
          if (inpOrg) inpOrg.value = orgParam;
          irALoginDesdeLanding();
          setTimeout(() => document.getElementById('login-user')?.focus(), 120);
        }
        document.addEventListener('DOMContentLoaded', detectarOrgEnUrl);
        let countdownInterval;

        function call(func, ...args) {
            return window.BingoApi.call(func, ...args);
        }

        function showT(msg, isError = false) { 
            const t = document.getElementById('toast'); 
            t.textContent = msg; 
            t.style.background = isError ? '#ef4444' : '#10b981'; 
            t.style.display = 'block'; 
            setTimeout(function() { t.style.display = 'none'; }, 3500); 
        }

        function toggleMisVentas() {
            const cont = document.getElementById('mis-ventas-contenido');
            const ojo = document.getElementById('ojo-ventas');
            if (cont.classList.contains('hidden')) {
                cont.classList.remove('hidden');
                ojo.className = 'fa-solid fa-eye-slash';
            } else {
                cont.classList.add('hidden');
                ojo.className = 'fa-solid fa-eye';
            }
        }

        async function intentarLogin() {
            const orgInput = document.getElementById('login-org') ? document.getElementById('login-org').value.trim().toUpperCase() : '';
            const user = document.getElementById('login-user').value.trim();
            const pass = document.getElementById('login-pass').value.trim();

            if (!user || !pass) return showT('Ingresa ID y Contraseña', true);

            // Si no es el dueño (MASTER), exigimos el código de organización
            if (user.toUpperCase() !== 'MASTER' && !orgInput) {
                return showT('Ingresa el Código de tu Organización', true);
            }

            const btn = document.getElementById('btn-login');
            const originalText = btn.innerHTML;
            btn.innerHTML = '<span class="loader border-t-white"></span> Verificando...';
            btn.disabled = true;

            try {
                let res = await call('verificarCredencialesSaaS', orgInput, user, pass);
                if (res && res.success && res.mfaRequired) {
                    res = await window.BingoMfa.startLoginFlow(res);
                    if (!res || !res.success) {
                        btn.innerHTML = originalText;
                        btn.disabled = false;
                        return;
                    }
                }
                if (res && res.success) {
                    App.user = res.vendedor;
                    App.user.pin = pass;
                    App.esSuperAdmin = res.esSuperAdmin || false;
                    App.org = res.org || null;
                    iniciarApp();
                } else {
                    showT(res ? res.message : 'Error de acceso', true);
                    btn.innerHTML = originalText;
                    btn.disabled = false;
                }
            } catch (e) {
                showT('Error de conexión', true);
                btn.innerHTML = originalText;
                btn.disabled = false;
            }
        }

function iniciarApp(vistaInicial = 'v-dash') {
  const lp = document.getElementById('v-landing');
  const appShell = document.getElementById('main-mobile-container');
  if (lp) lp.classList.add('hidden');
  if (appShell) appShell.classList.remove('hidden');

  document.getElementById('v-login').style.display = 'none';
  document.getElementById('v-login').classList.remove('active');

  // 1. ¿Entró el Dueño de la Plataforma (SuperAdmin)?
  if (App.esSuperAdmin) {
    document.body.classList.remove('desktop-sidebar-on');
    document.getElementById('nav').style.display = 'none';
    go('v-superadmin');
    cargarOrganizacionesSaaS();
    return;
  }

  // 2. Entró un Administrador de Organización o un Vendedor
  document.body.classList.add('desktop-sidebar-on');
  document.getElementById('nav').style.display = 'flex';
  document.getElementById('d-name').textContent = App.user.nombre + (App.org ? ` (${App.org.codigo})` : '');

  const esAdmin = Boolean(App.user.rol && App.user.rol.trim().toLowerCase() === 'administrador');
  if (esAdmin) {
    document.getElementById('n-admin').classList.remove('hidden');
    aplicarPermisosPlan(); // Activa o esconde botones según lo que pagó la organización
  } else {
    document.getElementById('n-admin').classList.add('hidden');
  }

  cargarPatronesMemoria();

  const savedAdmTab = parseInt(sessionStorage.getItem('bingo_last_adm_tab') || '1', 10);
  if (esAdmin && savedAdmTab >= 1 && savedAdmTab <= 7) {
    App.modoAdm = savedAdmTab;
  }

  const target = (vistaInicial && vistaInicial !== 'v-superadmin' && document.getElementById(vistaInicial) && (vistaInicial !== 'v-admin' || esAdmin))
    ? vistaInicial
    : 'v-dash';
  go(target);
}

// Oculta o habilita pestañas del Administrador según el plan que le configuraste
function aplicarPresetPlan(tipo) {
  if (tipo === 'basico') {
    document.getElementById('sa-p-maxvend').value = 5;
    document.getElementById('sa-p-maxcart').value = 600;
    document.getElementById('sa-p-billetera').checked = false;
    document.getElementById('sa-p-verificador').checked = true;
    document.getElementById('sa-p-anular').checked = false;
    document.getElementById('sa-p-fisicos').checked = false;
  } else if (tipo === 'pro') {
    document.getElementById('sa-p-maxvend').value = 20;
    document.getElementById('sa-p-maxcart').value = 2000;
    document.getElementById('sa-p-billetera').checked = true;
    document.getElementById('sa-p-verificador').checked = true;
    document.getElementById('sa-p-anular').checked = true;
    document.getElementById('sa-p-fisicos').checked = true;
  } else {
    document.getElementById('sa-p-maxvend').value = 100;
    document.getElementById('sa-p-maxcart').value = 6000;
    document.getElementById('sa-p-billetera').checked = true;
    document.getElementById('sa-p-verificador').checked = true;
    document.getElementById('sa-p-anular').checked = true;
    document.getElementById('sa-p-fisicos').checked = true;
  }
}

// DICCIONARIO MULTI-IDIOMA (ESPAÑOL, INGLÉS, PORTUGUÉS)
const I18N = {
  es: {
    hola: "Hola,", vender: "Vender", cliente: "Cliente", inicio: "Inicio", admin: "Admin",
    misVentas: "Mis Ventas", recaudado: "Recaudado:", saldoDisp: "Saldo Disp.",
    nuevaVenta: "Nueva Venta", generarPdf: "Generar PDF",
    waMsg: (nom, fecha, hora, link) => `Hola ${nom}, tus cartones de bingo oficial para el ${fecha} a las ${hora}: ${link}`,
    vozDigits: ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'],
    vozLang: 'es-EC',
    vozBingo: '¡Atención! ¡Bingo! ¡Tenemos cartón ganador!'
  },
  en: {
    hola: "Hello,", vender: "Sell", cliente: "Client", inicio: "Home", admin: "Admin",
    misVentas: "My Sales", recaudado: "Collected:", saldoDisp: "Balance",
    nuevaVenta: "New Sale", generarPdf: "Generate PDF",
    waMsg: (nom, fecha, hora, link) => `Hello ${nom}, here are your official bingo cards for ${fecha} at ${hora}: ${link}`,
    vozDigits: ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'],
    vozLang: 'en-US',
    vozBingo: 'Attention! Bingo! We have a winning card!'
  },
  pt: {
    hola: "Olá,", vender: "Vender", cliente: "Cliente", inicio: "Início", admin: "Admin",
    misVentas: "Minhas Vendas", recaudado: "Arrecadado:", saldoDisp: "Saldo Disp.",
    nuevaVenta: "Nova Venda", generarPdf: "Gerar PDF",
    waMsg: (nom, fecha, hora, link) => `Olá ${nom}, suas cartelas de bingo oficial para ${fecha} às ${hora}: ${link}`,
    vozDigits: ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'],
    vozLang: 'pt-BR',
    vozBingo: 'Atenção! Bingo! Temos uma cartela vencedora!'
  }
};

function getMonedaActiva() {
  return (App.org && App.org.permisos && App.org.permisos.moneda) ? App.org.permisos.moneda : '$';
}

function getIdiomaActivo() {
  return (App.org && App.org.permisos && App.org.permisos.idioma) ? App.org.permisos.idioma : 'es';
}

function aplicarIdiomaYMonedaUI() {
  const mon = getMonedaActiva();
  const lang = getIdiomaActivo();
  const t = I18N[lang] || I18N.es;

  if (document.getElementById('org-cfg-moneda')) document.getElementById('org-cfg-moneda').value = mon;
  if (document.getElementById('org-cfg-idioma')) document.getElementById('org-cfg-idioma').value = lang;

  document.querySelectorAll('.currency-symbol').forEach(el => el.textContent = mon);
  if (document.getElementById('n-dash')) document.getElementById('n-dash').innerHTML = `<i class="fa-solid fa-chart-pie"></i>${t.inicio}`;
  if (document.getElementById('n-sell')) document.getElementById('n-sell').innerHTML = `<i class="fa-solid fa-bolt"></i>${t.vender}`;
  if (document.getElementById('b-vender')) document.getElementById('b-vender').innerHTML = `<i class="fa-brands fa-whatsapp text-3xl"></i> ${t.generarPdf}`;
}

async function guardarConfigRegionalOrg() {
  if (!App.org) return showT('Inicia sesión con una organización para guardar moneda/idioma', true);
  const moneda = document.getElementById('org-cfg-moneda').value;
  const idioma = document.getElementById('org-cfg-idioma').value;
  const btn = document.getElementById('btn-save-reg');
  btn.textContent = '...';
  btn.disabled = true;

  try {
    const r = await call('apiGuardarMonedaIdiomaOrg', {
      codigoOrg: App.org.codigo,
      moneda: moneda,
      idioma: idioma
    });
    if (r && r.success) {
      App.org.permisos = r.permisos;
      aplicarIdiomaYMonedaUI();
      loadD();
      showT(`✅ Configurado: ${moneda} (${idioma.toUpperCase()})`);
    } else {
      showT(r ? r.message : 'Error al guardar configuración', true);
    }
  } catch (e) {
    showT('Error: ' + (e.message || e), true);
  } finally {
    btn.textContent = 'Guardar';
    btn.disabled = false;
  }
}

async function guardarAvisoSorteoEnCurso() {
  const sorteo = document.getElementById('ae-sorteo-aviso').value.trim();
  const fechaHora = document.getElementById('ae-fecha-aviso').value;
  if (!sorteo && !fechaHora) {
    return showT('Ingresa el N° de Sorteo o selecciona la Fecha a editar', true);
  }

  const payload = {
    sorteo: sorteo,
    fechaHora: fechaHora,
    colorPdf: document.getElementById('ae-color-edit') ? document.getElementById('ae-color-edit').value : '',
    motorPdf: document.getElementById('ae-motor-edit') ? document.getElementById('ae-motor-edit').value : '',
    fontFileId: document.getElementById('ae-font-edit') ? document.getElementById('ae-font-edit').value : '',
    logoFreeId: document.getElementById('ae-logo-edit') ? document.getElementById('ae-logo-edit').value : '',
    fondoPlantillaId: document.getElementById('ae-fondo-edit') ? document.getElementById('ae-fondo-edit').value : '',
    linkQr: document.getElementById('ae-link-edit') ? document.getElementById('ae-link-edit').value.trim() : '',
    avisoBingo: document.getElementById('ae-texto-aviso') ? document.getElementById('ae-texto-aviso').value.trim() : ''
  };

  const b = document.getElementById('btn-save-aviso');
  const orig = b.innerHTML;
  b.innerHTML = '<span class="loader border-t-white !w-4 !h-4"></span> Actualizando sorteo...';
  b.disabled = true;

  try {
    const r = await call('apiEditarInventarioExistente', payload);
    if (r && r.success) {
      showT(r.message);
    } else {
      showT(r ? r.message : 'Error al actualizar sorteo', true);
    }
  } catch (e) {
    showT('Error: ' + (e.message || e), true);
  } finally {
    b.innerHTML = orig;
    b.disabled = false;
  }
}

function togglePanelFondoPropio() {
  const motor = document.getElementById('ai-motor-pdf').value;
  const box = document.getElementById('box-fondo-propio');
  if (box) {
    if (motor === 'fondo_propio') box.classList.remove('hidden');
    else box.classList.add('hidden');
  }
}

async function cargarFuentesDriveSelect() {
  const sel1 = document.getElementById('ai-font-pdf');
  const sel2 = document.getElementById('ae-font-edit');
  try {
    const r = await call('apiListarFuentesDrive');
    if (r && r.success && r.fonts.length > 0) {
      if (sel1) sel1.innerHTML = '<option value="">Fredoka / Estándar</option>';
      if (sel2) sel2.innerHTML = '<option value="">-- No cambiar --</option>';
      r.fonts.forEach(f => {
        if (sel1) sel1.innerHTML += `<option value="${f.id}">🔤 ${f.nombre}</option>`;
        if (sel2) sel2.innerHTML += `<option value="${f.id}">🔤 ${f.nombre}</option>`;
      });
    }
  } catch (e) {}
}

async function subirLogoOrganizadorUI(inputEl, hiddenInputId = 'ai-logo-free', labelId = 'lbl-upload-logo', previewId = 'prev-logo-free') {
  const file = inputEl.files && inputEl.files[0];
  if (!file) return;

  const lbl = document.getElementById(labelId);
  const prev = previewId ? document.getElementById(previewId) : null;
  const origTxt = lbl ? lbl.textContent : 'Subir';
  if (lbl) lbl.textContent = 'Subiendo...';

  let base64Reducido = '';
  try {
    base64Reducido = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxDim = 260;
          let w = img.width, h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          canvas.width = w;
          canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = () => reject(new Error('Formato no soportado. Usa PNG o JPG.'));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
      reader.readAsDataURL(file);
    });
  } catch (errImg) {
    if (lbl) lbl.textContent = origTxt;
    inputEl.value = '';
    showT(errImg.message || 'Formato de imagen no válido (usa PNG o JPG)', true);
    return;
  }

  try {
    const b64Clean = base64Reducido.split(',')[1];
    const r = await call('apiSubirLogoOrganizador', {
      base64Data: b64Clean,
      mimeType: 'image/png',
      fileName: file.name.replace(/\.[^/.]+$/, "") + ".png",
      codigoOrg: App.org ? App.org.codigo : 'MASTER'
    });

    if (r && r.success) {
      if (document.getElementById(hiddenInputId)) document.getElementById(hiddenInputId).value = r.fileId;
      if (prev) { prev.src = base64Reducido; prev.classList.remove('hidden'); }
      if (lbl) lbl.textContent = '¡Logo Listo!';
      showT('✅ Logo subido a Drive');
    } else {
      if (lbl) lbl.textContent = origTxt;
      showT(r ? r.message : 'Error del servidor al subir logo', true);
    }
  } catch (errNet) {
    if (lbl) lbl.textContent = origTxt;
    showT('Error de conexión subiendo logo: ' + (errNet.message || errNet), true);
  } finally {
    inputEl.value = '';
  }
}

async function subirFondoPlantillaUI(inputEl, hiddenInputId = 'ai-fondo-id', labelId = 'lbl-upload-fondo') {
  const file = inputEl.files && inputEl.files[0];
  if (!file) return;

  const lbl = document.getElementById(labelId);
  const origTxt = lbl ? lbl.textContent : 'Subir Fondo';
  if (lbl) lbl.textContent = 'Subiendo plantilla A4...';

  try {
    const base64Fondo = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxDim = 1600; // Alta calidad A4 rápida de transferir
          let w = img.width, h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          canvas.width = w;
          canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.88));
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

    const b64Clean = base64Fondo.split(',')[1];
    const r = await call('apiSubirFondoPlantilla', {
      base64Data: b64Clean,
      mimeType: 'image/jpeg',
      fileName: file.name.replace(/\.[^/.]+$/, "") + ".jpg",
      codigoOrg: App.org ? App.org.codigo : 'MASTER'
    });

    if (r && r.success) {
      if (document.getElementById(hiddenInputId)) document.getElementById(hiddenInputId).value = r.fileId;
      if (lbl) lbl.textContent = '✅ Plantilla A4 Lista';
      showT('✅ Plantilla de fondo guardada en Drive');
    } else {
      if (lbl) lbl.textContent = origTxt;
      showT(r ? r.message : 'Error subiendo fondo', true);
    }
  } catch (err) {
    if (lbl) lbl.textContent = origTxt;
    showT('Error procesando plantilla', true);
  }
}

// GENERA Y DESCARGA EL MODELO GUÍA EXACTO (PARA 4 CARTONES A4 VERTICAL O 2 CARTONES A4 HORIZONTAL COMO COLAB)
function descargarModeloGuiaPlantilla(cantPorHoja = 4) {
  const esDos = (cantPorHoja === 2);
  const scale = 6; // 6 px por milímetro
  const wMm = esDos ? 297 : 210;
  const hMm = esDos ? 210 : 297;

  const canvas = document.createElement('canvas');
  canvas.width = wMm * scale;
  canvas.height = hMm * scale;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#475569';
  ctx.font = 'bold 22px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(`PLANTILLA GUÍA OFICIAL (${cantPorHoja} CARTONES POR HOJA A4 ${esDos ? 'HORIZONTAL' : 'VERTICAL'}) - BORRA ESTA CAPA ANTES DE EXPORTAR`, canvas.width / 2, 7 * scale);

  const coords = esDos
    ? [
        { left: 18, top: 20, w: 120, h: 170, idTop: 22, idRight: 10, gridTop: 48, gridLeft: 7.5, gridW: 105, gridH: 110 },
        { left: 159, top: 20, w: 120, h: 170, idTop: 22, idRight: 10, gridTop: 48, gridLeft: 7.5, gridW: 105, gridH: 110 }
      ]
    : [
        { left: 10,  top: 12,  w: 90, h: 130, idTop: 17, idRight: 6, gridTop: 35, gridLeft: 5, gridW: 80, gridH: 90 },
        { left: 110, top: 12,  w: 90, h: 130, idTop: 17, idRight: 6, gridTop: 35, gridLeft: 5, gridW: 80, gridH: 90 },
        { left: 10,  top: 155, w: 90, h: 130, idTop: 17, idRight: 6, gridTop: 35, gridLeft: 5, gridW: 80, gridH: 90 },
        { left: 110, top: 155, w: 90, h: 130, idTop: 17, idRight: 6, gridTop: 35, gridLeft: 5, gridW: 80, gridH: 90 }
      ];

  coords.forEach((p, idx) => {
    const cx = p.left * scale, cy = p.top * scale, cw = p.w * scale, ch = p.h * scale;
    // Borde exterior del cartón
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 6]);
    ctx.strokeRect(cx, cy, cw, ch);
    ctx.setLineDash([]);

    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 20px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(`ARTE / TÍTULO CARTÓN ${idx + 1}`, cx + 15, cy + 35);

    // Zona donde el sistema imprime el #0001
    const idX = (p.left + p.w - p.idRight - 28) * scale;
    const idY = (p.top + p.idTop - 5) * scale;
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.fillRect(idX, idY, 28 * scale, 9 * scale);
    ctx.strokeRect(idX, idY, 28 * scale, 9 * scale);
    ctx.fillStyle = '#b45309';
    ctx.font = 'bold 22px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('#000' + (idx + 1), idX + (14 * scale), idY + (6 * scale));

    // Cuadrícula 5x5 donde el sistema imprime los 24 números
    const gx = (p.left + p.gridLeft) * scale;
    const gy = (p.top + p.gridTop) * scale;
    const gw = p.gridW * scale;
    const gh = p.gridH * scale;
    const cellW = gw / 5;
    const cellH = gh / 5;

    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const x = gx + c * cellW;
        const y = gy + r * cellH;
        ctx.fillStyle = (r === 2 && c === 2) ? '#dcfce7' : '#ffffff';
        ctx.fillRect(x, y, cellW, cellH);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, cellW, cellH);

        ctx.fillStyle = (r === 2 && c === 2) ? '#15803d' : '#cbd5e1';
        ctx.font = (r === 2 && c === 2) ? 'bold 18px Arial' : 'bold 34px Arial';
        ctx.textAlign = 'center';
        ctx.fillText((r === 2 && c === 2) ? 'FREE (TU LOGO)' : `${c * 15 + r + 1}`, x + cellW / 2, y + cellH / 2 + 10);
      }
    }
  });

  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `Plantilla_Guia_Bingo_${cantPorHoja}_por_Hoja_A4.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showT(`📐 Modelo Guía (${cantPorHoja}/hoja) descargado`);
}

function aplicarPermisosPlan() {
  cargarFuentesDriveSelect();
  aplicarIdiomaYMonedaUI();
  if (!App.org || !App.org.permisos) return;
  const p = App.org.permisos;
  if (document.getElementById('btn-adm2')) document.getElementById('btn-adm2').style.display = (p.usaVerificador === false) ? 'none' : 'inline-block';
  if (document.getElementById('btn-adm4')) document.getElementById('btn-adm4').style.display = (p.permiteAnular === false) ? 'none' : 'inline-block';
  if (document.getElementById('btn-adm6')) document.getElementById('btn-adm6').style.display = (p.permiteFisicos === false) ? 'none' : 'inline-block';
  if (p.maxCartonesEvento && document.getElementById('ai-tot')) {
    document.getElementById('ai-tot').placeholder = `Máx: ${p.maxCartonesEvento}`;
    document.getElementById('ai-tot').max = p.maxCartonesEvento;
  }
}

async function crearOrganizacionSaaS() {
  const datos = {
    passMaster: App.user.pin,
    codigoOrg: document.getElementById('sa-cod').value.trim().toUpperCase(),
    nombreOrg: document.getElementById('sa-nom').value.trim(),
    adminId: document.getElementById('sa-adm-id').value.trim().toUpperCase(),
    adminNombre: document.getElementById('sa-adm-nom').value.trim(),
    adminPass: document.getElementById('sa-adm-pass').value.trim(),
    permisosObj: {
      usaBilletera: document.getElementById('sa-p-billetera').checked,
      usaVerificador: document.getElementById('sa-p-verificador').checked,
      permiteAnular: document.getElementById('sa-p-anular').checked,
      permiteFisicos: document.getElementById('sa-p-fisicos').checked,
      maxVendedores: parseInt(document.getElementById('sa-p-maxvend').value) || 15,
      maxCartonesEvento: parseInt(document.getElementById('sa-p-maxcart').value) || 1500
    }
  };

  if (!datos.codigoOrg || !datos.nombreOrg || !datos.adminId || !datos.adminPass) {
    return showT('Completa los datos de la organización y su Admin', true);
  }

  const btn = document.getElementById('btn-crear-org');
  const txtOriginal = btn.innerHTML;
  btn.innerHTML = '<span class="loader border-t-white"></span> Clonando Base de Datos en Drive...';
  btn.disabled = true;

  try {
    const r = await call('apiCrearOrganizacionSaaS', datos);
    if (r && r.success) {
      showT(r.message);
      ['sa-cod', 'sa-nom', 'sa-adm-id', 'sa-adm-nom', 'sa-adm-pass'].forEach(id => document.getElementById(id).value = '');
      cargarOrganizacionesSaaS();
      const waLead = SOLICITUD_EN_APROBACION ? SOLICITUD_EN_APROBACION.whatsapp : '';
      mostrarCredencialesNuevaOrg_(datos, waLead);
      if (SOLICITUD_EN_APROBACION) {
        await call('apiActualizarEstadoSolicitudSaaS', App.user ? App.user.pin : '', SOLICITUD_EN_APROBACION.fila, 'Aprobada');
        SOLICITUD_EN_APROBACION = null;
        await cargarSolicitudesMaster();
        }
    } else {
      showT(r ? r.message : 'Error creando organización', true);
    }
  } catch (e) {
    showT('Error de conexión con el servidor', true);
  } finally {
    btn.innerHTML = txtOriginal;
    btn.disabled = false;
  }
}

let listaOrgsCache = [];

async function cargarOrganizacionesSaaS() {
  const cont = document.getElementById('sa-lista-orgs');
  cont.innerHTML = '<div class="p-4 text-center text-xs text-gray-400">Consultando Hoja Maestra...</div>';
  const r = await call('apiListarOrganizacionesSaaS', App.user.pin);
  if (r && r.success) {
    listaOrgsCache = r.data || [];
    const totalActivas = listaOrgsCache.filter(x => x.estado === 'Activo').length;
    if (document.getElementById('sa-stat-total')) document.getElementById('sa-stat-total').textContent = listaOrgsCache.length;
    if (document.getElementById('sa-stat-activas')) document.getElementById('sa-stat-activas').textContent = totalActivas;
    renderOrganizacionesSaaS();
    cargarSolicitudesMaster();
  }
}

function renderOrganizacionesSaaS() {
  const cont = document.getElementById('sa-lista-orgs');
  if (!cont) return;
  const q = (document.getElementById('sa-filtro-texto')?.value || '').trim().toLowerCase();
  const est = (document.getElementById('sa-filtro-estado')?.value || 'Todas').toLowerCase();

  const filtradas = listaOrgsCache
    .map((o, origIdx) => ({ o, origIdx }))
    .filter(({ o }) => {
      const matchTexto = !q ||
        String(o.codigo || '').toLowerCase().includes(q) ||
        String(o.nombre || '').toLowerCase().includes(q);
      const matchEstado = est === 'todas' || String(o.estado || '').toLowerCase() === est;
      return matchTexto && matchEstado;
    });

  if (filtradas.length === 0) {
    cont.innerHTML = '<div class="p-4 text-center text-xs text-gray-400">No hay organizaciones que coincidan con el filtro.</div>';
    return;
  }

  cont.innerHTML = filtradas.map(({ o, origIdx }) => {
    const activo = o.estado === 'Activo';
    const p = o.permisos || {};
    return `
      <div class="py-3.5 flex flex-wrap justify-between items-center gap-2">
        <div>
          <div class="flex items-center gap-1.5">
            <span class="font-black text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-lg text-xs">${o.codigo}</span>
            <span class="font-bold text-gray-900 text-sm">${o.nombre}</span>
          </div>
          <div class="flex flex-wrap gap-1.5 mt-1.5 text-[10px] font-bold text-gray-600">
            <span class="bg-gray-100 px-2 py-0.5 rounded">👥 ${p.maxVendedores || 15} Vend.</span>
            <span class="bg-blue-50 text-blue-700 px-2 py-0.5 rounded">🎫 ${p.maxCartonesEvento || 1500} Cart./Ev</span>
            <span class="px-1.5 py-0.5 rounded ${p.usaBilletera !== false ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-400'}">💰 Saldo</span>
            <span class="px-1.5 py-0.5 rounded ${p.usaVerificador !== false ? 'bg-purple-50 text-purple-700' : 'bg-gray-100 text-gray-400'}">🎱 Verif.</span>
          </div>
        </div>
        <div class="flex items-center gap-1.5 flex-shrink-0">
          <button type="button" onclick="copiarAccesoOrg(${origIdx})" title="Copiar enlace para WhatsApp" class="px-2.5 py-1.5 rounded-xl font-bold text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200">
            <i class="fa-solid fa-link"></i> Acceso
          </button>
          <button type="button" onclick="abrirModalEditarPlan(${origIdx})" class="px-2.5 py-1.5 rounded-xl font-bold text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200">
            <i class="fa-solid fa-sliders"></i> Plan
          </button>
          <button type="button" onclick="cambiarEstadoOrg('${o.codigo}', '${activo ? 'Suspendido' : 'Activo'}')"
                  class="px-3 py-1.5 rounded-xl font-bold text-xs ${activo ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}">
            ${o.estado}
          </button>
        </div>
      </div>`;
  }).join('');
}

async function copiarTextoPortapapeles_(texto, msgExito) {
  try {
    await navigator.clipboard.writeText(texto);
    showT(msgExito || 'Copiado al portapapeles');
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = texto;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showT(msgExito || 'Copiado al portapapeles');
  }
}

function copiarAccesoOrg(idx) {
  const org = listaOrgsCache[idx];
  if (!org) return;
  const base = String(PUBLIC_DOMAIN_URL || window.location.origin).replace(/\/$/, '');
  const link = `${base}/?org=${encodeURIComponent(org.codigo)}`;
  const msg = `🎉 *Acceso a BingoPro — ${org.nombre}*\n\n🔗 Enlace directo: ${link}\n🏢 Código de Organización: *${org.codigo}*\n\nIngresa con tu ID de usuario y PIN asignado.`;
  copiarTextoPortapapeles_(msg, `Acceso de ${org.codigo} copiado para WhatsApp`);
}

function mostrarCredencialesNuevaOrg_(datos, waRaw) {
  const box = document.getElementById('sa-credenciales-box');
  if (!box) return;
  const base = String(PUBLIC_DOMAIN_URL || window.location.origin).replace(/\/$/, '');
  const link = `${base}/?org=${encodeURIComponent(datos.codigoOrg)}`;
  const msg = `🎉 *¡Bienvenido a BingoPro!*\n\nTu organización *${datos.nombreOrg}* ya está activa.\n\n🔗 *Acceso directo:* ${link}\n🏢 *Código Org:* ${datos.codigoOrg}\n👤 *ID Admin:* ${datos.adminId}\n🔑 *PIN de acceso:* ${datos.adminPass}\n\n_(En tu primer ingreso te pedirá vincular tu app autenticadora 2FA para proteger tu cuenta)._`;

  window._ULTIMO_MSG_ONBOARDING = msg;
  const tel = String(waRaw || '').replace(/\D/g, '');
  const waUrl = tel
    ? `https://wa.me/${tel}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;

  box.innerHTML = `
    <div class="flex items-start justify-between gap-2 mb-2">
      <div>
        <p class="text-xs font-black text-emerald-800">✅ Organización ${datos.codigoOrg} lista para entregar</p>
        <p class="text-[11px] text-emerald-700">Admin: <b>${datos.adminId}</b> · PIN: <b>${datos.adminPass}</b></p>
      </div>
      <button type="button" onclick="document.getElementById('sa-credenciales-box').classList.add('hidden')" class="text-emerald-700 text-xs font-bold px-1.5">✕</button>
    </div>
    <div class="grid grid-cols-2 gap-2">
      <button type="button" onclick="copiarTextoPortapapeles_(window._ULTIMO_MSG_ONBOARDING, 'Credenciales copiadas para WhatsApp')" class="h-9 rounded-xl bg-white border border-emerald-300 text-emerald-800 font-black text-xs hover:bg-emerald-100 transition">
        <i class="fa-regular fa-copy mr-1"></i> Copiar datos
      </button>
      <a href="${waUrl}" target="_blank" class="h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 transition">
        <i class="fa-brands fa-whatsapp text-sm"></i> Enviar WhatsApp
      </a>
    </div>`;
  box.classList.remove('hidden');
}

let MASTER_SOLICITUDES_CACHE = [];
let SOLICITUD_EN_APROBACION = null;

async function cargarSolicitudesMaster() {
  const cont = document.getElementById('lista-solicitudes-master');
  if (!cont) return;
  try {
    const r = await call('apiListarSolicitudesComercialesSaaS', App.user ? App.user.pin : '');
    if (r && r.success) {
      MASTER_SOLICITUDES_CACHE = r.data || [];
      renderSolicitudesMaster();
    } else {
      cont.innerHTML = `<p class="text-xs text-red-500 text-center py-3">${r ? r.message : 'Error al cargar'}</p>`;
    }
  } catch (e) {
    cont.innerHTML = '<p class="text-xs text-red-500 text-center py-3">Error de red al leer solicitudes</p>';
  }
}

function renderSolicitudesMaster() {
  const cont = document.getElementById('lista-solicitudes-master');
  const badge = document.getElementById('badge-solicitudes-pendientes');
  const filtro = (document.getElementById('filtro-estado-solicitudes')?.value || 'Pendiente').toLowerCase();
  if (!cont) return;

  const pendientesCount = MASTER_SOLICITUDES_CACHE.filter(s => s.estado.toLowerCase() === 'pendiente').length;
  if (badge) badge.textContent = pendientesCount;

  const filtradas = MASTER_SOLICITUDES_CACHE.filter(s => filtro === 'todas' || s.estado.toLowerCase() === filtro);
  if (!filtradas.length) {
    cont.innerHTML = '<p class="text-xs text-slate-400 text-center py-5">No hay solicitudes en esta vista.</p>';
    return;
  }

  cont.innerHTML = filtradas.map(s => {
    const telLimpio = String(s.whatsapp || '').replace(/\D/g, '');
    const waUrl = telLimpio ? `https://wa.me/${telLimpio}?text=${encodeURIComponent('Hola ' + s.nombre + ', recibimos tu solicitud para BingoPro.')}` : '';
    const esPendiente = s.estado.toLowerCase() === 'pendiente';
    return `
      <div class="p-3.5 rounded-2xl border ${esPendiente ? 'border-amber-200 bg-amber-50/40' : 'border-slate-200 bg-slate-50'} space-y-2">
        <div class="flex items-start justify-between gap-2">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-black text-sm text-slate-800">${s.organizacion || s.nombre}</span>
              <span class="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-indigo-100 text-indigo-700">${s.plan || 'Pro'}</span>
              <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${esPendiente ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}">${s.estado}</span>
            </div>
            <p class="text-xs text-slate-500 mt-0.5">${s.nombre} ${s.whatsapp ? '· ' + s.whatsapp : ''} ${s.fecha ? '· ' + s.fecha : ''}</p>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${waUrl ? `<a href="${waUrl}" target="_blank" title="Abrir WhatsApp" class="w-8 h-8 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center text-xs"><i class="fa-brands fa-whatsapp"></i></a>` : ''}
            ${esPendiente ? `
              <button type="button" onclick="prepararAprobacionSolicitud(${s.fila})" class="px-3 h-8 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs">
                Aprobar 1-clic
              </button>
              <button type="button" onclick="cambiarEstadoSolicitudMaster(${s.fila}, 'Descartada')" title="Descartar" class="w-8 h-8 rounded-xl bg-slate-200 hover:bg-red-100 text-slate-600 hover:text-red-600 flex items-center justify-center text-xs">
                <i class="fa-solid fa-xmark"></i>
              </button>
            ` : ''}
          </div>
        </div>
        ${s.detalle ? `<p class="text-xs text-slate-600 bg-white/80 px-2.5 py-1.5 rounded-xl border border-slate-100">${s.detalle}</p>` : ''}
      </div>
    `;
  }).join('');
}

function generarCodigoOrgSugerido_(texto) {
  const base = String(texto || 'ORG').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '').toUpperCase().substring(0, 4) || 'BING';
  const num = String(Math.floor(10 + Math.random() * 89));
  return base + num;
}

function prepararAprobacionSolicitud(fila) {
  const sol = MASTER_SOLICITUDES_CACHE.find(x => x.fila === fila);
  if (!sol) return;
  SOLICITUD_EN_APROBACION = sol;

  const setVal = (ids, val) => {
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) { el.value = val; return; }
    }
  };

    setVal(['sa-cod', 'master-org-codigo', 'new-org-code'], generarCodigoOrgSugerido_(sol.organizacion || sol.nombre));
    setVal(['sa-nom', 'master-org-nombre', 'new-org-name'], sol.organizacion || sol.nombre);
    setVal(['sa-adm-id', 'master-admin-id', 'new-admin-id'], 'ADMIN1');
    setVal(['sa-adm-nom', 'master-admin-nombre', 'new-admin-name'], sol.nombre);
    setVal(['sa-adm-pass', 'master-admin-pin', 'new-admin-pin'], String(Math.floor(1000 + Math.random() * 9000)));
  // Aplicar preset del plan solicitado si existe la función en tu página
  const planLow = String(sol.plan || '').toLowerCase();
  if (typeof aplicarPresetPlan === 'function') {
    if (planLow.includes('full')) aplicarPresetPlan('full');
    else if (planLow.includes('bas') || planLow.includes('bás')) aplicarPresetPlan('basico');
    else aplicarPresetPlan('pro');
  }

  showT('Datos cargados en Nueva Organización. Revisa y pulsa Clonar Base de Datos.');
}

async function cambiarEstadoSolicitudMaster(fila, nuevoEstado) {
  const r = await call('apiActualizarEstadoSolicitudSaaS', App.user ? App.user.pin : '', fila, nuevoEstado);
  if (r && r.success) {
    showT('Solicitud marcada como ' + nuevoEstado);
    cargarSolicitudesMaster();
  } else {
    showT(r ? r.message : 'No se pudo actualizar', true);
  }
}

function abrirModalEditarPlan(idx) {
  const org = listaOrgsCache[idx];
  if (!org) return;
  const p = org.permisos || {};
  document.getElementById('ep-codigo').value = org.codigo;
  document.getElementById('ep-titulo-org').textContent = `${org.nombre} (${org.codigo})`;
  document.getElementById('ep-billetera').checked = p.usaBilletera !== false;
  document.getElementById('ep-verificador').checked = p.usaVerificador !== false;
  document.getElementById('ep-anular').checked = p.permiteAnular !== false;
  document.getElementById('ep-fisicos').checked = p.permiteFisicos !== false;
  document.getElementById('ep-maxvend').value = p.maxVendedores || 15;
  document.getElementById('ep-maxcart').value = p.maxCartonesEvento || 1500;

  const m = document.getElementById('modal-editar-plan');
  m.classList.remove('hidden');
  m.style.display = 'flex';
}

function cerrarModalEditarPlan() {
  const m = document.getElementById('modal-editar-plan');
  m.classList.add('hidden');
  m.style.display = 'none';
}

async function guardarEdicionPlanSaaS() {
  const codigo = document.getElementById('ep-codigo').value;
  const nuevosPermisos = {
    usaBilletera: document.getElementById('ep-billetera').checked,
    usaVerificador: document.getElementById('ep-verificador').checked,
    permiteAnular: document.getElementById('ep-anular').checked,
    permiteFisicos: document.getElementById('ep-fisicos').checked,
    maxVendedores: parseInt(document.getElementById('ep-maxvend').value) || 15,
    maxCartonesEvento: parseInt(document.getElementById('ep-maxcart').value) || 1500
  };

  const btn = document.getElementById('btn-save-plan');
  const txtOrig = btn.innerHTML;
  btn.innerHTML = 'Guardando...';
  btn.disabled = true;

  try {
    const r = await call('apiActualizarPlanOrgSaaS', App.user.pin, codigo, nuevosPermisos);
    if (r && r.success) {
      showT(`Plan de ${codigo} actualizado con éxito`);
      cerrarModalEditarPlan();
      cargarOrganizacionesSaaS();
    } else {
      showT(r.message || 'Error al actualizar plan', true);
    }
  } catch (e) {
    showT('Error de conexión', true);
  } finally {
    btn.innerHTML = txtOrig;
    btn.disabled = false;
  }
}


async function cambiarEstadoOrg(codigo, nuevoEstado) {
  const r = await call('apiCambiarEstadoOrgSaaS', App.user.pin, codigo, nuevoEstado);
  if (r && r.success) {
    showT(`Organización ${codigo} ahora está: ${nuevoEstado}`);
    cargarOrganizacionesSaaS();
  } else {
    showT(r.message || 'Error al cambiar estado', true);
  }
}
        
        function go(v) { 
            let views = document.querySelectorAll('.view');
            for(let i=0; i<views.length; i++) {
                if(views[i].id !== 'v-login') views[i].classList.remove('active');
            }
            document.getElementById(v).classList.add('active'); 
            
            let navs = document.querySelectorAll('.nav-item');
            for(let i=0; i<navs.length; i++) navs[i].classList.remove('active');
            
            let targetNav = v === 'v-admin' ? 'n-admin' : 'n-' + v.split('-')[1];
            let navElement = document.getElementById(targetNav);

            if (v && v.startsWith('v-') && v !== 'v-login' && v !== 'v-landing') {
              sessionStorage.setItem('bingo_last_view', v);
            }
            if(navElement) navElement.classList.add('active'); 
            
            if(v === 'v-sell') loadF(); 
            if(v === 'v-dash') loadD(); 
            if(v === 'v-admin') setModoAdmin(App.modoAdm); 
        }

        async function loadD() {  
            try {  
                const r = await call('obtenerDatosDashboard', App.user.id);  
                if(r) {  
                    document.getElementById('d-ventas').textContent = r.misVentas;  
                    document.getElementById('d-dinero').textContent = r.recaudado.toFixed(2);  
                    if (document.getElementById('d-saldo') && r.miSaldo !== undefined) {
                        document.getElementById('d-saldo').textContent = '$' + Number(r.miSaldo).toFixed(2);
                    }
                    
                    const divHistorial = document.getElementById('d-historial-lista');
                    if (r.historial && r.historial.length > 0) {
                        let htmlHistorial = '';
                        r.historial.forEach(sorteo => {
                            htmlHistorial += `
                                <div class="p-3 grid grid-cols-3 text-sm items-center hover:bg-gray-50 transition">
                                    <div class="font-bold text-gray-700">${sorteo.fecha}</div>
                                    <div class="text-center text-blue-600 font-semibold">${sorteo.cartones}</div>
                                    <div class="text-right text-green-600 font-black">$${sorteo.dinero.toFixed(2)}</div>
                                </div>
                            `;
                        });
                        if (divHistorial) divHistorial.innerHTML = htmlHistorial;
                    } else {
                        if (divHistorial) divHistorial.innerHTML = '<div class="p-4 text-center text-xs text-gray-400">Aún no tienes ventas registradas.</div>';
                    }
                }

                const p = await call('apiObtenerProgresoGlobal');
                const divProgreso = document.getElementById('d-estadisticas-eventos');
                
                if (p && p.success && p.data.length > 0) {
                    let htmlProgreso = '';
                    p.data.forEach(s => {
                        let colorBarra = s.porcentaje >= 80 ? 'bg-green-500' : (s.porcentaje >= 40 ? 'bg-blue-500' : 'bg-orange-400');
                        htmlProgreso += `
                        <div class="mb-4 last:mb-0">
                            <div class="flex justify-between text-xs mb-1">
                                <span class="font-bold text-gray-700">${s.fecha}</span>
                                <span class="font-black text-gray-800">${s.porcentaje}% <span class="text-gray-400 font-normal">(${s.vendidos}/${s.total})</span></span>
                            </div>
                            <div class="w-full bg-gray-100 rounded-full h-2.5 border border-gray-200">
                                <div class="${colorBarra} h-2.5 rounded-full transition-all duration-1000" style="width: ${s.porcentaje}%"></div>
                            </div>
                        </div>`;
                    });
                    if (divProgreso) divProgreso.innerHTML = htmlProgreso;
                } else {
                    if (divProgreso) divProgreso.innerHTML = '<div class="text-center text-xs text-gray-400 py-4">No hay sorteos activos.</div>';
                }

            } catch(e) {
                const divHistorial = document.getElementById('d-historial-lista');
                if(divHistorial && divHistorial.innerHTML.includes('Cargando')) {
                    divHistorial.innerHTML = '<div class="p-4 text-center text-xs text-gray-400">Error al cargar datos.</div>';
                }
            }  
        }

        function toggleHistorial() {
            const contenedor = document.getElementById('contenedor-historial');
            const icono = document.getElementById('icono-historial');
            if (contenedor.classList.contains('hidden')) {
                contenedor.classList.remove('hidden');
                icono.classList.replace('fa-chevron-down', 'fa-chevron-up');
            } else {
                contenedor.classList.add('hidden');
                icono.classList.replace('fa-chevron-up', 'fa-chevron-down');
            }
        }

        async function loadF() { 
            const s = document.getElementById('s-fecha'); 
            s.innerHTML = '<option>Cargando...</option>'; 
            App.inv = await call('obtenerDatosInventario'); 
            s.innerHTML = '<option value="">-- Sorteo --</option>'; 
            let fechas = Object.keys(App.inv);
            for(let i=0; i<fechas.length; i++) {
                s.innerHTML += '<option value="' + fechas[i] + '">' + fechas[i] + '</option>';
            }
        }
        
        function updPaq() { 
            const f = document.getElementById('s-fecha').value; 
            const sp = document.getElementById('s-paquete'); 
            if(!f) { 
                sp.classList.add('hidden'); 
                document.getElementById('div-multi-pack').style.display='none'; 
                return; 
            } 
            sp.innerHTML = '<option value="">-- Paquete --</option>'; 
            let paquetes = App.inv[f];
            for(let i=0; i<paquetes.length; i++) {
                sp.innerHTML += '<option value="' + paquetes[i] + '">' + paquetes[i] + ' Cartones</option>';
            }
            sp.classList.remove('hidden'); 
        }
        
        function calcTotalCartones() {
            let p = parseInt(document.getElementById('s-paquete').value) || 0;
            let m = parseInt(document.getElementById('s-multi').value) || 1;
            if(p > 0) document.getElementById('div-multi-pack').style.display = 'block';
            document.getElementById('total-cartones-text').textContent = p * m;
        }
        
        function modPaq(val) {
            let i = document.getElementById('s-multi'); 
            let n = parseInt(i.value) + val;
            if(n >= 1 && n <= 20) { i.value = n; calcTotalCartones(); }
        }

        function setModo(m) { 
            App.modo = m; 
            document.getElementById('btn-m1').className = m==1 ? 'tab-btn tab-active' : 'tab-btn tab-inactive'; 
            document.getElementById('btn-m2').className = m==2 ? 'tab-btn tab-active' : 'tab-btn tab-inactive'; 
            document.getElementById('modo-rapido').style.display = m==1 ? 'block' : 'none'; 
            document.getElementById('modo-buscar').style.display = m==2 ? 'block' : 'none'; 
        }
        
        async function buscarC() { 
            const q = document.getElementById('b-txt').value;
            const div = document.getElementById('b-res'); 
            if(q.length<3) return showT('Mínimo 3 letras/números', true); 
            
            div.innerHTML = '<div class="p-2 text-center"><span class="loader border-t-blue-600"></span></div>'; 
            try {
                const r = await call('buscarCliente', q); 
                div.innerHTML = ''; 
                if(!r || r.length===0) {
                    div.innerHTML = '<p class="text-gray-500 text-center p-2">No encontrado</p>';
                    return;
                }
                for(let i=0; i<r.length; i++) {
                    let c = r[i];
                    let d = document.createElement('div'); 
                    d.className = "p-3 border-b flex justify-between items-center active:bg-gray-100 cursor-pointer"; 
                    d.innerHTML = '<div><b class="text-gray-800">' + c.nombre + '</b><br><span class="text-xs text-gray-500">' + c.telefono + '</span></div> <button class="bg-blue-100 text-blue-600 px-3 py-1 rounded font-bold">Elegir</button>'; 
                    d.onclick = function() {
                        App.cli = c; 
                        document.getElementById('b-res').innerHTML = '';
                        document.getElementById('b-datos').innerHTML = c.nombre + ' <br><span class="text-xs text-blue-600">' + c.telefono + '</span>';
                        document.getElementById('b-sel').classList.remove('hidden'); 
                        document.getElementById('b-txt').value = '';
                    };
                    div.appendChild(d); 
                }
            } catch(e) { div.innerHTML = '<p class="text-red-500 p-2 text-center">Error al buscar</p>'; }
        }
        
        function limpiarC() { 
            App.cli = null; 
            document.getElementById('b-sel').classList.add('hidden'); 
        }
        
        async function guardarC() {
            const n = document.getElementById('a-nom').value;
            const t = document.getElementById('a-tel').value;
            const b = document.getElementById('b-guardar');
            if(!n || !t) return showT('Nombre y WhatsApp obligatorios', true); 
            
            let numW = t.replace(/\D/g, ''); 
            if(numW.startsWith('0')) { return showT('Quita el 0 inicial. Usa el cód. país (Ej: 593...)', true); }
            if(numW.startsWith('593')) {
                if(numW.length !== 12) return showT('WhatsApp de Ecuador inválido.', true);
            } else {
                if(numW.length < 10 || numW.length > 15) return showT('WhatsApp internacional inválido.', true);
            }

            const o = b.innerHTML;
            b.innerHTML = '<span class="loader border-t-white"></span> Guardando...'; 
            b.disabled = true;
            try {
                const r = await call('registrarCliente', { nombre: n, telefono: numW, correo: document.getElementById('a-cor').value, vendedorId: App.user.id });
                if(r && r.success) { 
                    showT('¡Cliente guardado!'); 
                    document.getElementById('a-nom').value = ''; 
                    document.getElementById('a-tel').value = ''; 
                    document.getElementById('a-cor').value = '';
                    setModo(2); 
                    App.cli = r.cliente;
                    document.getElementById('b-datos').innerHTML = r.cliente.nombre + ' <br><span class="text-xs text-blue-600">' + r.cliente.telefono + '</span>';
                    document.getElementById('b-sel').classList.remove('hidden');
                    go('v-sell'); 
                } else showT('Error al guardar', true);
            } catch(e) { showT('Error de conexión', true); } finally { b.innerHTML = o; b.disabled = false; }
        }

        async function vender() {
    const f = document.getElementById('s-fecha').value;
    const p = document.getElementById('s-paquete').value;
    const multi = document.getElementById('s-multi').value;
    if (!f || !p) return showT('Datos incompletos', true);

    let idC = "", numW = "", nomW = "";
    if (App.modo == 1) {
        let rawTel = document.getElementById('r-tel').value;
        numW = rawTel.replace(/\D/g, '');
        nomW = document.getElementById('r-nom').value.trim();
        if (!nomW || nomW.length < 2) return showT('El Nombre del cliente es obligatorio', true);
    } else {
        if (!App.cli) return showT('Busca a un cliente primero', true);
        idC = App.cli.id;
        numW = String(App.cli.telefono).replace(/\D/g, '');
        nomW = App.cli.nombre;
    }

    if (numW.startsWith('0')) { return showT('Quita el 0 inicial.', true); }
    if (numW.startsWith('593')) {
        if (numW.length !== 12) return showT('WhatsApp Ecuador inválido.', true);
    } else {
        if (numW.length < 10 || numW.length > 15) return showT('WhatsApp inválido.', true);
    }

    const b = document.getElementById('b-vender');
    const o = b.innerHTML;
    b.innerHTML = '<span class="loader border-t-white"></span> Generando PDF...';
    b.disabled = true;

    let trxCreadaSinEntrega = null;
    const revertirSiFalla = async (msgError) => {
        if (trxCreadaSinEntrega) {
            try { await call('apiAnularTransaccion', trxCreadaSinEntrega); } catch (_) {}
            trxCreadaSinEntrega = null;
        }
        showT(msgError, true);
        b.onclick = vender;
        b.innerHTML = o;
        b.style.background = '';
        b.disabled = false;
    };

    try {
        const r = await call('venderCarton', {
            fechaBingo: f,
            cantidad: p,
            numPaquetes: multi,
            clienteId: idC,
            vendedorId: App.user.id,
            pin: App.user.pin || document.getElementById('login-pass').value,
            vendedorNombre: App.user.nombre,
            clienteNombre: nomW,
            clienteTelefono: numW,
            numerosSuerte: document.getElementById('s-suerte') ? document.getElementById('s-suerte').value : '',
            montoPersonalizado: ''
        });

        if (r && r.success) {
            const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
            let fechaBingo = r.fecha;
            let horaBingo = r.hora;

            if (fechaBingo && fechaBingo.includes('/')) {
                let partes = fechaBingo.split('/');
                fechaBingo = partes[0] + ' de ' + meses[parseInt(partes[1]) - 1] + ' ' + partes[2];
            }

            if (r.usarDigitalA4) {
                trxCreadaSinEntrega = r.trx;
                if (!window.BingoDigitalA4) {
                    return await revertirSiFalla('Error: no cargó digital-a4-studio.js. Recarga la página.');
                }
                b.innerHTML = '<span class="loader border-t-white"></span> Diseñando PDF A4...';
                const pdfOut = await window.BingoDigitalA4.generarPdfDigitalA4(r.cartonesDigitalA4 || [], {
                    comprador: nomW,
                    fechaSorteo: f,
                    streamUrl: r.linkQrVideo || '',
                    fileName: `Cartones_${r.cant}_${numW}_${r.trx}.pdf`,
                    returnResult: true
                });

                if (!pdfOut || !pdfOut.ok) {
                    return await revertirSiFalla('No se encontró diseño Digital A4 guardado. Abre Admin - Digital A4 y pulsa Guardar.');
                }

                if (pdfOut.deliveryMode === 'drive_link' || pdfOut.deliveryMode === 'ambos') {
                    b.innerHTML = '<span class="loader border-t-white"></span> Subiendo PDF a Drive...';
                    const up = await call('apiSubirPdfDigitalA4', {
                        pdfBase64: pdfOut.pdfBase64,
                        nombreArchivo: pdfOut.fileName,
                        trx: r.trx
                    });
                    if (up && up.success && up.url) {
                        r.linkCarton = up.url;
                    } else {
                        return await revertirSiFalla('Error subiendo PDF A4 a Drive: ' + (up && up.message ? up.message : 'Sin respuesta del servidor'));
                    }
                }
                trxCreadaSinEntrega = null;
            }

            const detalleEntrega = r.linkCarton
                ? (": " + r.linkCarton)
                : ". Te adjunto el archivo PDF oficial aquí mismo.";
            const textoMensaje = "Hola " + nomW + ", tus cartones de bingo oficial para el " + fechaBingo + " a las " + horaBingo + detalleEntrega + "\n\n📢 ¡Únete a nuestro Canal Oficial para ver los números en vivo!: https://whatsapp.com/channel/0029VbBxZcF8PgsGSjJNtA3G";

            const waUrl = "https://wa.me/" + numW + "?text=" + encodeURIComponent(textoMensaje);
            let timeLeft = 10;
            b.disabled = false;
            b.style.background = '#16a34a';

            const updateBtn = function() {
                b.innerHTML = '<i class="fa-brands fa-whatsapp text-3xl animate-bounce"></i> Enviar Ahora (' + timeLeft + 's)';
            };
            updateBtn();

            b.onclick = function() {
                clearInterval(countdownInterval);
                let a = document.createElement('a');
                a.href = waUrl;
                a.target = '_blank';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);

                document.getElementById('s-fecha').value = '';
                document.getElementById('r-tel').value = '';
                document.getElementById('r-nom').value = '';
                document.getElementById('s-paquete').classList.add('hidden');
                document.getElementById('div-multi-pack').style.display = 'none';
                document.getElementById('s-multi').value = '1';
                if (document.getElementById('s-suerte')) document.getElementById('s-suerte').value = '';
                limpiarC();

                b.onclick = vender;
                b.innerHTML = o;
                b.style.background = '';
                setTimeout(function() { go('v-dash'); }, 1000);
            };

            countdownInterval = setInterval(async function() {
                timeLeft--;
                if (timeLeft > 0) {
                    updateBtn();
                } else {
                    clearInterval(countdownInterval);
                    b.disabled = true;
                    b.style.background = '#ef4444';
                    b.innerHTML = '<span class="loader border-t-white"></span> Anulando venta...';
                    await call('apiAnularTransaccion', r.trx);
                    showT('Venta Anulada por inactividad.', true);
                    b.onclick = vender;
                    b.innerHTML = o;
                    b.style.background = '';
                    b.disabled = false;
                }
            }, 1000);
        } else {
            showT(r ? r.message : 'Error al vender', true);
            b.innerHTML = o;
            b.disabled = false;
        }
    } catch (e) {
        await revertirSiFalla('Error al procesar la venta: ' + (e && e.message ? e.message : 'Conexión interrumpida'));
    }
}
    

        function setModoAdmin(m) { 
            App.modoAdm = m;
            sessionStorage.setItem('bingo_last_adm_tab', String(m)); 
            document.getElementById('btn-adm1').className = m==1 ? 'tab-btn tab-active text-[10px] py-2 px-1 flex-shrink-0 whitespace-nowrap' : 'tab-btn tab-inactive text-[10px] py-2 px-1 bg-transparent flex-shrink-0 whitespace-nowrap'; 
            document.getElementById('btn-adm2').className = m==2 ? 'tab-btn tab-active text-[10px] py-2 px-1 flex-shrink-0 whitespace-nowrap' : 'tab-btn tab-inactive text-[10px] py-2 px-1 bg-transparent flex-shrink-0 whitespace-nowrap'; 
            document.getElementById('btn-adm3').className = m==3 ? 'tab-btn tab-active text-[10px] py-2 px-1 flex-shrink-0 whitespace-nowrap' : 'tab-btn tab-inactive text-[10px] py-2 px-1 bg-transparent flex-shrink-0 whitespace-nowrap'; 
            document.getElementById('btn-adm4').className = m==4 ? 'tab-btn tab-active text-[10px] py-2 px-1 flex-shrink-0 whitespace-nowrap text-red-600' : 'tab-btn tab-inactive text-[10px] py-2 px-1 bg-transparent flex-shrink-0 whitespace-nowrap text-red-600'; 
            document.getElementById('btn-adm5').className = m==5 ? 'tab-btn tab-active text-[10px] py-2 px-1 flex-shrink-0 whitespace-nowrap text-purple-600' : 'tab-btn tab-inactive text-[10px] py-2 px-1 bg-transparent flex-shrink-0 whitespace-nowrap text-purple-600'; 
            document.getElementById('btn-adm6').className = m==6 ? 'tab-btn tab-active text-[10px] py-2 px-1 flex-shrink-0 whitespace-nowrap text-orange-600' : 'tab-btn tab-inactive text-[10px] py-2 px-1 bg-transparent flex-shrink-0 whitespace-nowrap text-orange-600';
            document.getElementById('btn-adm7').className = m==7 ? 'tab-btn tab-active text-[10px] py-2 px-1 flex-shrink-0 whitespace-nowrap text-green-600' : 'tab-btn tab-inactive text-[10px] py-2 px-1 bg-transparent flex-shrink-0 whitespace-nowrap text-green-600';

            document.getElementById('adm-estandar').style.display = m==1 ? 'block' : 'none'; 
            document.getElementById('adm-verificador').style.display = m==2 ? 'block' : 'none'; 
            document.getElementById('adm-reportes').style.display = m==3 ? 'block' : 'none'; 
            document.getElementById('adm-anular').style.display = m==4 ? 'block' : 'none'; 
            document.getElementById('adm-vendedores').style.display = m==5 ? 'block' : 'none'; 
            document.getElementById('adm-fisicos').style.display = m==6 ? 'block' : 'none';
            document.getElementById('adm-digital-a4').style.display = m==7 ? 'block' : 'none';
            
            if(m===1 || m===3) loadListasFechasAdmin();
            if(m===2) loadFechasVerificador(); 
            if(m===5) cargarDistribuidores();
            if(m===6) loadFechasFisicos();
            if (m === 7) {
                document.getElementById('adm-digital-a4').classList.remove('hidden');
                if (window.BingoDigitalA4) {
                    window.BingoDigitalA4.mount('adm-digital-a4');
                }
            }
        }

        async function ejecutarAnulacion() {
            let n = document.getElementById('anular-num').value;
            if(!n) return showT('Ingresa un número', true);
            const b = document.getElementById('btn-anular-master'); 
            const o = b.innerHTML; 
            b.innerHTML = '<span class="loader border-t-white"></span> Buscando...'; 
            b.disabled = true;
            try {
                const r = await call('apiAnularVenta', n);
                if(r && r.success) { 
                    showT(r.message); document.getElementById('anular-num').value = ''; 
                } else showT(r.message, true);
            } catch(e) { showT('Error de conexión', true); } finally { b.innerHTML = o; b.disabled = false; }
        }

        function setTipoGen(tipo) {
            App.tipoGen = tipo;
            document.getElementById('btn-gen1').className = tipo==='estandar' ? 'flex-1 bg-blue-600 text-white font-bold rounded shadow-sm text-xs py-2' : 'flex-1 text-blue-700 font-bold rounded text-xs py-2';
            document.getElementById('btn-gen2').className = tipo==='rangos' ? 'flex-1 bg-blue-600 text-white font-bold rounded shadow-sm text-xs py-2' : 'flex-1 text-blue-700 font-bold rounded text-xs py-2';
            document.getElementById('gen-estandar').style.display = tipo==='estandar' ? 'grid' : 'none';
            document.getElementById('gen-rangos').style.display = tipo==='rangos' ? 'block' : 'none';
        }

        function cambiarModalidadUI() {
            const mod = document.getElementById('ai-modalidad').value;
            const selectCant = document.getElementById('ai-cant');
            const btnJson = document.getElementById('btn-gen-json');
            const lblTitulo = document.getElementById('lbl-titulo-json');
            const selectMotor = document.getElementById('ai-motor-pdf');

            if (mod === '90') {
                selectCant.value = '6';
                btnJson.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> Crear JSON 90';
                lblTitulo.innerHTML = '<i class="fa-solid fa-file-code"></i> Base de Cartones 90 Bolas (JSON)';
                selectMotor.value = 'dinamico';
            } else {
                selectCant.value = '4';
                btnJson.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> Crear JSON 75';
                lblTitulo.innerHTML = '<i class="fa-solid fa-file-code"></i> Base de Cartones 75 Bolas (JSON)';
            }
        }

        async function generarJsonDesdeApp() {
            const mod = document.getElementById('ai-modalidad').value;
            let total = parseInt(document.getElementById('ai-tot').value) || (mod === '90' ? 600 : 1000);
            let sorteo = document.getElementById('ai-sorteo').value || '1';

            if (mod === '90' && total % 6 !== 0) {
                total = Math.ceil(total / 6) * 6;
            }
            document.getElementById('ai-tot').value = total;

            const btn = document.getElementById('btn-gen-json');
            const orig = btn.innerHTML;
            btn.innerHTML = '<span class="loader border-t-white !w-4 !h-4"></span> Creando...';
            btn.disabled = true;

            try {
                const funcionBackend = (mod === '90') ? 'apiGenerarJson90AppNexo' : 'apiGenerarJson75AppNexo';
                const r = await call(funcionBackend, total, 'Sorteo_' + sorteo);
                if (r && r.success) {
                    document.getElementById('ai-json-id').value = r.fileId;
                    showT('¡JSON de ' + r.total + ' cartones (' + mod + ' bolas) creado en Drive!');
                } else {
                    showT(r.message || 'Error al generar JSON', true);
                }
            } catch (e) {
                showT('Error al crear el JSON en Drive', true);
            } finally {
                btn.innerHTML = orig;
                btn.disabled = false;
            }
        }

        async function ejecutarCreacionSorteo() {
            const modalidad = document.getElementById('ai-modalidad').value;
            let data = { 
                fondoPlantillaId: document.getElementById('ai-fondo-id') ? document.getElementById('ai-fondo-id').value.trim() : '',
                sorteo: document.getElementById('ai-sorteo').value, 
                fecha: document.getElementById('ai-fecha').value, 
                hora: document.getElementById('ai-hora').value, 
                precio: document.getElementById('ai-precio').value, 
                link: document.getElementById('ai-link').value, 
                tipo: App.tipoGen, 
                total: document.getElementById('ai-tot').value, 
                porPaquete: document.getElementById('ai-cant').value, 
                rangos: document.getElementById('ai-rangos').value,
                modalidad: modalidad,
                jsonFileId: document.getElementById('ai-json-id') ? document.getElementById('ai-json-id').value.trim() : '',
                colorPdf: document.getElementById('ai-color-pdf') ? document.getElementById('ai-color-pdf').value : '#c8e6ff',
                motorPdf: document.getElementById('ai-motor-pdf') ? document.getElementById('ai-motor-pdf').value : 'dinamico',
                fontFileId: document.getElementById('ai-font-pdf') ? document.getElementById('ai-font-pdf').value : '',
                logoFreeId: document.getElementById('ai-logo-free') ? document.getElementById('ai-logo-free').value.trim() : '',
                avisoBingo: document.getElementById('ai-aviso') ? document.getElementById('ai-aviso').value.trim() : ''
            };

            if(!data.sorteo || !data.fecha || !data.precio) return showT('Faltan Sorteo, Fecha o Precio', true);
            if(App.tipoGen === 'estandar' && (!data.total || !data.porPaquete)) return showT('Falta Total/Cant', true);
            if(App.tipoGen === 'rangos' && !data.rangos) return showT('Faltan los rangos', true);
            
            if(data.fecha.includes('-')) { 
                let p = data.fecha.split('-'); 
                data.fecha = p[2] + '/' + p[1] + '/' + p[0]; 
            }
            
            const b = document.getElementById('btn-gen-master'); 
            const o = b.innerHTML; 
            b.innerHTML = '<span class="loader border-t-white"></span> Generando...'; 
            b.disabled = true;

            try {
                if (data.modalidad === '90' && !data.jsonFileId) {
                    b.innerHTML = '<span class="loader border-t-white"></span> Creando JSON 90 Bolas...';
                    let totCartones = parseInt(data.total) || 600;
                    const resJson = await call('apiGenerarJson90AppNexo', totCartones, 'Sorteo_' + data.sorteo);
                    if (resJson && resJson.success) {
                        data.jsonFileId = resJson.fileId;
                        document.getElementById('ai-json-id').value = resJson.fileId;
                    }
                }

                b.innerHTML = '<span class="loader border-t-white"></span> Guardando en Sheets...';
                const r = await call('apiCrearSorteo', data);
                if(r && r.success) { 
                    showT("¡Éxito! " + r.paquetes + " paquetes (" + data.modalidad + " bolas) creados."); 
                    let inputs = ['ai-sorteo','ai-fecha','ai-hora','ai-precio','ai-link','ai-aviso','ai-tot','ai-rangos'];
                    for(let i=0; i<inputs.length; i++) {
                        if(document.getElementById(inputs[i])) document.getElementById(inputs[i]).value = '';
                    }
                    loadListasFechasAdmin(); 
                } else {
                    showT(r.message, true);
                }
            } catch(e) { 
                showT('Error de conexión', true); 
            } finally { 
                b.innerHTML = o; 
                b.disabled = false; 
            }
        }

        async function loadListasFechasAdmin() {
            const r = await call('apiListarFechasAdmin');
            const sB = document.getElementById('ae-fecha-bloqueo'); 
            sB.innerHTML = '<option value="">-- Seleccionar --</option>'; 
            for(let i=0; i<r.length; i++) sB.innerHTML += '<option value="' + r[i] + '">' + r[i] + '</option>';
            
            const sAv = document.getElementById('ae-fecha-aviso');
            if (sAv) {
                sAv.innerHTML = '<option value="">-- Seleccionar Fecha --</option>';
                for(let i=0; i<r.length; i++) sAv.innerHTML += '<option value="' + r[i] + '">' + r[i] + '</option>';
            }

            const sR = document.getElementById('ar-fecha-filtro'); 
            sR.innerHTML = '<option value="TODAS">Todas las fechas históricas</option>'; 
            for(let i=0; i<r.length; i++) sR.innerHTML += '<option value="' + r[i] + '">' + r[i] + '</option>';
            if (App.modoAdm === 3) cargarReportes(); 
        }

        function cerrarModalFreeze() { 
            document.getElementById('modal-confirm-freeze').classList.add('hidden');
            document.getElementById('modal-confirm-freeze').style.display = 'none';
        }

        function intentarBloquearVentas() {
            const f = document.getElementById('ae-fecha-bloqueo').value; 
            if(!f) return showT('Selecciona una fecha', true);
            
            document.getElementById('freeze-fecha-text').textContent = f; 
            const m = document.getElementById('modal-confirm-freeze');
            m.classList.remove('hidden');
            m.style.display = 'flex';
            
            document.getElementById('btn-confirm-freeze').onclick = async function() {
                cerrarModalFreeze();
                const b = document.getElementById('btn-bloquear'); 
                const o = b.innerHTML; b.innerHTML = 'Bloqueando...'; b.disabled = true;
                const r = await call('apiCerrarVentas', f); 
                b.innerHTML = o; b.disabled = false;
                if(r && r.success) { showT(r.message); document.getElementById('ae-fecha-bloqueo').value = ''; } 
                else showT(r.message, true);
            };
        }

        let ReporteActualCache = null;

        async function cargarReportes() {
            const f = document.getElementById('ar-fecha-filtro').value;
            document.getElementById('rep-lista').innerHTML = '<div class="p-6 text-center text-xs text-gray-500"><span class="loader border-t-blue-600 mr-2"></span>Calculando cierre de caja...</div>';
            
            const savedPct = localStorage.getItem('bingoComisionDefaultPct');
            const inpDef = document.getElementById('ar-comision-default');
            if (savedPct !== null && inpDef && !inpDef.dataset.init) {
                inpDef.value = savedPct;
                inpDef.dataset.init = '1';
            }

            const r = await call('apiObtenerReportes', f);
            if (r && r.success) {
                ReporteActualCache = r;
                renderTablaReportes();
            } else {
                document.getElementById('rep-lista').innerHTML = '<div class="p-4 text-center text-xs text-red-500">Error al cargar reportes.</div>';
            }
        }

        function renderTablaReportes() {
            if (!ReporteActualCache) return;
            const mon = getMonedaActiva();
            const pctDefault = Math.min(100, Math.max(0, parseFloat(document.getElementById('ar-comision-default').value) || 0));
            localStorage.setItem('bingoComisionDefaultPct', pctDefault);

            let sumComisiones = 0;
            let sumNeto = 0;
            let html = '';

            ReporteActualCache.reportes.forEach((v, idx) => {
                const pctAplicar = (v.comisionPct !== null && v.comisionPct !== undefined && v.comisionPct !== '')
                    ? parseFloat(v.comisionPct)
                    : pctDefault;
                const comisionDinero = v.dinero * (pctAplicar / 100);
                const netoOrg = v.dinero - comisionDinero;

                sumComisiones += comisionDinero;
                sumNeto += netoOrg;

                html += `
                    <div class="p-3 grid grid-cols-12 text-xs sm:text-sm items-center hover:bg-gray-50 transition">
                        <div class="col-span-3 pr-2">
                            <div class="font-bold text-gray-800 truncate">${v.nombre}</div>
                            <div class="text-[10px] text-gray-400">${v.id || 'Sin ID'} • ${v.transacciones} vta(s)</div>
                        </div>
                        <div class="col-span-2 text-center text-gray-600 font-bold">${v.cartones}</div>
                        <div class="col-span-2 text-right text-green-700 font-black">${mon}${v.dinero.toFixed(2)}</div>
                        <div class="col-span-1 px-1">
                            <input type="number" min="0" max="100" step="1" value="${pctAplicar}"
                                   onchange="actualizarComisionIndividual(${idx}, '${v.id || ''}', this.value)"
                                   class="!h-8 !mb-0 !px-1 text-center text-xs font-black bg-indigo-50/60 border-indigo-200 rounded-lg">
                        </div>
                        <div class="col-span-2 text-right text-amber-700 font-bold">${mon}${comisionDinero.toFixed(2)}</div>
                        <div class="col-span-2 text-right text-indigo-800 font-black">${mon}${netoOrg.toFixed(2)}</div>
                    </div>`;
            });

            if (ReporteActualCache.reportes.length === 0) {
                html = '<div class="p-6 text-center text-xs text-gray-500">No hay ventas registradas para este filtro.</div>';
            }

            document.getElementById('rep-tot-cartones').textContent = ReporteActualCache.totalCartones;
            document.getElementById('rep-tot-dinero').textContent = mon + ReporteActualCache.totalDinero.toFixed(2);
            document.getElementById('rep-tot-comisiones').textContent = mon + sumComisiones.toFixed(2);
            document.getElementById('rep-tot-neto').textContent = mon + sumNeto.toFixed(2);
            document.getElementById('rep-lista').innerHTML = html;
        }

        async function actualizarComisionIndividual(idx, vendId, nuevoVal) {
            if (!ReporteActualCache || !ReporteActualCache.reportes[idx]) return;
            const num = parseFloat(nuevoVal);
            ReporteActualCache.reportes[idx].comisionPct = isNaN(num) ? null : Math.min(100, Math.max(0, num));
            renderTablaReportes();

            if (vendId) {
                try {
                    const r = await call('apiGuardarComisionVendedor', vendId, isNaN(num) ? '' : num);
                    if (r && r.success) showT(`✅ Comisión de ${vendId} guardada (${num}%)`);
                } catch (e) {}
            }
        }

        function exportarCierreCajaCsv() {
            if (!ReporteActualCache || ReporteActualCache.reportes.length === 0) {
                return showT('No hay datos de ventas para exportar', true);
            }

            const mon = getMonedaActiva();
            const filtro = document.getElementById('ar-fecha-filtro').value;
            const orgNom = App.org ? App.org.nombre : 'Organizacion';
            const pctDefault = parseFloat(document.getElementById('ar-comision-default').value) || 0;
            const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

            let filas = [];
            filas.push([esc('REPORTE DE CIERRE DE CAJA Y COMISIONES')]);
            filas.push([esc('Organización'), esc(orgNom), esc('Sorteo'), esc(filtro), esc('Fecha Exportación'), esc(new Date().toLocaleString())]);
            filas.push([]);
            filas.push([esc('RESUMEN POR VENDEDOR')]);
            filas.push(['ID Vendedor', 'Nombre Vendedor', 'Transacciones', 'Cartones Vendidos', `Recaudado (${mon})`, '% Comision', `Comision Vendedor (${mon})`, `Neto Organizacion (${mon})`].map(esc));

            let totCart = 0, totDin = 0, totCom = 0, totNeto = 0;
            ReporteActualCache.reportes.forEach(v => {
                const pct = (v.comisionPct !== null && v.comisionPct !== undefined && v.comisionPct !== '') ? parseFloat(v.comisionPct) : pctDefault;
                const com = v.dinero * (pct / 100);
                const neto = v.dinero - com;
                totCart += v.cartones; totDin += v.dinero; totCom += com; totNeto += neto;
                filas.push([v.id || '-', v.nombre, v.transacciones, v.cartones, v.dinero.toFixed(2), pct + '%', com.toFixed(2), neto.toFixed(2)].map(esc));
            });

            filas.push(['TOTALES', '', '', totCart, totDin.toFixed(2), '', totCom.toFixed(2), totNeto.toFixed(2)].map(esc));
            filas.push([]);
            filas.push([esc('DETALLE DE TRANSACCIONES')]);
            filas.push(['ID Transaccion', 'Fecha Venta', 'Sorteo', 'Fecha Evento', 'ID Vendedor', 'Vendedor', 'Cliente', 'Cartones', 'Cantidad', `Valor (${mon})`].map(esc));

            (ReporteActualCache.detalle || []).forEach(d => {
                filas.push([d.trx, d.fechaVenta, d.sorteo, d.fechaBingo, d.vendedorId, d.vendedor, d.cliente, d.cartonesIds, d.cantidad, Number(d.valor).toFixed(2)].map(esc));
            });

            // UTF-8 con BOM (\uFEFF) para que Excel abra acentos y columnas sin caracteres raros
            const csvContenido = '\uFEFF' + filas.map(f => f.join(',')).join('\r\n');
            const blob = new Blob([csvContenido], { type: 'text/csv;charset=utf-8;' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `Cierre_Caja_${orgNom.replace(/\s+/g, '_')}_${filtro.replace(/[\/\s:]/g, '_')}.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            showT('📥 Cierre de caja descargado (Compatible con Excel)');
        }

// ==========================================
        // GESTIÓN DE DISTRIBUIDORES / SALDO
        // ==========================================
        async function cargarDistribuidores() {
            const div = document.getElementById('lista-vendedores');
            div.innerHTML = '<div class="p-4 text-center"><span class="loader border-t-blue-600"></span></div>';
            
            const r = await call('apiObtenerVendedores');
            if(r && r.success) {
                let html = '';
                for(let i=0; i<r.data.length; i++) {
                    let v = r.data[i];
                    let isHab = v.estado === 'Habilitado';
                    let toggleBg = isHab ? 'bg-green-500' : 'bg-gray-300';
                    let toggleCircle = isHab ? 'translate-x-5' : 'translate-x-0';
                    let saldo = parseFloat(v.saldo) || 0;
                    
                    html += `<div class="py-4 border-b border-gray-100 last:border-0">
                        <div class="flex justify-between items-start mb-3">
                            <div>
                                <h4 class="font-bold text-gray-800 text-sm">${v.nombre} <span class="text-[10px] text-gray-400 font-normal">(${v.id})</span></h4>
                                <p class="text-[10px] font-bold ${isHab ? 'text-green-600' : 'text-gray-400'} uppercase">${v.estado}</p>
                            </div>
                            <div class="flex items-center gap-2">
                                <span class="text-[10px] text-gray-500">Acceso:</span>
                                <div onclick="toggleEstado('${v.id}', '${v.estado}')" class="w-10 h-5 ${toggleBg} rounded-full relative cursor-pointer transition-colors duration-300">
                                    <div class="w-4 h-4 bg-white rounded-full absolute top-0.5 left-0.5 transform ${toggleCircle} transition-transform duration-300 shadow"></div>
                                </div>
                            </div>
                        </div>
                        <div class="flex justify-between items-center bg-gray-50 border border-gray-100 p-2 rounded-xl">
                            <div>
                                <span class="block text-[9px] text-gray-500 uppercase tracking-wider font-bold">Saldo Disponible</span>
                                <span class="font-black text-xl ${saldo > 0 ? 'text-blue-600' : 'text-red-500'}">$${saldo.toFixed(2)}</span>
                            </div>
                            <button onclick="abrirModalRecarga('${v.id}', '${v.nombre}')" class="bg-blue-100 text-blue-700 font-black px-4 py-2 rounded-lg text-xs hover:bg-blue-200 transition shadow-sm border border-blue-200">
                                <i class="fa-solid fa-plus mr-1"></i> Abonar
                            </button>
                        </div>
                    </div>`;
                }
                div.innerHTML = html || '<div class="p-4 text-center text-xs text-gray-500">No hay vendedores registrados.</div>';
            } else {
                div.innerHTML = '<div class="p-4 text-center text-xs text-red-400">Error al cargar datos.</div>';
            }
        }

        async function toggleEstado(id, estadoActual) {
            let nuevoEstado = estadoActual === 'Habilitado' ? 'No Habilitado' : 'Habilitado';
            if(confirm(`¿Cambiar estado de ${id} a ${nuevoEstado}?`)) {
                showT('Actualizando...');
                const r = await call('apiCambiarEstadoVendedor', id, nuevoEstado);
                if(r && r.success) {
                    showT('Estado actualizado');
                    cargarDistribuidores();
                } else showT('Error al actualizar', true);
            }
        }

        function abrirModalRecarga(id, nombre) {
            document.getElementById('rec-id').value = id;
            document.getElementById('rec-nombre').textContent = nombre;
            document.getElementById('rec-monto').value = '';
            document.getElementById('modal-recarga').style.display = 'flex';
        }

        function cerrarModalRecarga() {
            document.getElementById('modal-recarga').style.display = 'none';
        }

        async function ejecutarRecarga() {
            let id = document.getElementById('rec-id').value;
            let monto = parseFloat(document.getElementById('rec-monto').value);
            if(isNaN(monto) || monto <= 0) return showT('Ingresa un monto válido mayor a 0', true);
            
            const b = document.getElementById('btn-ejecutar-recarga');
            const o = b.innerHTML; b.innerHTML = '<span class="loader border-t-white"></span>...'; b.disabled = true;
            
            const r = await call('apiRecargarSaldo', id, monto);
            b.innerHTML = o; b.disabled = false;
            
            if(r && r.success) {
                showT(`Se sumaron $${monto.toFixed(2)} exitosamente.`);
                cerrarModalRecarga();
                cargarDistribuidores();
            } else showT(r.message || 'Error al recargar', true);
        }

        function abrirModalNuevoVendedor() {
            document.getElementById('nv-id').value = ''; document.getElementById('nv-nombre').value = ''; document.getElementById('nv-pass').value = '';
            document.getElementById('modal-nuevo-vendedor').style.display = 'flex';
        }

        function cerrarModalNuevoVendedor() { document.getElementById('modal-nuevo-vendedor').style.display = 'none'; }

        async function ejecutarCrearVendedor() {
            let data = {
                id: document.getElementById('nv-id').value.trim().toUpperCase(),
                nombre: document.getElementById('nv-nombre').value.trim(),
                pass: document.getElementById('nv-pass').value.trim(),
                rol: document.getElementById('nv-rol').value
            };
            if(!data.id || !data.nombre || !data.pass) return showT('Llena ID, Nombre y Contraseña', true);
            
            const b = document.getElementById('btn-crear-v');
            const o = b.innerHTML; b.innerHTML = 'Creando...'; b.disabled = true;
            
            const r = await call('apiCrearVendedor', data);
            b.innerHTML = o; b.disabled = false;
            
            if(r && r.success) {
                showT('¡Vendedor creado con éxito!');
                cerrarModalNuevoVendedor();
                cargarDistribuidores(); 
            } else showT(r.message, true);
        }

        // ==========================================
        // CERRAR SESIÓN
        // ==========================================
        function cerrarSesion() {
            document.getElementById('modal-logout').style.display = 'flex';
        }

        function cerrarModalLogout() {
            document.getElementById('modal-logout').style.display = 'none';
        }

        function ejecutarCerrarSesion(silencioso = false) {
            if (!silencioso && window.BingoApi && window.BingoApi.getToken()) {
                window.BingoApi.call('authLogout').catch(() => {});
            }
            if (window.BingoApi) {
                window.BingoApi.clearSession();
            }
            sessionStorage.removeItem('bingo_last_view');
            sessionStorage.removeItem('bingo_last_adm_tab');
            if (window.BingoDigitalA4 && window.BingoDigitalA4.clearCache) window.BingoDigitalA4.clearCache();
            if (window.BingoApi && window.BingoApi.setToken) window.BingoApi.setToken('');

            pausarAutoCaller();
            App.user = null;
            App.org = null;
            App.esSuperAdmin = false;
            document.getElementById('login-user').value = '';
            document.getElementById('login-pass').value = '';
            const btnLogin = document.getElementById('btn-login');
            btnLogin.innerHTML = 'Ingresar';
            btnLogin.disabled = false;

            document.getElementById('v-desktop-sala').classList.add('hidden');
            let views = document.querySelectorAll('.view');
            for (let i = 0; i < views.length; i++) views[i].classList.remove('active');

            document.getElementById('v-landing')?.classList.add('hidden');
            document.getElementById('main-mobile-container')?.classList.remove('hidden');
            document.getElementById('v-login').style.display = 'flex';
            document.getElementById('v-login').classList.add('active');
            document.getElementById('n-admin').classList.add('hidden');

            document.body.classList.remove('desktop-sidebar-on');
            document.getElementById('nav').style.display = 'none';

            cerrarModalLogout();
            if (!silencioso) {
                showT('Sesión cerrada correctamente');
            }
        }
        
        // ==========================================
        // DESCARGAR RESPALDO DEL SORTEO (TXT AUDITORÍA CON CARTONES VENDIDOS)
        // ==========================================
        function descargarRespaldoSorteo() {
            const fecha = document.getElementById('v-fecha').value || "Sorteo";
            if (vOrden.length === 0) return showT("No hay bolas cantadas", true);

            let txt = `==================================================\n`;
            txt += `   REPORTE DE AUDITORÍA - BINGO EN VIVO\n`;
            txt += `==================================================\n`;
            txt += `SORTEO: ${fecha}\n`;
            txt += `MODALIDAD: Bingo ${vModalidad} Bolas\n`;
            txt += `CARTONES VENDIDOS EN JUEGO: ${vMem.length}\n`;
            txt += `FECHA REPORTE: ${new Date().toLocaleString()}\n\n`;
            txt += `BOLAS CANTADAS EN ORDEN (${vOrden.length}):\n${vOrden.join(" - ")}\n\n`;
            txt += `HISTORIAL DE PREMIOS (DEL PRIMERO AL ÚLTIMO):\n`;
            txt += `--------------------------------------------------\n`;
            
            if (globalWinnersLog.length === 0) {
                txt += "No se registraron ganadores en esta sesión.\n";
            } else {
                [...globalWinnersLog].reverse().forEach((w, i) => {
                    txt += `${i + 1}. CARTÓN #${String(w.id).padStart(4, '0')}\n`;
                    txt += `   PREMIO: ${w.pat} | BOLA GANADORA: ${w.bola}\n`;
                    txt += `   COMPRADOR: ${w.comprador || 'Anónimo'}\n`;
                    txt += `   VENDEDOR: ${w.vendedor || 'Anónimo'}\n`;
                    txt += `--------------------------------------------------\n`;
                });
            }

            txt += `\nFin del reporte.\n==================================================`;

            const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `Auditoria_Bingo_${fecha.replace(/[\/\s:]/g, '_')}.txt`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            showT("Auditoría descargada con éxito");
        }

        function refreshDashboard(btnElement) {
            const icono = btnElement.querySelector('i');
            icono.classList.add('fa-spin'); 
            loadD().then(() => {
                setTimeout(() => icono.classList.remove('fa-spin'), 500);
            });
            showT('Actualizando historial...');
        }
async function restaurarSesionAlCargar() {
  const tok = window.BingoApi && window.BingoApi.getToken ? window.BingoApi.getToken() : '';
  if (!tok) return; // Sin sesión previa: muestra landing normal

  const lp = document.getElementById('v-landing');
  const appShell = document.getElementById('main-mobile-container');
  if (lp) lp.classList.add('hidden');
  if (appShell) appShell.classList.remove('hidden');

  const btnLogin = document.getElementById('btn-login');
  if (btnLogin) {
    btnLogin.disabled = true;
    btnLogin.innerHTML = '<span class="loader border-t-white"></span> Restaurando sesión...';
  }

  try {
    const res = await window.BingoApi.call('authMe');
    if (res && res.success) {
      App.esSuperAdmin = Boolean(res.esSuperAdmin);
      App.user = res.vendedor;
      App.org = res.org || null;
      const ultimaVista = sessionStorage.getItem('bingo_last_view') || 'v-dash';
      iniciarApp(ultimaVista);
    } else if (res && res.code === 'UNAUTHORIZED') {
      window.BingoApi.setToken('');
      if (btnLogin) { btnLogin.disabled = false; btnLogin.textContent = 'Ingresar'; }
    } else {
      if (btnLogin) { btnLogin.disabled = false; btnLogin.textContent = 'Ingresar'; }
    }
  } catch (e) {
    if (btnLogin) { btnLogin.disabled = false; btnLogin.textContent = 'Ingresar'; }
    if (typeof showT === 'function') {
      showT('Conexión inestable al restaurar sesión. Recarga en unos segundos.', true);
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  restaurarSesionAlCargar();
});