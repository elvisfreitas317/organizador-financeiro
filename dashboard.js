// Lógica do dashboard e gráficos

let currentMonthKey = (() => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
})();

let chartRxD, chartCategorias, chartEvolucao, chartComparativo;

function formatCurrency(v) {
  return v.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function monthLabelFromKey(key) {
  const [y, m] = key.split("-");
  const date = new Date(Number(y), Number(m) - 1, 1);
  return date.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}

function updateMonthLabel() {
  const el = document.getElementById("currentMonthLabel");
  if (el) el.textContent = monthLabelFromKey(currentMonthKey);
}

function changeMonth(delta) {
  const [y, m] = currentMonthKey.split("-");
  const date = new Date(Number(y), Number(m) - 1 + delta, 1);
  const ny = date.getFullYear();
  const nm = String(date.getMonth() + 1).padStart(2, "0");
  currentMonthKey = `${ny}-${nm}`;
  updateMonthLabel();
  renderAll();
}

function calcResumoMes(key) {
  const mes = Financeiro.getMes(key);
  const totalReceitas = mes.receitas.reduce((s, r) => s + Number(r.valor), 0);
  const totalDespesas = mes.despesas.reduce((s, d) => s + Number(d.valor), 0);
  const saldo = totalReceitas - totalDespesas;
  const economia = saldo > 0 ? saldo : 0;

  let maiorGasto = null;
  let maiorReceita = null;
  mes.despesas.forEach((d) => {
    if (!maiorGasto || Number(d.valor) > Number(maiorGasto.valor)) {
      maiorGasto = d;
    }
  });
  mes.receitas.forEach((r) => {
    if (!maiorReceita || Number(r.valor) > Number(maiorReceita.valor)) {
      maiorReceita = r;
    }
  });

  return {
    totalReceitas,
    totalDespesas,
    saldo,
    economia,
    maiorGasto,
    maiorReceita,
    mes,
  };
}

function renderCards() {
  const r = calcResumoMes(currentMonthKey);
  document.getElementById("cardSaldo").textContent = formatCurrency(r.saldo);
  document.getElementById("cardReceitas").textContent = formatCurrency(
    r.totalReceitas
  );
  document.getElementById("cardDespesas").textContent = formatCurrency(
    r.totalDespesas
  );
  document.getElementById("cardResultado").textContent = formatCurrency(
    r.saldo
  );
  document.getElementById("cardEconomia").textContent = formatCurrency(
    r.economia
  );

  document.getElementById("maiorGasto").textContent = r.maiorGasto
    ? `Maior gasto: ${r.maiorGasto.descricao} (${formatCurrency(
        Number(r.maiorGasto.valor)
      )})`
    : "Maior gasto: -";

  document.getElementById("maiorReceita").textContent = r.maiorReceita
    ? `Maior receita: ${r.maiorReceita.descricao} (${formatCurrency(
        Number(r.maiorReceita.valor)
      )})`
    : "Maior receita: -";
}

function renderUltimasMov() {
  const ul = document.getElementById("listaUltimasMov");
  ul.innerHTML = "";
  const { mes } = calcResumoMes(currentMonthKey);
  const all = [
    ...mes.receitas.map((r) => ({ ...r, tipo: "R" })),
    ...mes.despesas.map((d) => ({ ...d, tipo: "D" })),
  ].sort((a, b) => new Date(b.data) - new Date(a.data));
  all.slice(0, 8).forEach((m) => {
    const li = document.createElement("li");
    li.textContent = `${new Date(m.data).toLocaleDateString("pt-BR")} • ${
      m.tipo === "R" ? "Receita" : "Despesa"
    } • ${m.descricao} • ${formatCurrency(Number(m.valor))}`;
    ul.appendChild(li);
  });
}

function renderVencimentos() {
  const ul = document.getElementById("listaVencimentos");
  ul.innerHTML = "";
  const { mes } = calcResumoMes(currentMonthKey);
  const hoje = new Date();
  const proximas = mes.despesas
    .filter((d) => {
      const dt = new Date(d.data);
      const diff = (dt - hoje) / (1000 * 60 * 60 * 24);
      return diff >= 0 && diff <= 7;
    })
    .sort((a, b) => new Date(a.data) - new Date(b.data));
  proximas.forEach((d) => {
    const li = document.createElement("li");
    li.textContent = `${new Date(d.data).toLocaleDateString("pt-BR")} • ${
      d.descricao
    } • ${formatCurrency(Number(d.valor))}`;
    ul.appendChild(li);
  });
}

function renderMetasResumo() {
  const ul = document.getElementById("listaMetasResumo");
  ul.innerHTML = "";
  Financeiro.state.metas.forEach((m) => {
    const valor = Number(m.valor);
    const guardado = Number(m.guardado);
    const perc = valor > 0 ? Math.min(100, (guardado / valor) * 100) : 0;
    const prazo = new Date(m.prazo);
    const hoje = new Date();
    const dias = Math.ceil((prazo - hoje) / (1000 * 60 * 60 * 24));
    const li = document.createElement("li");
    li.textContent = `${m.nome} • ${perc.toFixed(
      1
    )}% • Dias restantes: ${dias}`;
    ul.appendChild(li);
  });
}

function renderCharts() {
  const ctx1 = document.getElementById("chartReceitasDespesas");
  const ctx2 = document.getElementById("chartCategorias");
  const ctx3 = document.getElementById("chartEvolucao");
  const ctx4 = document.getElementById("chartComparativo");

  const resumo = calcResumoMes(currentMonthKey);

  // Receitas x Despesas
  const dataRxD = {
    labels: ["Receitas", "Despesas"],
    datasets: [
      {
        data: [resumo.totalReceitas, resumo.totalDespesas],
        backgroundColor: ["#22c55e", "#ef4444"],
      },
    ],
  };

  if (chartRxD) chartRxD.destroy();
  chartRxD = new Chart(ctx1, {
    type: "doughnut",
    data: dataRxD,
    options: {
      plugins: { legend: { display: true, labels: { color: "#9ca3af" } } },
    },
  });

  // Categorias
  const catMap = {};
  resumo.mes.despesas.forEach((d) => {
    catMap[d.categoria] = (catMap[d.categoria] || 0) + Number(d.valor);
  });
  const catLabels = Object.keys(catMap);
  const catValues = Object.values(catMap);

  if (chartCategorias) chartCategorias.destroy();
  chartCategorias = new Chart(ctx2, {
    type: "bar",
    data: {
      labels: catLabels,
      datasets: [
        {
          label: "Despesas",
          data: catValues,
          backgroundColor: "#f97316",
        },
      ],
    },
    options: {
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: "#9ca3af" } },
        y: { ticks: { color: "#9ca3af" } },
      },
    },
  });

  // Evolução mensal (saldo)
  const keys = Financeiro.getAllMesesKeys();
  const labels = keys.map((k) => monthLabelFromKey(k));
  const saldos = keys.map((k) => calcResumoMes(k).saldo);

  if (chartEvolucao) chartEvolucao.destroy();
  chartEvolucao = new Chart(ctx3, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Saldo",
          data: saldos,
          borderColor: "#22c55e",
          backgroundColor: "rgba(34,197,94,0.2)",
          tension: 0.3,
        },
      ],
    },
    options: {
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: "#9ca3af" } },
        y: { ticks: { color: "#9ca3af" } },
      },
    },
  });

  // Comparativo entre meses (receitas x despesas)
  const receitasMes = keys.map((k) => calcResumoMes(k).totalReceitas);
  const despesasMes = keys.map((k) => calcResumoMes(k).totalDespesas);

  if (chartComparativo) chartComparativo.destroy();
  chartComparativo = new Chart(ctx4, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Receitas",
          data: receitasMes,
          backgroundColor: "#22c55e",
        },
        {
          label: "Despesas",
          data: despesasMes,
          backgroundColor: "#ef4444",
        },
      ],
    },
    options: {
      plugins: { legend: { labels: { color: "#9ca3af" } } },
      scales: {
        x: { ticks: { color: "#9ca3af" } },
        y: { ticks: { color: "#9ca3af" } },
      },
    },
  });
}

