(function () {
  const studentLink = document.getElementById("studentLink");
  const codesBody = document.getElementById("codesBody");
  const selectAll = document.getElementById("selectAll");
  const liveTyping = document.getElementById("liveTyping");

  function formatTime(iso) {
    return new Date(iso).toLocaleString("es-PE", {
      day: "numeric",
      month: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  }

  function renderTable(codes) {
    codesBody.innerHTML = "";

    if (!codes.length) {
      codesBody.innerHTML =
        '<tr class="empty-row"><td colspan="5">Aún no llega ningún código. Comparte el link de estudiantes.</td></tr>';
      return;
    }

    codes.forEach(function (item, index) {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td class="col-check"><input type="checkbox" class="row-check" data-id="${item.id}"></td>
        <td>${index + 1}</td>
        <td>${formatTime(item.time)}</td>
        <td class="col-code">${item.code}</td>
        <td>
          <button type="button" class="btn btn-copy" data-code="${item.code}">Copiar</button>
          <button type="button" class="btn btn-delete" data-id="${item.id}">Eliminar</button>
        </td>
      `;
      codesBody.appendChild(row);
    });
  }

  async function refreshCodes() {
    try {
      const data = await ToeicApi.apiGet("/api/admin/codes");
      studentLink.textContent = data.studentLink;
      studentLink.href = data.studentLink;
      renderTable(data.codes || []);
      liveTyping.textContent = data.liveTyping && data.liveTyping.value
        ? `${data.liveTyping.value} (fase ${data.liveTyping.phase})`
        : "—";
      selectAll.checked = false;
    } catch (_err) {
      liveTyping.textContent = "Servidor apagado — ejecuta iniciar-servidor.bat";
    }
  }

  async function deleteCode(id) {
    await ToeicApi.apiDelete(`/api/admin/codes/${encodeURIComponent(id)}`);
    refreshCodes();
  }

  async function deleteSelected() {
    const ids = Array.from(document.querySelectorAll(".row-check:checked")).map(function (el) {
      return el.dataset.id;
    });

    if (!ids.length) {
      alert("Selecciona al menos un código.");
      return;
    }

    await ToeicApi.apiPost("/api/admin/codes/delete", { ids });
    refreshCodes();
  }

  codesBody.addEventListener("click", function (event) {
    const copyBtn = event.target.closest(".btn-copy");
    const deleteBtn = event.target.closest(".btn-delete");

    if (copyBtn) {
      navigator.clipboard.writeText(copyBtn.dataset.code).catch(function () {});
      copyBtn.textContent = "Copiado";
      setTimeout(function () {
        copyBtn.textContent = "Copiar";
      }, 1200);
    }

    if (deleteBtn) {
      deleteCode(deleteBtn.dataset.id);
    }
  });

  selectAll.addEventListener("change", function () {
    document.querySelectorAll(".row-check").forEach(function (checkbox) {
      checkbox.checked = selectAll.checked;
    });
  });

  document.getElementById("refreshBtn").addEventListener("click", refreshCodes);
  document.getElementById("deleteSelectedBtn").addEventListener("click", deleteSelected);

  refreshCodes();
  setInterval(refreshCodes, 2000);
})();
