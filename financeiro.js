// Modelo central de dados e persistência

const STORAGE_KEY = "finDashPro_v1";

const Financeiro = {
  state: {
    meses: {}, // "2026-01": { receitas:[], despesas:[] }
    metas: [],
    comprovantes: {}, // idDespesa -> { name, size, type }
  },

  init() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        this.state = JSON.parse(raw);
      } catch {
        this.save();
      }
    }
  },

  save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
  },

  // Correção do clássico bug de fuso horário (Timezone UTC vs Local)
  getMesKey(dateStr) {
    const [y, m] = dateStr.split("-");
    return `${y}-${m}`;
  },

  ensureMes(key) {
    if (!this.state.meses[key]) {
      this.state.meses[key] = { receitas: [], despesas: [] };
    }
    return this.state.meses[key];
  },

  // RECEITAS
  addReceita(data) {
    const key = this.getMesKey(data.data);
    const mes = this.ensureMes(key);
    data.id = crypto.randomUUID();
    mes.receitas.push(data);
    this.save();
    return data;
  },

  updateReceita(id, data) {
    const key = this.getMesKey(data.data);
    const mes = this.ensureMes(key);
    const idx = mes.receitas.findIndex((r) => r.id === id);
    if (idx >= 0) {
      mes.receitas[idx] = { ...mes.receitas[idx], ...data, id };
      this.save();
    }
  },

  deleteReceita(id) {
    Object.values(this.state.meses).forEach((mes) => {
      mes.receitas = mes.receitas.filter((r) => r.id !== id);
    });
    this.save();
  },

  // DESPESAS
  addDespesa(data) {
    // 1. Identifica se há parcelamento usando Regex (ex: extrai o "3" de "3x")
    let qtdParcelas = 1;
    if (data.parcelamento) {
      const match = data.parcelamento.toString().toLowerCase().match(/(\d+)/);
      if (match && parseInt(match[1]) > 1) {
        qtdParcelas = parseInt(match[1]);
      }
    }

    // 2. Divide o valor total pelas parcelas (ou mantém se for à vista)
    const valorParcela = data.valor / qtdParcelas;

    // 3. Monta a data base de forma segura (ano, mês base zero, dia)
    const [ano, mes, dia] = data.data.split('-');
    const dataBase = new Date(ano, mes - 1, dia);

    const loteId = crypto.randomUUID(); // Útil no futuro para editar todas as parcelas juntas

    for (let i = 0; i < qtdParcelas; i++) {
      // Avança os meses dinamicamente. O JavaScript lida sozinho com a virada de ano.
      const dataAtual = new Date(dataBase.getFullYear(), dataBase.getMonth() + i, dataBase.getDate());
      
      // Formata de volta para YYYY-MM-DD
      const anoAtual = dataAtual.getFullYear();
      const mesAtual = String(dataAtual.getMonth() + 1).padStart(2, '0');
      const diaAtual = String(dataAtual.getDate()).padStart(2, '0');
      const dataFormatada = `${anoAtual}-${mesAtual}-${diaAtual}`;

      const key = this.getMesKey(dataFormatada);
      const mesTarget = this.ensureMes(key);

      // Adiciona o sufixo (1/3), (2/3) na descrição se for parcelado
      const sufixoDescricao = qtdParcelas > 1 ? ` (${i + 1}/${qtdParcelas})` : '';

      const despesaObj = {
        ...data,
        id: crypto.randomUUID(),
        loteId: qtdParcelas > 1 ? loteId : undefined,
        valor: valorParcela,
        data: dataFormatada,
        descricao: data.descricao + sufixoDescricao
      };

      mesTarget.despesas.push(despesaObj);
    }

    this.save();
    return data; // Retorna o dado base original
  },

  updateDespesa(id, data) {
    const key = this.getMesKey(data.data);
    const mes = this.ensureMes(key);
    const idx = mes.despesas.findIndex((d) => d.id === id);
    if (idx >= 0) {
      mes.despesas[idx] = { ...mes.despesas[idx], ...data, id };
      this.save();
    }
  },

  deleteDespesa(id) {
    Object.values(this.state.meses).forEach((mes) => {
      mes.despesas = mes.despesas.filter((d) => d.id !== id);
    });
    delete this.state.comprovantes[id];
    this.save();
  },

  // METAS
  addMeta(meta) {
    meta.id = crypto.randomUUID();
    this.state.metas.push(meta);
    this.save();
    return meta;
  },

  updateMeta(id, meta) {
    const idx = this.state.metas.findIndex((m) => m.id === id);
    if (idx >= 0) {
      this.state.metas[idx] = { ...this.state.metas[idx], ...meta, id };
      this.save();
    }
  },

  deleteMeta(id) {
    this.state.metas = this.state.metas.filter((m) => m.id !== id);
    this.save();
  },

  // CONSULTAS
  getMes(key) {
    return this.state.meses[key] || { receitas: [], despesas: [] };
  },

  getAllMesesKeys() {
    return Object.keys(this.state.meses).sort();
  },

  // BACKUP
  exportJson() {
    return JSON.stringify(this.state, null, 2);
  },

  importJson(json) {
    this.state = JSON.parse(json);
    this.save();
  },

  // CSV simples
  exportCsv() {
    const lines = [];
    lines.push("tipo,data,descricao,categoria,conta,valor");
    for (const [, mes] of Object.entries(this.state.meses)) {
      mes.receitas.forEach((r) => {
        lines.push(
          [
            "receita",
            r.data,
            `"${r.descricao}"`,
            r.categoria,
            r.conta || "",
            r.valor,
          ].join(",")
        );
      });
      mes.despesas.forEach((d) => {
        lines.push(
          [
            "despesa",
            d.data,
            `"${d.descricao}"`,
            d.categoria,
            d.conta || "",
            d.valor,
          ].join(",")
        );
      });
    }
    return lines.join("\n");
  },
};

Financeiro.init();