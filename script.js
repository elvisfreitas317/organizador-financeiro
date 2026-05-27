// script.js - versão completa e estável com máscara de moeda em tempo real

// Toast simples
function showToast(msg) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2500);
}

/* ---------------------------
   Utilitários de moeda
   --------------------------- */
function formatCurrencyBRL(v) {
  const n = Number(v) || 0;
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function parseCurrencyFormatted(str) {
  if (!str) return 0;
  const cleaned = String(str).replace(/[^\d,-]/g, "").replace(",", ".");
  const n = parseFloat(cleaned);
  return isNaN(n) ? 0 : n;
}

/* ---------------------------
   Máscara de moeda (robusta)
   - mantém valor numérico em input.dataset.raw (reais)
   - formata display como "R$ 1.234,56"
   - força input.type = "text" para evitar conflitos com number
   --------------------------- */
function attachCurrencyMask(input) {
  if (!input) return;
  // força text para permitir formatação
  try { input.type = "text"; } catch {}

  // inicializa raw (em reais)
  if (input.dataset.raw === undefined) input.dataset.raw = "0";

  function updateDisplayFromRaw() {
    const raw = Number(input.dataset.raw) || 0;
    input.value = formatCurrencyBRL(raw);
  }

  // Ao colar, extrai dígitos e atualiza
  input.addEventListener("paste", (ev) => {
    ev.preventDefault();
    const text = (ev.clipboardData || window.clipboardData).getData("text");
    const digits = (text.match(/\d/g) || []).join("");
    const cents = digits === "" ? 0 : parseInt(digits, 10);
    input.dataset.raw = String(cents / 100);
    updateDisplayFromRaw();
  });

  // Ao focar, posiciona cursor no fim (melhora UX)
  input.addEventListener("focus", () => {
    setTimeout(() => {
      try { input.setSelectionRange(input.value.length, input.value.length); } catch {}
    }, 0);
  });

  // Input principal: extrai dígitos do valor atual e formata
  input.addEventListener("input", () => {
    // Extrai apenas dígitos do conteúdo atual (inclui o que o usuário digitou)
    const digits = (input.value.match(/\d/g) || []).join("");
    const cents = digits === "" ? 0 : parseInt(digits, 10);
    input.dataset.raw = String(cents / 100);
    updateDisplayFromRaw();
    // posiciona cursor no fim
    setTimeout(() => {
      try { input.setSelectionRange(input.value.length, input.value.length); } catch {}
    }, 0);
  });

  // Inicializa display
  updateDisplayFromRaw();
}

/* Lê valor numérico a partir do input (usa data-raw quando disponível) */
function getNumericValue(id) {
  const el = document.getElementById(id);
  if (!el) return 0;
  if (el.dataset && el.dataset.raw !== undefined) return Number(el.dataset.raw) || 0;
  return parseCurrencyFormatted(el.value);
}

/* Utilitário de download (CSV / XLS) */
function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* Helper para encontrar despesas recém-criadas (quando addDespesa não retorna ids)
   Retorna array de ids encontradas (ordenadas por data asc). */
function findCreatedDespesaIds(data) {
  const descricaoBase = data.descricao || "";
  let qtdParcelas = 1;
  if (data.parcelamento) {
    const match = String(data.parcelamento).toLowerCase().match(/(\d+)/);
    if (match && parseInt(match[1]) > 1) qtdParcelas = parseInt(match[1]);
  }
  const parcelaRaw = Number(data.valor) / qtdParcelas;
  const parcelaRounded = Math.round(parcelaRaw * 100) / 100;

  const found = [];
  const meses = Financeiro.state.meses || {};
  Object.keys(meses).forEach((k) => {
    meses[k].despesas.forEach((d) => {
      const starts = d.descricao.startsWith(descricaoBase);
      const valorMatch = Math.abs(Number(d.valor) - parcelaRounded) < 0.01;
      if (starts && valorMatch) {
        found.push({ id: d.id, data: d.data, valor: Number(d.valor) });
      }
    });
  });
  found.sort((a, b) => new Date(a.data) - new Date(b.data));
  return found.map((f) => f.id);
}

/* ---------------------------
   Inicialização e bindings
   --------------------------- */
document.addEventListener("DOMContentLoaded", () => {
  // Navegação
  document.querySelectorAll(".menu-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".menu-item").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const section = btn.dataset.section;
      document.querySelectorAll(".section").forEach((s) => {
        s.classList.toggle("active", s.id === section);
      });
      const sidebar = document.getElementById("sidebar");
      if (sidebar) sidebar.classList.remove("open");
    });
  });

  // Toggle menu mobile
  const menuToggle = document.getElementById("menuToggle");
  const sidebar = document.getElementById("sidebar");
  if (menuToggle && sidebar) {
    menuToggle.addEventListener("click", () => sidebar.classList.toggle("open"));
  }

  // Tema
  const themeToggle = document.getElementById("themeToggle");
  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const html = document.documentElement;
      const current = html.getAttribute("data-theme") || "dark";
      const next = current === "dark" ? "light" : "dark";
      html.setAttribute("data-theme", next);
      localStorage.setItem("finDash_theme", next);
    });
  }
  const savedTheme = localStorage.getItem("finDash_theme");
  if (savedTheme) document.documentElement.setAttribute("data-theme", savedTheme);

  // Mês
  const prevMonthBtn = document.getElementById("prevMonth");
  const nextMonthBtn = document.getElementById("nextMonth");
  if (prevMonthBtn) prevMonthBtn.addEventListener("click", () => changeMonth(-1));
  if (nextMonthBtn) nextMonthBtn.addEventListener("click", () => changeMonth(1));

  // Pesquisa global
  const globalSearch = document.getElementById("globalSearch");
  if (globalSearch) {
    globalSearch.addEventListener("input", () => {
      const term = globalSearch.value.toLowerCase();
      document.querySelectorAll("#tabelaReceitas tbody tr, #tabelaDespesas tbody tr").forEach((tr) => {
        const text = tr.textContent.toLowerCase();
        tr.style.display = text.includes(term) ? "" : "none";
      });
    });
  }

  // Notificações de vencimento
  const notifyBtn = document.getElementById("notifyBtn");
  if (notifyBtn) {
    notifyBtn.addEventListener("click", () => {
      const { mes } = calcResumoMes(currentMonthKey);
      const hoje = new Date();
      const proximas = mes.despesas.filter((d) => {
        const dt = new Date(d.data);
        const diff = (dt - hoje) / (1000 * 60 * 60 * 24);
        return diff >= 0 && diff <= 7;
      });
      if (proximas.length === 0) showToast("Nenhuma conta próxima do vencimento.");
      else showToast(`${proximas.length} conta(s) vencendo em até 7 dias.`);
    });
  }

  /* ---------------------------
     Máscaras: campos de valor
     --------------------------- */
  const receitaValor = document.getElementById("receitaValor");
  const despesaValor = document.getElementById("despesaValor");
  const metaValor = document.getElementById("metaValor");
  const metaGuardado = document.getElementById("metaGuardado");

  if (receitaValor) attachCurrencyMask(receitaValor);
  if (despesaValor) attachCurrencyMask(despesaValor);
  if (metaValor) attachCurrencyMask(metaValor);
  if (metaGuardado) attachCurrencyMask(metaGuardado);

  /* ---------------------------
     RECEITAS
     --------------------------- */
  const formReceita = document.getElementById("formReceita");
  const btnReceitaNovo = document.getElementById("btnReceitaNovo");
  const btnReceitaExcluir = document.getElementById("btnReceitaExcluir");
  const searchReceitas = document.getElementById("searchReceitas");
  const filterReceitasCategoria = document.getElementById("filterReceitasCategoria");

  if (formReceita) {
    formReceita.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("receitaId").value;
      const data = {
        valor: getNumericValue("receitaValor"),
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
      if (receitaValor) { receitaValor.dataset.raw = "0"; receitaValor.value = formatCurrencyBRL(0); }
    });
  }

  if (btnReceitaNovo) {
    btnReceitaNovo.addEventListener("click", () => {
      if (formReceita) formReceita.reset();
      if (document.getElementById("receitaId")) document.getElementById("receitaId").value = "";
      if (receitaValor) { receitaValor.dataset.raw = "0"; receitaValor.value = formatCurrencyBRL(0); }
    });
  }

  if (btnReceitaExcluir) {
    btnReceitaExcluir.addEventListener("click", () => {
      const id = document.getElementById("receitaId").value;
      if (!id) return;
      Financeiro.deleteReceita(id);
      showToast("Receita excluída.");
      if (formReceita) formReceita.reset();
      if (document.getElementById("receitaId")) document.getElementById("receitaId").value = "";
      renderAll();
    });
  }

  const tabelaReceitasBody = document.querySelector("#tabelaReceitas tbody");
  if (tabelaReceitasBody) {
    tabelaReceitasBody.addEventListener("click", (e) => {
      const tr = e.target.closest("tr");
      if (!tr) return;
      const id = tr.dataset.id;
      const { mes } = calcResumoMes(currentMonthKey);
      const r = mes.receitas.find((x) => x.id === id);
      if (!r) return;
      document.getElementById("receitaId").value = r.id;
      if (receitaValor) { receitaValor.dataset.raw = String(Number(r.valor) || 0); receitaValor.value = formatCurrencyBRL(Number(r.valor) || 0); }
      document.getElementById("receitaDescricao").value = r.descricao;
      document.getElementById("receitaCategoria").value = r.categoria;
      document.getElementById("receitaData").value = r.data;
      document.getElementById("receitaConta").value = r.conta || "";
      document.getElementById("receitaForma").value = r.forma || "";
      document.getElementById("receitaObs").value = r.obs || "";
    });
  }

  function filterReceitasTable() {
    const term = (searchReceitas && searchReceitas.value || "").toLowerCase();
    const cat = (filterReceitasCategoria && filterReceitasCategoria.value) || "";
    document.querySelectorAll("#tabelaReceitas tbody tr").forEach((tr) => {
      const text = tr.textContent.toLowerCase();
      const catCell = tr.children[2] ? tr.children[2].textContent : "";
      const matchTerm = text.includes(term);
      const matchCat = !cat || catCell === cat;
      tr.style.display = matchTerm && matchCat ? "" : "none";
    });
  }

  if (searchReceitas) searchReceitas.addEventListener("input", filterReceitasTable);
  if (filterReceitasCategoria) filterReceitasCategoria.addEventListener("change", filterReceitasTable);

  /* ---------------------------
     DESPESAS
     --------------------------- */
  const formDespesa = document.getElementById("formDespesa");
  const btnDespesaNovo = document.getElementById("btnDespesaNovo");
  const btnDespesaExcluir = document.getElementById("btnDespesaExcluir");
  const searchDespesas = document.getElementById("searchDespesas");
  const filterDespesasCategoria = document.getElementById("filterDespesasCategoria");
  const inputComprovante = document.getElementById("despesaComprovante");

  if (formDespesa) {
    formDespesa.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("despesaId").value;
      const data = {
        valor: getNumericValue("despesaValor"),
        descricao: document.getElementById("despesaDescricao").value,
        categoria: document.getElementById("despesaCategoria").value,
        data: document.getElementById("despesaData").value,
        forma: document.getElementById("despesaForma").value,
        parcelamento: document.getElementById("despesaParcelamento").value,
        conta: document.getElementById("despesaConta").value,
        obs: document.getElementById("despesaObs").value,
      };

      if (!id) {
        const returned = Financeiro.addDespesa(data);
        const file = inputComprovante ? inputComprovante.files[0] : null;
        if (file) {
          const createdIds = findCreatedDespesaIds(data);
          if (createdIds.length > 0) {
            const firstId = createdIds[0];
            Financeiro.state.comprovantes[firstId] = { name: file.name, size: file.size, type: file.type };
            Financeiro.save();
          } else if (returned && returned.id) {
            Financeiro.state.comprovantes[returned.id] = { name: file.name, size: file.size, type: file.type };
            Financeiro.save();
          }
        }
        showToast("Despesa adicionada.");
      } else {
        Financeiro.updateDespesa(id, data);
        showToast("Despesa atualizada.");
      }
      renderAll();
      if (formDespesa) formDespesa.reset();
      if (document.getElementById("despesaId")) document.getElementById("despesaId").value = "";
      if (despesaValor) { despesaValor.dataset.raw = "0"; despesaValor.value = formatCurrencyBRL(0); }
    });
  }

  if (btnDespesaNovo) {
    btnDespesaNovo.addEventListener("click", () => {
      if (formDespesa) formDespesa.reset();
      if (document.getElementById("despesaId")) document.getElementById("despesaId").value = "";
      if (despesaValor) { despesaValor.dataset.raw = "0"; despesaValor.value = formatCurrencyBRL(0); }
    });
  }

  if (btnDespesaExcluir) {
    btnDespesaExcluir.addEventListener("click", () => {
      const id = document.getElementById("despesaId").value;
      if (!id) return;
      Financeiro.deleteDespesa(id);
      showToast("Despesa excluída.");
      if (formDespesa) formDespesa.reset();
      if (document.getElementById("despesaId")) document.getElementById("despesaId").value = "";
      renderAll();
    });
  }

  const tabelaDespesasBody = document.querySelector("#tabelaDespesas tbody");
  if (tabelaDespesasBody) {
    tabelaDespesasBody.addEventListener("click", (e) => {
      const tr = e.target.closest("tr");
      if (!tr) return;
      const id = tr.dataset.id;
      const { mes } = calcResumoMes(currentMonthKey);
      const d = mes.despesas.find((x) => x.id === id);
      if (!d) return;
      document.getElementById("despesaId").value = d.id;
      if (despesaValor) { despesaValor.dataset.raw = String(Number(d.valor) || 0); despesaValor.value = formatCurrencyBRL(Number(d.valor) || 0); }
      document.getElementById("despesaDescricao").value = d.descricao;
      document.getElementById("despesaCategoria").value = d.categoria;
      document.getElementById("despesaData").value = d.data;
      document.getElementById("despesaForma").value = d.forma || "";
      document.getElementById("despesaParcelamento").value = d.parcelamento || "";
      document.getElementById("despesaConta").value = d.conta || "";
      document.getElementById("despesaObs").value = d.obs || "";
      if (inputComprovante) inputComprovante.value = "";
    });
  }

  function filterDespesasTable() {
    const term = (searchDespesas && searchDespesas.value || "").toLowerCase();
    const cat = (filterDespesasCategoria && filterDespesasCategoria.value) || "";
    document.querySelectorAll("#tabelaDespesas tbody tr").forEach((tr) => {
      const text = tr.textContent.toLowerCase();
      const catCell = tr.children[2] ? tr.children[2].textContent : "";
      const matchTerm = text.includes(term);
      const matchCat = !cat || catCell === cat;
      tr.style.display = matchTerm && matchCat ? "" : "none";
    });
  }

  if (searchDespesas) searchDespesas.addEventListener("input", filterDespesasTable);
  if (filterDespesasCategoria) filterDespesasCategoria.addEventListener("change", filterDespesasTable);

  /* ---------------------------
     METAS
     --------------------------- */
  const formMeta = document.getElementById("formMeta");
  const btnMetaNovo = document.getElementById("btnMetaNovo");
  const btnMetaExcluir = document.getElementById("btnMetaExcluir");
  const tabelaMetasBody = document.querySelector("#tabelaMetas tbody");

  function renderMetasTabela() {
    if (!tabelaMetasBody) return;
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

  if (formMeta) {
    formMeta.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("metaId").value;
      const meta = {
        nome: document.getElementById("metaNome").value,
        valor: getNumericValue("metaValor"),
        prazo: document.getElementById("metaPrazo").value,
        guardado: getNumericValue("metaGuardado"),
      };
      if (!id) {
        Financeiro.addMeta(meta);
        showToast("Meta adicionada.");
      } else {
        Financeiro.updateMeta(id, meta);
        showToast("Meta atualizada.");
      }
      formMeta.reset();
      if (document.getElementById("metaId")) document.getElementById("metaId").value = "";
      if (metaValor) { metaValor.dataset.raw = "0"; metaValor.value = formatCurrencyBRL(0); }
      if (metaGuardado) { metaGuardado.dataset.raw = "0"; metaGuardado.value = formatCurrencyBRL(0); }
      renderMetasTabela();
      renderMetasResumo();
    });
  }

  if (btnMetaNovo) {
    btnMetaNovo.addEventListener("click", () => {
      if (formMeta) formMeta.reset();
      if (document.getElementById("metaId")) document.getElementById("metaId").value = "";
      if (metaValor) { metaValor.dataset.raw = "0"; metaValor.value = formatCurrencyBRL(0); }
      if (metaGuardado) { metaGuardado.dataset.raw = "0"; metaGuardado.value = formatCurrencyBRL(0); }
    });
  }

  if (btnMetaExcluir) {
    btnMetaExcluir.addEventListener("click", () => {
      const id = document.getElementById("metaId").value;
      if (!id) return;
      Financeiro.deleteMeta(id);
      showToast("Meta excluída.");
      if (formMeta) formMeta.reset();
      if (document.getElementById("metaId")) document.getElementById("metaId").value = "";
      renderMetasTabela();
      renderMetasResumo();
    });
  }

  if (tabelaMetasBody) {
    tabelaMetasBody.addEventListener("click", (e) => {
      const tr = e.target.closest("tr");
      if (!tr) return;
      const id = tr.dataset.id;
      const meta = Financeiro.state.metas.find((m) => m.id === id);
      if (!meta) return;
      document.getElementById("metaId").value = meta.id;
      document.getElementById("metaNome").value = meta.nome;
      if (metaValor) { metaValor.dataset.raw = String(Number(meta.valor) || 0); metaValor.value = formatCurrencyBRL(Number(meta.valor) || 0); }
      document.getElementById("metaPrazo").value = meta.prazo;
      if (metaGuardado) { metaGuardado.dataset.raw = String(Number(meta.guardado) || 0); metaGuardado.value = formatCurrencyBRL(Number(meta.guardado) || 0); }
    });
  }

  renderMetasTabela();

  /* ---------------------------
     RELATÓRIOS e EXPORT
     --------------------------- */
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
          out += `${y} | Receitas: ${v.rec.toFixed(2)} | Despesas: ${v.desp.toFixed(2)} | Saldo: ${(v.rec - v.desp).toFixed(2)}\n`;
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
          out += `${monthLabelFromKey(k)} | R: ${r.totalReceitas.toFixed(2)} | D: ${r.totalDespesas.toFixed(2)} | S: ${r.saldo.toFixed(2)}\n`;
        });
      }
      if (relatorioSaida) relatorioSaida.textContent = out;
    });
  });

  // Exportar PDF/Excel/CSV (simples)
  document.querySelectorAll(".btn-export").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tipo = btn.dataset.type;
      if (tipo === "pdf") {
        window.print();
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
