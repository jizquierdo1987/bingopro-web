(function () {
  const TOKEN_KEY = "bingopro_session_token";
  let idleTimer = null;

  function getToken() {
    return sessionStorage.getItem(TOKEN_KEY) || "";
  }

  function setToken(tok) {
    if (tok) sessionStorage.setItem(TOKEN_KEY, tok);
    else sessionStorage.removeItem(TOKEN_KEY);
  }

  function clearSession() {
    sessionStorage.removeItem(TOKEN_KEY);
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

  ["click", "keydown", "touchstart"].forEach(ev => {
    window.addEventListener(ev, resetIdleTimer, { passive: true });
  });

  async function apiCall(action, ...args) {
    const baseUrl = window.BINGO_CONFIG && window.BINGO_CONFIG.API_BASE_URL;
    if (!baseUrl || baseUrl.includes("TU_URL_EXEC")) {
      throw new Error("Configura API_BASE_URL en config.js");
    }

    const resp = await fetch(baseUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: action,
        token: getToken(),
        args: args
      })
    });

    const text = await resp.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      throw new Error("Respuesta inválida del servidor API.");
    }

    // Guardar token en login directo o al completar MFA
    if ((action === "verificarCredencialesSaaS" || action === "mfaSetupConfirm" || action === "mfaVerifyLogin") && data && data.success && data.token) {
      setToken(data.token);
      resetIdleTimer();
    }

    // Intercepción automática de Step-Up MFA (HTTP 428 / STEP_UP_REQUIRED)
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
  }

  window.BingoApi = {
    call: apiCall,
    getToken: getToken,
    setToken: setToken,
    clearSession: clearSession,
    resetIdleTimer: resetIdleTimer
  };
})();