function renderTables() {
  const { mes } = calcResumoMes(currentMonthKey);

  // Receitas
  const tbodyR = document.querySelector("#tabelaReceitas tbody");
  tbodyR.innerHTML = "";
  mes.receitas
    .slice()
    .sort((a, b) => new Date(b.data) - new Date(a.data))
    .forEach((r) => {
      const tr = document.createElement("tr");
      tr.dataset.id = r.id;
      tr.innerHTML = `
        <td>${new Date(r.data).toLocaleDateString("pt-BR")}</td>
        <td>${r.descricao}</td>
        <td>${r.categoria}</td>
        <td>${r.conta || ""}</td>
        <td>${formatCurrency(Number(r.valor))}</td>
      `;
      tbodyR.appendChild(tr);
    });

  // Despesas
  const tbodyD = document.querySelector("#tabelaDespesas tbody");
  tbodyD.innerHTML = "";
  mes.despesas
    .slice()
    .sort((a, b) => new Date(b.data) - new Date(a.data))
    .forEach((d) => {
      const tr = document.createElement("tr");
      tr.dataset.id = d.id;
      tr.innerHTML = `
        <td>${new Date(d.data).toLocaleDateString("pt-BR")}</td>
        <td>${d.descricao}</td>
        <td>${d.categoria}</td>
        <td>${d.conta || ""}</td>
        <td>${formatCurrency(Number(d.valor))}</td>
      `;
      tbodyD.appendChild(tr);
    });
}

function renderAll() {
  renderCards();
  renderUltimasMov();
  renderVencimentos();
  renderMetasResumo();
  renderCharts();
  renderTables();
}

document.addEventListener("DOMContentLoaded", () => {
  updateMonthLabel();
  renderAll();
});
