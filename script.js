// Navegação, formulários, relatórios, tema, notificações

function showToast(msg) {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2500);
}

document.addEventListener("DOMContentLoaded", () => {
  // Navegação
  document.querySelectorAll(".menu-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll(".menu-item")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      const section = btn.dataset.section;
      document.querySelectorAll(".section").forEach((s) => {
        s.classList.toggle("active", s.id === section);
      });

      // Fecha sidebar no mobile ao trocar de seção
      const sidebar = document.getElementById("sidebar");
      sidebar.classList.remove("open");
    });
  });

  // Toggle menu mobile
  const menuToggle = document.getElementById("menuToggle");
  const sidebar = document.getElementById("sidebar");
  menuToggle.addEventListener("click", () => {
    sidebar.classList.toggle("open");
  });

  // Tema
  const themeToggle = document.getElementById("themeToggle");
  themeToggle.addEventListener("click", () => {
    const html = document.documentElement;
    const current = html.getAttribute("data-theme") || "dark";
    const next = current === "dark" ? "light" : "dark";
    html.setAttribute("data-theme", next);
    localStorage.setItem("finDash_theme", next);
  });
  const savedTheme = localStorage.getItem("finDash_theme");
  if (savedTheme) document.documentElement.setAttribute("data-theme", savedTheme);

  // Mês
  document.getElementById("prevMonth").addEventListener("click", () =>
    changeMonth(-1)
  );
  document.getElementById("nextMonth").addEventListener("click", () =>
    changeMonth(1)
  );

  // Pesquisa rápida global
  const globalSearch = document.getElementById("globalSearch");
  globalSearch.addEventListener("input", () => {
    const term = globalSearch.value.toLowerCase();
    document
      .querySelectorAll("#tabelaReceitas tbody tr, #tabelaDespesas tbody tr")
      .forEach((tr) => {
        const text = tr.textContent.toLowerCase();
        tr.style.display = text.includes(term) ? "" : "none";
      });
  });

  // Notificações de vencimento
  document.getElementById("notifyBtn").addEventListener("click", () => {
    const { mes } = calcResumoMes(currentMonthKey);
    const hoje = new Date();
    const proximas = mes.despesas.filter((d) => {
      const dt = new Date(d.data);
      const diff = (dt - hoje) / (1000 * 60 * 60 * 24);
      return diff >= 0 && diff <= 7;
    });
    if (proximas.length === 0) {
      showToast("Nenhuma conta próxima do vencimento.");
    } else {
      showToast(`${proximas.length} conta(s) vencendo em até 7 dias.`);
    }
  });

  // RECEITAS
  const formReceita = document.getElementById("formReceita");
  const btnReceitaNovo = document.getElementById("btnReceitaNovo");
  const btnReceitaExcluir = document.getElementById("btnReceitaExcluir");
  const searchReceitas = document.getElementById("searchReceitas");
  const filterReceitasCategoria = document.getElementById(
    "filterReceitasCategoria"
  );

  formReceita.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = document.getElementById("receitaId").value;
    const data = {
      valor: Number(document.getElementById("receitaValor").value),
      descricao: document.getElementById("receitaDescricao").value,
      categoria: document.getElementById("receitaCategoria").value,
      data: document.getElementById("receitaData").value,
      conta: document.getElementById("receitaConta").value,
      forma: document.getElementById("receitaForma").value,
      obs: document.getElementById("receitaObs").value,
    };
    if (!id) {
      Financeiro.addReceita(data);
      showToast("Receita adicionada.");
    } else {
      Financeiro.updateReceita(id, data);
      showToast("Receita atualizada.");
    }
    renderAll();
    formReceita.reset();
    document.getElementById("receitaId").value = "";
  });

  btnReceitaNovo.addEventListener("click", () => {
    formReceita.reset();
    document.getElementById("receitaId").value = "";
  });

  btnReceitaExcluir.addEventListener("click", () => {
    const id = document.getElementById("receitaId").value;
    if (!id) return;
    Financeiro.deleteReceita(id);
    showToast("Receita excluída.");
    formReceita.reset();
    document.getElementById("receitaId").value = "";
    renderAll();
  });

  document
    .querySelector("#tabelaReceitas tbody")
    .addEventListener("click", (e) => {
      const tr = e.target.closest("tr");
      if (!tr) return;
      const id = tr.dataset.id;
      const { mes } = calcResumoMes(currentMonthKey);
      const r = mes.receitas.find((x) => x.id === id);
      if (!r) return;
      document.getElementById("receitaId").value = r.id;
      document.getElementById("receitaValor").value = r.valor;
      document.getElementById("receitaDescricao").value = r.descricao;
      document.getElementById("receitaCategoria").value = r.categoria;
      document.getElementById("receitaData").value = r.data;
      document.getElementById("receitaConta").value = r.conta || "";
      document.getElementById("receitaForma").value = r.forma || "";
      document.getElementById("receitaObs").value = r.obs || "";
    });

  function filterReceitasTable() {
    const term = searchReceitas.value.toLowerCase();
    const cat = filterReceitasCategoria.value;
    document
      .querySelectorAll("#tabelaReceitas tbody tr")
      .forEach((tr) => {
        const text = tr.textContent.toLowerCase();
        const catCell = tr.children[2].textContent;
        const matchTerm = text.includes(term);
        const matchCat = !cat || catCell === cat;
        tr.style.display = matchTerm && matchCat ? "" : "none";
      });
  }

  searchReceitas.addEventListener("input", filterReceitasTable);
  filterReceitasCategoria.addEventListener("change", filterReceitasTable);

  // DESPESAS
  const formDespesa = document.getElementById("formDespesa");
  const btnDespesaNovo = document.getElementById("btnDespesaNovo");
  const btnDespesaExcluir = document.getElementById("btnDespesaExcluir");
  const searchDespesas = document.getElementById("searchDespesas");
  const filterDespesasCategoria = document.getElementById(
    "filterDespesasCategoria"
  );
  const inputComprovante = document.getElementById("despesaComprovante");

  formDespesa.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = document.getElementById("despesaId").value;
    const data = {
      valor: Number(document.getElementById("despesaValor").value),
      descricao: document.getElementById("despesaDescricao").value,
      categoria: document.getElementById("despesaCategoria").value,
      data: document.getElementById("despesaData").value,
      forma: document.getElementById("despesaForma").value,
      parcelamento: document.getElementById("despesaParcelamento").value,
      conta: document.getElementById("despesaConta").value,
      obs: document.getElementById("despesaObs").value,
    };

    if (!id) {
      const desp = Financeiro.addDespesa(data);
      const file = inputComprovante.files[0];
      if (file) {
        Financeiro.state.comprovantes[desp.id] = {
          name: file.name,
          size: file.size,
          type: file.type,
        };
        Financeiro.save();
      }
      showToast("Despesa adicionada.");
    } else {
      Financeiro.updateDespesa(id, data);
      showToast("Despesa atualizada.");
    }
    renderAll();
    formDespesa.reset();
    document.getElementById("despesaId").value = "";
  });

  btnDespesaNovo.addEventListener("click", () => {
    formDespesa.reset();
    document.getElementById("despesaId").value = "";
  });

  btnDespesaExcluir.addEventListener("click", () => {
    const id = document.getElementById("despesaId").value;
    if (!id) return;
    Financeiro.deleteDespesa(id);
    showToast("Despesa excluída.");
    formDespesa.reset();
    document.getElementById("despesaId").value = "";
    renderAll();
  });

  document
    .querySelector("#tabelaDespesas tbody")
    .addEventListener("click", (e) => {
      const tr = e.target.closest("tr");
      if (!tr) return;
      const id = tr.dataset.id;
      const { mes } = calcResumoMes(currentMonthKey);
      const d = mes.despesas.find((x) => x.id === id);
      if (!d) return;
      document.getElementById("despesaId").value = d.id;
      document.getElementById("despesaValor").value = d.valor;
      document.getElementById("despesaDescricao").value = d.descricao;
      document.getElementById("despesaCategoria").value = d.categoria;
      document.getElementById("despesaData").value = d.data;
      document.getElementById("despesaForma").value = d.forma || "";
      document.getElementById("despesaParcelamento").value =
        d.parcelamento || "";
      document.getElementById("despesaConta").value = d.conta || "";
      document.getElementById("despesaObs").value = d.obs || "";
      inputComprovante.value = "";
    });

  function filterDespesasTable() {
    const term = searchDespesas.value.toLowerCase();
    const cat = filterDespesasCategoria.value;
    document
      .querySelectorAll("#tabelaDespesas tbody tr")
      .forEach((tr) => {
        const text = tr.textContent.toLowerCase();
        const catCell = tr.children[2].textContent;
        const matchTerm = text.includes(term);
        const matchCat = !cat || catCell === cat;
        tr.style.display = matchTerm && matchCat ? "" : "none";
      });
  }

  searchDespesas.addEventListener("input", filterDespesasTable);
  filterDespesasCategoria.addEventListener("change", filterDespesasTable);

  // METAS
  const formMeta = document.getElementById("formMeta");
  const btnMetaNovo = document.getElementById("btnMetaNovo");
  const btnMetaExcluir = document.getElementById("btnMetaExcluir");
  const tabelaMetasBody = document.querySelector("#tabelaMetas tbody");

  function renderMetasTabela() {
    tabelaMetasBody.innerHTML = "";
    Financeiro.state.metas.forEach((m) => {
      const valor = Number(m.valor);
      const guardado = Number(m.guardado);
      const perc = valor > 0 ? Math.min(100, (guardado / valor) * 100) : 0;
      const prazo = new Date(m.prazo);
      const hoje = new Date();
      const dias = Math.ceil((prazo - hoje) / (1000 * 60 * 60 * 24));
      const tr = document.createElement("tr");
      tr.dataset.id = m.id;
      tr.innerHTML = `
        <td>${m.nome}</td>
        <td>
          <div style="background:#020617;border-radius:999px;overflow:hidden;">
            <div style="height:8px;width:${perc}%;background:#22c55e;"></div>
          </div>
        </td>
        <td>${perc.toFixed(1)}%</td>
        <td>${dias}</td>
      `;
      tabelaMetasBody.appendChild(tr);
    });
  }

  formMeta.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = document.getElementById("metaId").value;
    const meta = {
      nome: document.getElementById("metaNome").value,
      valor: Number(document.getElementById("metaValor").value),
      prazo: document.getElementById("metaPrazo").value,
      guardado: Number(document.getElementById("metaGuardado").value),
    };
    if (!id) {
      Financeiro.addMeta(meta);
      showToast("Meta adicionada.");
    } else {
      Financeiro.updateMeta(id, meta);
      showToast("Meta atualizada.");
    }
    formMeta.reset();
    document.getElementById("metaId").value = "";
    renderMetasTabela();
    renderMetasResumo();
  });

  btnMetaNovo.addEventListener("click", () => {
    formMeta.reset();
    document.getElementById("metaId").value = "";
  });

  btnMetaExcluir.addEventListener("click", () => {
    const id = document.getElementById("metaId").value;
    if (!id) return;
    Financeiro.deleteMeta(id);
    showToast("Meta excluída.");
    formMeta.reset();
    document.getElementById("metaId").value = "";
    renderMetasTabela();
    renderMetasResumo();
  });

  tabelaMetasBody.addEventListener("click", (e) => {
    const tr = e.target.closest("tr");
    if (!tr) return;
    const id = tr.dataset.id;
    const meta = Financeiro.state.metas.find((m) => m.id === id);
    if (!meta) return;
    document.getElementById("metaId").value = meta.id;
    document.getElementById("metaNome").value = meta.nome;
    document.getElementById("metaValor").value = meta.valor;
    document.getElementById("metaPrazo").value = meta.prazo;
    document.getElementById("metaGuardado").value = meta.guardado;
  });

  renderMetasTabela();

  // RELATÓRIOS
  const relatorioSaida = document.getElementById("relatorioSaida");
  document.querySelectorAll(".btn-report").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tipo = btn.dataset.report;
      const keys = Financeiro.getAllMesesKeys();
      let out = "";
      if (tipo === "mensal") {
        const r = calcResumoMes(currentMonthKey);
        out += `Relatório mensal - ${monthLabelFromKey(currentMonthKey)}\n`;
        out += `Receitas: ${r.totalReceitas.toFixed(2)}\n`;
        out += `Despesas: ${r.totalDespesas.toFixed(2)}\n`;
        out += `Saldo: ${r.saldo.toFixed(2)}\n`;
      } else if (tipo === "anual") {
        const map = {};
        keys.forEach((k) => {
          const [y] = k.split("-");
          const r = calcResumoMes(k);
          if (!map[y]) map[y] = { rec: 0, desp: 0 };
          map[y].rec += r.totalReceitas;
          map[y].desp += r.totalDespesas;
        });
        out += "Relatório anual\n";
        Object.entries(map).forEach(([y, v]) => {
          out += `${y} | Receitas: ${v.rec.toFixed(
            2
          )} | Despesas: ${v.desp.toFixed(2)} | Saldo: ${(v.rec - v.desp).toFixed(
            2
          )}\n`;
        });
      } else if (tipo === "categorias") {
        const catMap = {};
        keys.forEach((k) => {
          const mes = Financeiro.getMes(k);
          mes.despesas.forEach((d) => {
            catMap[d.categoria] = (catMap[d.categoria] || 0) + Number(d.valor);
          });
        });
        out += "Relatório por categorias (despesas)\n";
        Object.entries(catMap).forEach(([c, v]) => {
          out += `${c}: ${v.toFixed(2)}\n`;
        });
      } else if (tipo === "rxdesp") {
        out += "Receitas x Despesas por mês\n";
        keys.forEach((k) => {
          const r = calcResumoMes(k);
          out += `${monthLabelFromKey(k)} | R: ${r.totalReceitas.toFixed(
            2
          )} | D: ${r.totalDespesas.toFixed(2)} | S: ${r.saldo.toFixed(
            2
          )}\n`;
        });
      }
      relatorioSaida.textContent = out;
    });
  });

  // Exportar PDF/Excel/CSV (simples)
  document.querySelectorAll(".btn-export").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tipo = btn.dataset.type;
      if (tipo === "pdf") {
        window.print(); // simples: usa impressão do navegador
      } else if (tipo === "excel") {
        const csv = Financeiro.exportCsv();
        downloadFile("dados-financeiros.xls", csv, "application/vnd.ms-excel");
      } else if (tipo === "csv") {
        const csv = Financeiro.exportCsv();
        downloadFile("dados-financeiros.csv", csv, "text/csv");
      }
    });
  });
});
