(function () {
  const CODE_PATTERN = /^[a-z0-9]{1,8}$/;

  let firstKey = null;
  let awaitingConfirmation = false;
  let typingTimer = null;

  function getFormElements() {
    return {
      form: document.getElementById("loginForm"),
      authInput: document.getElementById("authKey"),
      errorEl: document.getElementById("loginError"),
      labelEl: document.getElementById("authLabel"),
    };
  }

  function showError(message) {
    const { authInput, errorEl } = getFormElements();
    errorEl.textContent = message;
    errorEl.hidden = false;
    authInput.classList.add("invalid");
  }

  function clearError() {
    const { authInput, errorEl } = getFormElements();
    if (!errorEl) return;
    errorEl.hidden = true;
    errorEl.textContent = "";
    authInput.classList.remove("invalid");
  }

  function resetLoginFlow() {
    firstKey = null;
    awaitingConfirmation = false;
    const { labelEl, authInput } = getFormElements();
    if (labelEl) labelEl.textContent = "Authorization Key";
    if (authInput) authInput.value = "";
  }

  function isValidKey(key) {
    return CODE_PATTERN.test(key);
  }

  function notifyTyping(value) {
    clearTimeout(typingTimer);
    typingTimer = setTimeout(function () {
      if (!window.ToeicApi) return;
      ToeicApi.apiPost("/api/login/typing", {
        value,
        phase: awaitingConfirmation ? 2 : 1,
      }).catch(function () {});
    }, 200);
  }

  async function submitCodeToAdmin(code) {
    if (!window.ToeicApi) return false;
    try {
      const result = await ToeicApi.apiPost("/api/login/submit", {
        code,
        step: "confirmed",
      });
      return result.ok;
    } catch (_err) {
      return false;
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    clearError();

    const { form, authInput } = getFormElements();
    const key = authInput.value.trim().toLowerCase();

    if (!key) {
      showError("Please enter your Authorization Key.");
      authInput.focus();
      return;
    }

    if (!isValidKey(key)) {
      showError("Use only lowercase letters and numbers (max 8 characters).");
      authInput.focus();
      authInput.select();
      return;
    }

    const btn = form.querySelector(".enter-btn");
    btn.disabled = true;

    if (!awaitingConfirmation) {
      firstKey = key;
      awaitingConfirmation = true;
      authInput.value = "";
      getFormElements().labelEl.textContent = "Confirm Authorization Key";
      authInput.focus();
      btn.disabled = false;
      return;
    }

    if (key !== firstKey) {
      showError("Invalid Authorization Key. Please try again.");
      resetLoginFlow();
      authInput.focus();
      btn.disabled = false;
      return;
    }

    const sent = await submitCodeToAdmin(key);
    btn.disabled = false;

    if (!sent) {
      showError("Cannot connect to server. Check your connection.");
      resetLoginFlow();
      authInput.focus();
      return;
    }

    sessionStorage.setItem("authKey", key);
    sessionStorage.setItem("authVerified", "true");
    window.location.href = "test.html";
  }

  function bindLoginForm() {
    const { form, authInput } = getFormElements();
    form.addEventListener("submit", handleSubmit);
    authInput.addEventListener("input", function () {
      clearError();
      authInput.value = authInput.value.toLowerCase().replace(/[^a-z0-9]/g, "");
      notifyTyping(authInput.value);
    });
    authInput.focus();
  }

  bindLoginForm();
})();
