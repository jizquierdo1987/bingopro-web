(function () {
  const TOKEN_KEY = "bingopro_session_token";
  let idleTimer = null;

  const RETRYABLE_ACTIONS = new Set([
    "health", "authMe", "verificarCredencialesSaaS", "mfaSetupInit", "mfaVerifyLogin",
    "obtenerDatosDashboard", "apiObtenerProgresoGlobal", "obtenerDatosInventario",
    "apiListarFechasAdmin", "apiObtenerVendedores", "apiListarSorteosVendidos",
    "apiCargarConfigDigitalA4", "apiGuardarConfigDigitalA4", "apiCargarCalibracionImprenta",
    "apiListarDisenosVisuales", "apiCargarDisenoVisual", "apiListarOrganizacionesSaaS",
    "apiListarSolicitudesComercialesSaaS", "apiListarFuentesDrive", "apiObtenerFuenteBase64Drive",
    "apiObtenerReportes", "apiCargarCartonesParaVerificar", "buscarCliente",
    "apiObtenerCatalogoTiendaPublica", "apiConsultarEstadoPedidoPublico",
    "apiCargarConfigTiendaOnline", "apiListarPedidosOnline", "apiObtenerComprobanteBase64"
  ]);

  const SLOW_ACTIONS = new Set([
    "apiCrearSorteo", "apiGenerarJson75AppNexo", "apiGenerarJson90AppNexo",
    "apiCrearOrganizacionSaaS", "apiReservarYObtenerCartonesFisicos",
    "apiSubirPdfDigitalA4", "apiGuardarConfigDigitalA4", "venderCarton",
    "apiCrearPedidoOnlinePublico", "apiAprobarPedidoOnline"
  ]);

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || "";
  }

  function setToken(tok) {
    if (tok) {
      localStorage.setItem(TOKEN_KEY, tok);
      sessionStorage.setItem(TOKEN_KEY, tok);
    } else {
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem("bingo_token");
      sessionStorage.removeItem("bingo_token");
    }
  }

  function clearSession() {
    setToken("");
    if (idleTimer) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
  }

  function resetIdleTimer() {
    if (!getToken()) return;
    if (idleTimer) clearTimeout(idleTimer);
    const limit = (window.BINGO_CONFIG && window.BINGO_CONFIG.IDLE_TIMEOUT_MS) || (15 * 60 * 1000);
    idleTimer = setTimeout(() => {
      if (!getToken()) return;
      apiCall("authLogout").catch(() => {});
      clearSession();
      if (typeof window.ejecutarCerrarSesion === "function") {
        window.ejecutarCerrarSesion(true);
      }
      if (typeof window.showT === "function") {
        window.showT("Sesión cerrada automáticamente por inactividad (15 min).", true);
      }
    }, limit);
  }

  ["click", "keydown", "touchstart"].forEach((ev) => {
    window.addEventListener(ev, resetIdleTimer, { passive: true });
  });

  async function apiCall(action, ...args) {
    const baseUrl = window.BINGO_CONFIG && window.BINGO_CONFIG.API_BASE_URL;
    if (!baseUrl || baseUrl.includes("TU_URL_EXEC")) {
      throw new Error("Configura API_BASE_URL en config.js");
    }

    const maxAttempts = RETRYABLE_ACTIONS.has(action) ? 3 : (action === "apiSubirPdfDigitalA4" ? 2 : 1);
    const timeoutMs = SLOW_ACTIONS.has(action) ? 90000 : 20000;
    let lastErr = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const controller = typeof AbortController === "function" ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

      try {
        const resp = await fetch(baseUrl, {
          method: "POST",
          redirect: "follow",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            action: action,
            token: getToken(),
            args: args
          }),
          signal: controller ? controller.signal : undefined
        });
        if (timer) clearTimeout(timer);

        const text = await resp.text();
        let data;
        try {
          data = JSON.parse(text);
        } catch (e) {
          throw new Error("Respuesta inválida del servidor API.");
        }

        if ((action === "verificarCredencialesSaaS" || action === "mfaSetupConfirm" || action === "mfaVerifyLogin") && data && data.success && data.token) {
          setToken(data.token);
          resetIdleTimer();
        }

        if (data && data.code === "STEP_UP_REQUIRED" && action !== "mfaVerifyStepUp") {
          if (window.BingoMfa && typeof window.BingoMfa.promptStepUp === "function") {
            const verified = await window.BingoMfa.promptStepUp(data.message);
            if (verified) {
              return apiCall(action, ...args);
            }
            return { success: false, cancelled: true, message: "Acción cancelada por el usuario." };
          }
        }

        if (data && data.code === "UNAUTHORIZED") {
          clearSession();
          if (typeof window.ejecutarCerrarSesion === "function") {
            window.ejecutarCerrarSesion(true);
          }
        }

        return data;
      } catch (err) {
        if (timer) clearTimeout(timer);
        lastErr = err && err.name === "AbortError"
          ? new Error("Tiempo de espera agotado con el servidor.")
          : err;
        if (attempt < maxAttempts) {
          await new Promise((res) => setTimeout(res, 600 * attempt));
          continue;
        }
      }
    }

    throw lastErr || new Error("Error de conexión con el servidor.");
  }

  window.BingoApi = {
    call: apiCall,
    getToken: getToken,
    setToken: setToken,
    clearSession: clearSession,
    resetIdleTimer: resetIdleTimer
  };
})();
