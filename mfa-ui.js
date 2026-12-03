(function () {
  let modalEl = null;

  function ensureModal() {
    if (modalEl) return modalEl;
    modalEl = document.createElement('div');
    modalEl.id = 'bingo-mfa-modal';
    modalEl.className = 'fixed inset-0 z-[1085] hidden bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4';
    modalEl.innerHTML = '<div id="bingo-mfa-card" class="bg-white text-slate-900 w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-4"></div>';
    document.body.appendChild(modalEl);
    return modalEl;
  }

  function closeModal() {
    if (modalEl) modalEl.classList.add('hidden');
  }

  function renderLocalQr(canvasId, text) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof qrcode !== 'function') return;
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    const size = 200;
    const cell = size / count;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#0f172a';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect(c * cell, r * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
  }

  function showRecoveryCodesModal(codes, onContinue) {
    const m = ensureModal();
    const card = document.getElementById('bingo-mfa-card');
    card.innerHTML = `
      <div class="text-center space-y-1">
        <div class="w-12 h-12 mx-auto rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center text-xl">
          <i class="fa-solid fa-shield-check"></i>
        </div>
        <h3 class="text-lg font-black">Guarda tus 10 códigos de recuperación</h3>
        <p class="text-xs text-slate-500">Cada código funciona una sola vez si pierdes tu celular. No volverán a mostrarse.</p>
      </div>
      <div class="grid grid-cols-2 gap-2 bg-slate-100 p-3 rounded-2xl font-mono text-xs font-bold text-center">
        ${codes.map(c => `<div class="bg-white py-1.5 rounded-lg border">${c}</div>`).join('')}
      </div>
      <div class="flex gap-2">
        <button type="button" id="mfa-copy-codes" class="flex-1 h-11 rounded-xl border border-slate-300 font-bold text-xs hover:bg-slate-50">
          Copiar códigos
        </button>
        <button type="button" id="mfa-done-codes" class="flex-1 h-11 rounded-xl bg-emerald-600 text-white font-black text-xs hover:bg-emerald-700">
          Ya los guardé, entrar
        </button>
      </div>
    `;
    m.classList.remove('hidden');

    document.getElementById('mfa-copy-codes').onclick = () => {
      navigator.clipboard?.writeText(codes.join('\n'));
      if (typeof window.showT === 'function') window.showT('Códigos copiados al portapapeles');
    };
    document.getElementById('mfa-done-codes').onclick = () => {
      closeModal();
      if (typeof onContinue === 'function') onContinue();
    };
  }

  async function startLoginFlow(loginRes) {
    const m = ensureModal();
    const card = document.getElementById('bingo-mfa-card');

    if (loginRes.mfaSetupRequired) {
      card.innerHTML = '<div class="py-10 text-center text-sm font-bold text-slate-500">Generando llave de seguridad TOTP...</div>';
      m.classList.remove('hidden');

      const init = await window.BingoApi.call('mfaSetupInit', loginRes.pendingToken);
      if (!init || !init.success) {
        closeModal();
        throw new Error(init ? init.message : 'No se pudo iniciar configuración MFA.');
      }

      return new Promise((resolve) => {
        card.innerHTML = `
          <div class="text-center space-y-1">
            <h3 class="text-lg font-black">Configurar Autenticación 2FA</h3>
            <p class="text-xs text-slate-500">Escanea este QR con Google Authenticator, Authy o Microsoft Authenticator.</p>
          </div>
          <div class="flex justify-center py-1">
            <canvas id="mfa-qr-canvas" class="border-4 border-slate-100 rounded-2xl shadow-sm"></canvas>
          </div>
          <div class="bg-slate-50 border rounded-xl p-2.5 text-center">
            <span class="block text-[10px] font-bold uppercase text-slate-400">Clave manual</span>
            <code class="text-xs font-black tracking-wider break-all select-all">${init.secret}</code>
          </div>
          <div class="space-y-2">
            <input type="text" id="mfa-setup-code" maxlength="6" inputmode="numeric" placeholder="Código de 6 dígitos" class="w-full h-12 px-4 text-center text-lg font-black tracking-[0.35em] border-2 border-slate-200 rounded-xl !mb-0">
            <p id="mfa-err" class="hidden text-xs font-bold text-red-600 text-center"></p>
            <div class="flex gap-2">
              <button type="button" id="mfa-cancel" class="w-1/3 h-11 rounded-xl border border-slate-300 text-xs font-bold">Cancelar</button>
              <button type="button" id="mfa-confirm" class="flex-1 h-11 rounded-xl bg-emerald-600 text-white text-xs font-black">Activar y entrar</button>
            </div>
          </div>
        `;
        renderLocalQr('mfa-qr-canvas', init.otpauthUrl);
        document.getElementById('mfa-setup-code').focus();

        document.getElementById('mfa-cancel').onclick = () => { closeModal(); resolve({ success: false, cancelled: true }); };
        document.getElementById('mfa-confirm').onclick = async () => {
          const btn = document.getElementById('mfa-confirm');
          const err = document.getElementById('mfa-err');
          const code = document.getElementById('mfa-setup-code').value.trim();
          err.classList.add('hidden');
          btn.disabled = true;
          btn.textContent = 'Verificando...';

          try {
            const conf = await window.BingoApi.call('mfaSetupConfirm', loginRes.pendingToken, code);
            if (conf && conf.success) {
              showRecoveryCodesModal(conf.recoveryCodes || [], () => resolve(conf));
            } else {
              err.textContent = conf ? conf.message : 'Código inválido.';
              err.classList.remove('hidden');
              btn.disabled = false;
              btn.textContent = 'Activar y entrar';
            }
          } catch (e) {
            err.textContent = 'Error temporal de conexión con el servidor. Intenta de nuevo.';
            err.classList.remove('hidden');
            btn.disabled = false;
            btn.textContent = 'Activar y entrar';
          }
        };
      });
    }

    // Verificación normal para usuarios que ya tienen MFA activo
    return new Promise((resolve) => {
      card.innerHTML = `
        <div class="text-center space-y-1">
          <div class="w-12 h-12 mx-auto rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center text-xl">
            <i class="fa-solid fa-lock"></i>
          </div>
          <h3 class="text-lg font-black">Verificación en 2 pasos</h3>
          <p class="text-xs text-slate-500">Ingresa el código de 6 dígitos de tu app autenticadora (o un código de recuperación).</p>
        </div>
        <div class="space-y-2">
          <input type="text" id="mfa-login-code" maxlength="9" placeholder="000000" class="w-full h-12 px-4 text-center text-lg font-black tracking-[0.25em] border-2 border-slate-200 rounded-xl !mb-0 uppercase">
          <p id="mfa-err" class="hidden text-xs font-bold text-red-600 text-center"></p>
          <div class="flex gap-2">
            <button type="button" id="mfa-cancel" class="w-1/3 h-11 rounded-xl border border-slate-300 text-xs font-bold">Cancelar</button>
            <button type="button" id="mfa-verify" class="flex-1 h-11 rounded-xl bg-blue-600 text-white text-xs font-black">Verificar</button>
          </div>
        </div>
      `;
      m.classList.remove('hidden');
      const inp = document.getElementById('mfa-login-code');
      inp.focus();

      const submit = async () => {
        const btn = document.getElementById('mfa-verify');
        const err = document.getElementById('mfa-err');
        err.classList.add('hidden');
        btn.disabled = true;
        btn.textContent = 'Validando...';

        try {
          const r = await window.BingoApi.call('mfaVerifyLogin', loginRes.pendingToken, inp.value.trim());
          if (r && r.success) {
            closeModal();
            if (r.recoveryWarning && typeof window.showT === 'function') window.showT(r.recoveryWarning);
            resolve(r);
          } else {
            err.textContent = r ? r.message : 'Código inválido.';
            err.classList.remove('hidden');
            btn.disabled = false;
            btn.textContent = 'Verificar';
          }
        } catch (e) {
          err.textContent = 'Error temporal de conexión con el servidor. Intenta pulsar Verificar de nuevo.';
          err.classList.remove('hidden');
          btn.disabled = false;
          btn.textContent = 'Verificar';
        }
      };

      inp.onkeydown = (e) => { if (e.key === 'Enter') submit(); };
      document.getElementById('mfa-verify').onclick = submit;
      document.getElementById('mfa-cancel').onclick = () => { closeModal(); resolve({ success: false, cancelled: true }); };
    });
  }

  function promptStepUp(reasonMsg) {
    const m = ensureModal();
    const card = document.getElementById('bingo-mfa-card');

    return new Promise((resolve) => {
      card.innerHTML = `
        <div class="text-center space-y-1">
          <div class="w-12 h-12 mx-auto rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center text-xl">
            <i class="fa-solid fa-shield-halved"></i>
          </div>
          <h3 class="text-lg font-black">Confirmación de seguridad</h3>
          <p class="text-xs text-slate-500">${reasonMsg || 'Confirma tu código MFA para autorizar esta operación (válido 10 min).'}</p>
        </div>
        <div class="space-y-2">
          <input type="text" id="mfa-step-code" maxlength="9" placeholder="Código 6 dígitos" class="w-full h-12 px-4 text-center text-lg font-black tracking-[0.25em] border-2 border-slate-200 rounded-xl !mb-0 uppercase">
          <p id="mfa-err" class="hidden text-xs font-bold text-red-600 text-center"></p>
          <div class="flex gap-2">
            <button type="button" id="mfa-cancel" class="w-1/3 h-11 rounded-xl border border-slate-300 text-xs font-bold">Cancelar</button>
            <button type="button" id="mfa-confirm" class="flex-1 h-11 rounded-xl bg-amber-500 text-white text-xs font-black">Autorizar</button>
          </div>
        </div>
      `;
      m.classList.remove('hidden');
      const inp = document.getElementById('mfa-step-code');
      inp.focus();

      const submit = async () => {
        const btn = document.getElementById('mfa-confirm');
        const err = document.getElementById('mfa-err');
        err.classList.add('hidden');
        btn.disabled = true;
        btn.textContent = 'Confirmando...';

        try {
          const r = await window.BingoApi.call('mfaVerifyStepUp', inp.value.trim());
          if (r && r.success) {
            closeModal();
            resolve(true);
          } else {
            err.textContent = r ? r.message : 'Código incorrecto.';
            err.classList.remove('hidden');
            btn.disabled = false;
            btn.textContent = 'Autorizar';
          }
        } catch (e) {
          err.textContent = 'Error temporal de conexión con el servidor. Intenta pulsar Autorizar de nuevo.';
          err.classList.remove('hidden');
          btn.disabled = false;
          btn.textContent = 'Autorizar';
        }
      };

      inp.onkeydown = (e) => { if (e.key === 'Enter') submit(); };
      document.getElementById('mfa-confirm').onclick = submit;
      document.getElementById('mfa-cancel').onclick = () => { closeModal(); resolve(false); };
    });
  }

  window.BingoMfa = {
    startLoginFlow: startLoginFlow,
    promptStepUp: promptStepUp
  };
})();