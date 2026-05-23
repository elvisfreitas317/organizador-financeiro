// Backup, importação, exportação e comparações

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

document.addEventListener("DOMContentLoaded", () => {
  const btnExportJson = document.getElementById("btnExportJson");
  const btnImportJson = document.getElementById("btnImportJson");
  const inputImportJson = document.getElementById("inputImportJson");
  const btnExportCsv = document.getElementById("btnExportCsv");
  const btnDuplicarMes = document.getElementById("btnDuplicarMes");
  const btnCompararMeses = document.getElementById("btnCompararMeses");
  const comparacaoMeses = document.getElementById("comparacaoMeses");

  btnExportJson.addEventListener("click", () => {
    const json = Financeiro.exportJson();
    downloadFile("backup-financeiro.json", json, "application/json");
    showToast("Backup JSON exportado.");
  });

  btnImportJson.addEventListener("click", () => {
    if (!inputImportJson.files[0]) {
      showToast("Selecione um arquivo JSON.");
      return;
    }
    const file = inputImportJson.files[0];
    const reader = new FileReader();
    reader.onload = () => {
      try {
        Financeiro.importJson(reader.result);
        showToast("Backup importado com sucesso.");
        location.reload();
      } catch {
        showToast("Arquivo inválido.");
      }
    };
    reader.readAsText(file);
  });

  btnExportCsv.addEventListener("click", () => {
    const csv = Financeiro.exportCsv();
    downloadFile("dados-financeiros.csv", csv, "text/csv");
    showToast("CSV exportado.");
  });

  btnDuplicarMes.addEventListener("click", () => {
    const keys = Financeiro.getAllMesesKeys();
    if (keys.length < 1) return;
    const lastKey = keys[keys.length - 1];
    const [y, m] = lastKey.split("-");
    const date = new Date(Number(y), Number(m), 1);
    const ny = date.getFullYear();
    const nm = String(date.getMonth() + 1).padStart(2, "0");
    const newKey = `${ny}-${nm}`;
    if (Financeiro.state.meses[newKey]) {
      showToast("Mês já existe.");
      return;
    }
    const origem = Financeiro.getMes(lastKey);
    Financeiro.state.meses[newKey] = {
      receitas: origem.receitas.map((r) => ({ ...r, id: crypto.randomUUID() })),
      despesas: origem.despesas.map((d) => ({ ...d, id: crypto.randomUUID() })),
    };
    Financeiro.save();
    showToast("Orçamento duplicado para o próximo mês.");
  });

  btnCompararMeses.addEventListener("click", () => {
    const keys = Financeiro.getAllMesesKeys();
    const lines = [];
    keys.forEach((k) => {
      const r = calcResumoMes(k);
      lines.push(
        `${monthLabelFromKey(k)} | Receitas: ${r.totalReceitas.toFixed(
          2
        )} | Despesas: ${r.totalDespesas.toFixed(
          2
        )} | Saldo: ${r.saldo.toFixed(2)}`
      );
    });
    comparacaoMeses.textContent = lines.join("\n");
  });
});
