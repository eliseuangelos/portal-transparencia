/*!
 * Portal da Transparência Solidária — Casa da Mãe do Eliseu
 * Executive Digital — criado por Eliseu Fernandes Laurindo — versão 2.0.0
 *
 * Lê as planilhas CSV publicadas em dados/, calcula os totais e monta o resumo,
 * os gráficos, as tabelas e a linha do tempo da obra. O script apenas lê arquivos
 * do próprio site: não envia dados a nenhum servidor.
 *
 * API pública mantida da versão 1: init, loadCSVData, renderDonations,
 * renderExpenses, renderPhases, exportDonationsCSV, exportExpensesCSV, hideAlert.
 */
const PortalApp = (() => {
  'use strict';

  const CONFIG = Object.freeze({
    version: '2.0.0',
    locale: 'pt-BR',
    currency: 'BRL',
    paths: Object.freeze({
      donations: 'dados/doacoes.csv',
      expenses: 'dados/despesas.csv',
      phases: 'dados/fases.csv',
      updated: 'dados/atualizado.txt'
    }),
    receiptsPath: 'comprovantes/',
    iconSprite: 'assets/icons.svg',
    themeStorageKey: 'portal-transparencia:tema',
    themeColors: Object.freeze({ light: '#F4F7FB', dark: '#080B12' })
  });

  const EXPENSE_CATEGORIES = ['Materiais', 'Mão de Obra', 'Equipamentos', 'Serviços', 'Outros'];
  const KNOWN_STATUS = /^(|pago|paga|pagos|pagas|quitado|quitada|liquidado|liquidada|pendente|pendentes|a pagar|em aberto|aguardando( pagamento)?)$/;

  const PAGE_SIZE = 10; // linhas exibidas por vez nas listas de doações e despesas

  const state = {
    limits: { donations: PAGE_SIZE, expenses: PAGE_SIZE },
    donations: [],
    expenses: [],
    phases: [],
    updatedText: null,
    loading: false,
    loadedOnce: false
  };

  const moneyFormatter = new Intl.NumberFormat(CONFIG.locale, { style: 'currency', currency: CONFIG.currency });
  const percentFormatter = new Intl.NumberFormat(CONFIG.locale, { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const percentShortFormatter = new Intl.NumberFormat(CONFIG.locale, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });

  /* ======================================================================
   * 1. Funções puras (não tocam a página) — testadas em tests/portal.test.js
   * ==================================================================== */

  const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  /** Escapa o texto das planilhas antes de inseri-lo na página (proteção contra XSS). */
  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
  }

  /** Minúsculas, sem acentos e com espaços simples: usado em buscas e comparações. */
  function normalize(value) {
    return String(value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .toLowerCase()
      .trim();
  }

  function formatCurrency(cents) {
    return moneyFormatter.format((Number.isFinite(cents) ? cents : 0) / 100);
  }

  function plural(count, singular, pluralForm) {
    return `${count} ${count === 1 ? singular : pluralForm}`;
  }

  const pad = (number) => String(number).padStart(2, '0');

  /**
   * Converte o valor da planilha em centavos inteiros, sem erro de arredondamento.
   * Aceita "500.00", "500,00", "1.234,56", "R$ 50,00" e "1.234.567".
   */
  function toCents(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value * 100) : 0;
    let text = String(value ?? '').replace(/[^\d,.-]/g, '');
    if (!text) return 0;
    if (text.includes(',')) text = text.replace(/\./g, '').replace(',', '.');
    else if ((text.match(/\./g) || []).length > 1) text = text.replace(/\./g, '');
    const match = text.match(/^(-?)(\d*)(?:\.(\d*))?$/);
    if (!match || (!match[2] && !match[3])) return 0;
    const fraction = `${match[3] || ''}000`.slice(0, 3);
    const cents = Number(match[2] || 0) * 100 + Number(fraction.slice(0, 2)) + (Number(fraction[2]) >= 5 ? 1 : 0);
    return match[1] ? -cents : cents;
  }

  /** Centavos para o formato decimal das planilhas ("3055.00"). */
  function centsToDecimal(cents) {
    const abs = Math.abs(Math.round(cents));
    return `${cents < 0 ? '-' : ''}${Math.floor(abs / 100)}.${pad(abs % 100)}`;
  }

  function buildDate(year, month, day, hours, minutes) {
    const hasTime = hours !== undefined;
    const date = new Date(year, month - 1, day, hasTime ? Number(hours) : 0, hasTime ? Number(minutes) : 0);
    const valid = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
    return valid ? { date, hasTime } : null;
  }

  /**
   * Interpreta "2026-10-06T09:41", "2026-10-06" ou "18/10/2026" (horário local).
   * Retorna { date, hasTime } ou null quando a data é ausente ou inválida.
   */
  function parseDate(value) {
    const text = String(value ?? '').trim();
    if (!text) return null;
    let match = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?)?$/);
    if (match) return buildDate(Number(match[1]), Number(match[2]), Number(match[3]), match[4], match[5]);
    match = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[\s,]+(\d{1,2}):(\d{2}))?$/);
    if (match) return buildDate(Number(match[3]), Number(match[2]), Number(match[1]), match[4], match[5]);
    const fallback = new Date(text);
    return Number.isNaN(fallback.getTime()) ? null : { date: fallback, hasTime: /\d:\d/.test(text) };
  }

  function formatDateTime(value) {
    const parsed = parseDate(value);
    if (!parsed) return String(value ?? '').trim() || 'Data não informada';
    const { date, hasTime } = parsed;
    const day = `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
    return hasTime ? `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}` : day;
  }

  function toTimestamp(value) {
    const parsed = parseDate(value);
    return parsed ? parsed.date.getTime() : null;
  }

  /** Compara datas; registros sem data ficam sempre no fim da lista. */
  function compareDates(first, second) {
    const a = toTimestamp(first);
    const b = toTimestamp(second);
    if (a === null && b === null) return 0;
    if (a === null) return 1;
    if (b === null) return -1;
    return a - b;
  }

  /** "Pago" ou "Pendente". Vazio continua "Pago" (regra da versão 1); status desconhecido nunca conta como pago. */
  function normalizeStatus(value) {
    const text = normalize(value);
    if (!text || /^(pago|paga|pagos|pagas|quitado|quitada|liquidado|liquidada)$/.test(text)) return 'Pago';
    return 'Pendente';
  }

  /** "PIX", "Dinheiro" ou o nome informado (outras formas deixam de ser rotuladas como PIX). */
  function normalizeMethod(value) {
    const raw = String(value ?? '').trim();
    const text = normalize(raw);
    if (!text || text === 'pix') return 'PIX';
    if (text === 'dinheiro' || text === 'especie' || text === 'em especie') return 'Dinheiro';
    return raw;
  }

  /** Agrupa variações de escrita ("mão de obra", "MAO DE OBRA") na categoria padrão. */
  function canonicalCategory(value) {
    const text = String(value ?? '').trim();
    if (!text) return 'Outros';
    return EXPENSE_CATEGORIES.find((category) => normalize(category) === normalize(text)) || text;
  }

  /**
   * Lê CSV separado por ";" ou ",", com campos entre aspas duplas (aspas internas como "")
   * e quebras de linha dentro de aspas. Apóstrofos são tratados como texto comum.
   */
  function parseCSV(text) {
    const source = String(text ?? '').replace(/^\uFEFF/, '');
    const firstLine = source.split(/\r?\n/, 1)[0] || '';
    const delimiter = firstLine.includes(';') ? ';' : ',';
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    const endField = () => {
      row.push(field.trim());
      field = '';
    };
    const endRow = () => {
      endField();
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
    };

    for (let i = 0; i < source.length; i += 1) {
      const ch = source[i];
      if (inQuotes) {
        if (ch !== '"') field += ch;
        else if (source[i + 1] === '"') {
          field += '"';
          i += 1;
        } else inQuotes = false;
      } else if (ch === '"' && field.trim() === '') {
        inQuotes = true;
        field = '';
      } else if (ch === delimiter) {
        endField();
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && source[i + 1] === '\n') i += 1;
        endRow();
      } else {
        field += ch;
      }
    }
    if (field !== '' || row.length) endRow();
    return rows;
  }

  /** Associa cada linha às colunas pelo nome do cabeçalho (ou pela posição, se o nome não existir). */
  function mapRows(rows, columns) {
    if (rows.length < 2) return [];
    const header = rows[0].map(normalize);
    const index = columns.map((name, position) => {
      const found = header.indexOf(name);
      return found >= 0 ? found : position;
    });
    return rows.slice(1).map((cells, i) => {
      const record = { row: i + 1 };
      columns.forEach((name, c) => {
        record[name] = cells[index[c]] ?? '';
      });
      return record;
    });
  }

  function warnIgnored(file, rows, reason) {
    if (rows.length) console.warn(`[Portal] ${file}: registro(s) ${rows.join(', ')} ignorado(s) por ${reason}.`);
  }

  function parseDonations(text) {
    const items = [];
    const ignored = [];
    mapRows(parseCSV(text), ['valor', 'forma_pagamento', 'data_hora', 'observacao']).forEach((record) => {
      const valueCents = toCents(record.valor);
      if (valueCents > 0) {
        items.push({
          valueCents,
          paymentMethod: normalizeMethod(record.forma_pagamento),
          dateTime: record.data_hora,
          observation: record.observacao
        });
      } else {
        ignored.push(record.row);
      }
    });
    warnIgnored('doacoes.csv', ignored, 'valor ausente ou inválido');
    return items;
  }

  function parseExpenses(text) {
    const items = [];
    const ignored = [];
    const unknownStatus = new Set();
    mapRows(parseCSV(text), ['descricao', 'categoria', 'valor', 'status', 'data_hora', 'comprovante']).forEach((record) => {
      const valueCents = toCents(record.valor);
      if (!record.descricao || valueCents <= 0) {
        ignored.push(record.row);
        return;
      }
      if (!KNOWN_STATUS.test(normalize(record.status))) unknownStatus.add(record.status);
      items.push({
        description: record.descricao,
        category: canonicalCategory(record.categoria),
        valueCents,
        status: normalizeStatus(record.status),
        dateTime: record.data_hora,
        receipt: record.comprovante
      });
    });
    warnIgnored('despesas.csv', ignored, 'descrição ou valor ausente');
    if (unknownStatus.size) {
      console.warn(`[Portal] despesas.csv: status não reconhecido (${[...unknownStatus].join(', ')}). Essas despesas foram tratadas como pendentes.`);
    }
    return items;
  }

  function parsePhases(text) {
    return mapRows(parseCSV(text), ['data', 'atividade', 'observacao'])
      .filter((record) => record.atividade)
      .map((record) => ({ date: record.data, activity: record.atividade, observation: record.observacao }));
  }

  function computeTotals(data = state) {
    const sum = (list) => list.reduce((acc, item) => acc + (item.valueCents || 0), 0);
    const paidList = data.expenses.filter((expense) => expense.status === 'Pago');
    const pendingList = data.expenses.filter((expense) => expense.status === 'Pendente');
    const raised = sum(data.donations);
    const paid = sum(paidList);
    const count = data.donations.length;
    return {
      raised,
      paid,
      pending: sum(pendingList),
      balance: raised - paid,
      donationCount: count,
      paidCount: paidList.length,
      pendingCount: pendingList.length,
      average: count ? Math.round(raised / count) : 0
    };
  }

  function groupByMethod(donations) {
    const groups = new Map([['PIX', 0], ['Dinheiro', 0]]);
    donations.forEach((donation) => {
      const key = donation.paymentMethod === 'PIX' || donation.paymentMethod === 'Dinheiro' ? donation.paymentMethod : 'Outras formas';
      groups.set(key, (groups.get(key) || 0) + donation.valueCents);
    });
    return [...groups].map(([label, cents]) => ({ label, cents }));
  }

  function csvCell(value) {
    let text = String(value ?? '');
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`; // impede que planilhas executem o texto como fórmula
    return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }

  /** CSV no mesmo formato das planilhas de origem: UTF-8 com BOM e ";" (abre direto no Excel em português). */
  function toCSV(header, rows) {
    return `\uFEFF${[header, ...rows].map((row) => row.map(csvCell).join(';')).join('\r\n')}\r\n`;
  }

  function donationsToCSV(list = state.donations) {
    return toCSV(
      ['valor', 'forma_pagamento', 'data_hora', 'observacao'],
      list.map((d) => [centsToDecimal(d.valueCents), d.paymentMethod, d.dateTime, d.observation])
    );
  }

  function expensesToCSV(list = state.expenses) {
    return toCSV(
      ['descricao', 'categoria', 'valor', 'status', 'data_hora', 'comprovante'],
      list.map((e) => [e.description, e.category, centsToDecimal(e.valueCents), e.status, e.dateTime, e.receipt])
    );
  }

  /* ======================================================================
   * 2. Interface
   * ==================================================================== */

  const $ = (id) => document.getElementById(id);
  const DASH = '<span aria-hidden="true">—</span><span class="visually-hidden">sem informação</span>';
  const FONT_SANS = 'Inter, system-ui, sans-serif';
  const FONT_MONO = '"IBM Plex Mono", ui-monospace, monospace';

  function setText(id, text) {
    const element = $(id);
    if (element) element.textContent = text;
  }

  function icon(name, extraClass = '') {
    return `<svg class="icon${extraClass ? ` ${extraClass}` : ''}" aria-hidden="true" focusable="false"><use href="${CONFIG.iconSprite}#i-${name}"></use></svg>`;
  }

  function setIcon(element, name) {
    const use = element ? element.querySelector('use') : null;
    if (use) use.setAttribute('href', `${CONFIG.iconSprite}#i-${name}`);
  }

  function announce(message) {
    const region = $('liveRegion');
    if (!region) return;
    region.textContent = '';
    window.setTimeout(() => {
      region.textContent = message;
    }, 60);
  }

  function timeHTML(value) {
    const parsed = parseDate(value);
    const label = escapeHTML(formatDateTime(value));
    if (!parsed) return `<span class="mono">${label}</span>`;
    const { date, hasTime } = parsed;
    const iso = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}${hasTime ? `T${pad(date.getHours())}:${pad(date.getMinutes())}` : ''}`;
    return `<time class="mono" datetime="${iso}">${label}</time>`;
  }

  function emptyRow(colspan, message) {
    return `<tr class="empty-row" role="row"><td role="cell" colspan="${colspan}">${escapeHTML(message)}</td></tr>`;
  }

  function emptyMessage(total, messages) {
    if (!state.loadedOnce) return messages.loading;
    return total ? messages.filtered : messages.none;
  }

  /** Acrescenta aos filtros as formas de pagamento e categorias que aparecem na planilha. */
  function syncOptions(selectId, values) {
    const select = $(selectId);
    if (!select) return;
    const existing = new Set([...select.options].map((option) => option.value));
    values.forEach((value) => {
      if (value && !existing.has(value)) {
        select.add(new Option(value, value));
        existing.add(value);
      }
    });
  }

  function applyBars(root) {
    root.querySelectorAll('[data-pct]').forEach((element) => {
      const pct = Math.min(100, Math.max(0, parseFloat(element.dataset.pct) || 0));
      element.style.width = `${pct}%`;
    });
  }

  /** Mostra ou oculta o botão "Mostrar mais" conforme restem registros fora da lista visível. */
  function updateMore(containerId, buttonId, remaining, noun) {
    const container = $(containerId);
    if (!container) return;
    container.hidden = remaining <= 0;
    setText(buttonId, `Mostrar mais ${noun} (${plural(Math.max(remaining, 0), 'restante', 'restantes')})`);
  }

  function methodBadge(method) {
    if (method === 'PIX') return `<span class="badge badge--pix">${icon('pix')}PIX</span>`;
    if (method === 'Dinheiro') return `<span class="badge badge--cash">${icon('cash')}Dinheiro</span>`;
    return `<span class="badge badge--neutral">${escapeHTML(method)}</span>`;
  }

  function receiptHTML(receipt) {
    const value = String(receipt ?? '').trim();
    if (!value) return DASH;
    let href = null;
    let label = value;
    if (/^https?:\/\//i.test(value)) {
      try {
        const url = new URL(value);
        href = url.href;
        label = url.hostname;
      } catch (error) {
        href = null;
      }
    } else {
      href = CONFIG.receiptsPath + value.split('/').map(encodeURIComponent).join('/');
      label = value.split('/').pop();
    }
    if (!href) return escapeHTML(value);
    return `<a class="receipt-link" href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer">${icon('paperclip')}<span>${escapeHTML(label)}</span>${icon('external', 'icon--sm')}<span class="visually-hidden"> (abre em nova aba)</span></a>`;
  }

  function renderSummary(totals) {
    setText('kpiTotalRaised', formatCurrency(totals.raised));
    setText('kpiDonationCount', plural(totals.donationCount, 'doação registrada', 'doações registradas'));
    setText('kpiTotalExpenses', formatCurrency(totals.paid));
    setText('kpiPaidExpensesCount', plural(totals.paidCount, 'despesa paga', 'despesas pagas'));
    setText('kpiBalance', formatCurrency(totals.balance));
    setText('kpiBalanceHint', totals.balance < 0 ? 'As despesas pagas superam o total arrecadado' : 'Arrecadado menos despesas pagas');
    const balanceCard = $('kpiSaldoCard');
    if (balanceCard) balanceCard.classList.toggle('is-negative', totals.balance < 0);
    setText('kpiPendingExpenses', formatCurrency(totals.pending));
    setText('kpiPendingExpensesCount', plural(totals.pendingCount, 'despesa pendente', 'despesas pendentes'));
    setText('kpiAverageDonation', formatCurrency(totals.average));
  }

  const DONATION_SORTERS = {
    'date-desc': (a, b) => compareDates(b.dateTime, a.dateTime),
    'date-asc': (a, b) => compareDates(a.dateTime, b.dateTime),
    'value-desc': (a, b) => b.valueCents - a.valueCents,
    'value-asc': (a, b) => a.valueCents - b.valueCents
  };

  function renderDonations() {
    const tbody = $('donationsTableBody');
    if (!tbody) return;
    const query = normalize($('donationSearch') && $('donationSearch').value);
    const method = ($('donationFilterPayment') && $('donationFilterPayment').value) || 'ALL';
    const sortKey = ($('donationSort') && $('donationSort').value) || 'date-desc';
    const total = computeTotals().raised;

    const matches = state.donations
      .filter((d) => {
        if (method !== 'ALL' && d.paymentMethod !== method) return false;
        if (!query) return true;
        return [formatCurrency(d.valueCents), formatDateTime(d.dateTime), d.paymentMethod, d.observation]
          .some((field) => normalize(field).includes(query));
      })
      .sort(DONATION_SORTERS[sortKey] || DONATION_SORTERS['date-desc']);
    const list = matches.slice(0, state.limits.donations);

    if (!list.length) {
      tbody.innerHTML = emptyRow(5, emptyMessage(state.donations.length, {
        loading: 'Carregando doações…',
        none: 'Nenhuma doação registrada até agora.',
        filtered: 'Nenhuma doação corresponde à busca ou ao filtro escolhido.'
      }));
    } else {
      tbody.innerHTML = list.map((d) => {
        const share = total > 0 ? d.valueCents / total : 0;
        return `<tr role="row">
          <td role="cell" class="c-date" data-label="Data e hora">${timeHTML(d.dateTime)}</td>
          <td role="cell" class="c-method" data-label="Forma de pagamento">${methodBadge(d.paymentMethod)}</td>
          <td role="cell" class="c-value is-num" data-label="Valor"><span class="amount amount--income">${escapeHTML(formatCurrency(d.valueCents))}</span></td>
          <td role="cell" class="c-pct" data-label="Participação no total"><span class="pct"><span class="pct__track" aria-hidden="true"><span class="pct__fill" data-pct="${(share * 100).toFixed(4)}"></span></span><span class="pct__text">${escapeHTML(percentFormatter.format(share))}</span></span></td>
          <td role="cell" class="c-obs${d.observation ? '' : ' is-empty'}" data-label="Observação">${d.observation ? escapeHTML(d.observation) : DASH}</td>
        </tr>`;
      }).join('');
      applyBars(tbody);
    }

    setText('donationsCountFooter', `Exibindo ${list.length} de ${plural(state.donations.length, 'doação', 'doações')}`);
    setText('donationsTotalFooter', formatCurrency(total));
    updateMore('donationsMore', 'btnMoreDonations', matches.length - list.length, 'doações');
  }

  function renderExpenses() {
    const tbody = $('expensesTableBody');
    if (!tbody) return;
    const query = normalize($('expenseSearch') && $('expenseSearch').value);
    const category = ($('expenseFilterCategory') && $('expenseFilterCategory').value) || 'ALL';
    const status = ($('expenseFilterStatus') && $('expenseFilterStatus').value) || 'ALL';
    const totals = computeTotals();

    const matches = state.expenses
      .filter((e) => {
        if (category !== 'ALL' && e.category !== category) return false;
        if (status !== 'ALL' && e.status !== status) return false;
        if (!query) return true;
        return [e.description, e.category, e.status, e.receipt, formatCurrency(e.valueCents), formatDateTime(e.dateTime)]
          .some((field) => normalize(field).includes(query));
      })
      .sort((a, b) => compareDates(b.dateTime, a.dateTime));
    const list = matches.slice(0, state.limits.expenses);

    if (!list.length) {
      tbody.innerHTML = emptyRow(6, emptyMessage(state.expenses.length, {
        loading: 'Carregando despesas…',
        none: 'Nenhuma despesa registrada até agora.',
        filtered: 'Nenhuma despesa corresponde à busca ou aos filtros escolhidos.'
      }));
    } else {
      tbody.innerHTML = list.map((e) => {
        const statusBadge = e.status === 'Pago'
          ? `<span class="badge badge--paid">${icon('check')}Pago</span>`
          : `<span class="badge badge--pending">${icon('clock')}Pendente</span>`;
        return `<tr role="row">
          <td role="cell" class="c-date" data-label="Data e hora">${timeHTML(e.dateTime)}</td>
          <td role="cell" class="c-desc" data-label="Descrição"><span class="cell-strong">${escapeHTML(e.description)}</span></td>
          <td role="cell" class="c-cat" data-label="Categoria"><span class="badge badge--neutral">${escapeHTML(e.category)}</span></td>
          <td role="cell" class="c-status" data-label="Situação">${statusBadge}</td>
          <td role="cell" class="c-value is-num" data-label="Valor"><span class="amount">${escapeHTML(formatCurrency(e.valueCents))}</span></td>
          <td role="cell" class="c-receipt" data-label="Comprovante">${receiptHTML(e.receipt)}</td>
        </tr>`;
      }).join('');
    }

    setText('expensesCountFooter', `Exibindo ${list.length} de ${plural(state.expenses.length, 'despesa', 'despesas')}`);
    setText('expensesPendingFooter', formatCurrency(totals.pending));
    setText('expensesTotalFooter', formatCurrency(totals.paid));
    updateMore('expensesMore', 'btnMoreExpenses', matches.length - list.length, 'despesas');
  }

  function renderPhases() {
    const list = $('phasesList');
    if (!list) return;
    const query = normalize($('phaseSearch') && $('phaseSearch').value);
    const items = state.phases.filter((p) => !query
      || [p.activity, p.observation, p.date, formatDateTime(p.date)].some((field) => normalize(field).includes(query)));

    if (!items.length) {
      list.innerHTML = `<li class="timeline__empty">${escapeHTML(emptyMessage(state.phases.length, {
        loading: 'Carregando etapas…',
        none: 'Nenhuma etapa registrada até agora.',
        filtered: 'Nenhuma etapa corresponde à busca.'
      }))}</li>`;
    } else {
      list.innerHTML = items.map((p) => `<li class="timeline__item">
          <p class="timeline__date">${timeHTML(p.date)}</p>
          <h3 class="timeline__title">${escapeHTML(p.activity)}</h3>
          ${p.observation ? `<p class="timeline__text">${escapeHTML(p.observation)}</p>` : ''}
        </li>`).join('');
    }

    setText('phasesCountFooter', `Exibindo ${items.length} de ${plural(state.phases.length, 'etapa registrada', 'etapas registradas')}`);
  }

  /* ----- Gráficos (canvas) com cores lidas dos tokens do tema ----- */

  function readChartColors() {
    const styles = getComputedStyle(document.documentElement);
    const read = (name) => styles.getPropertyValue(name).trim();
    return {
      income: read('--chart-income'),
      expense: read('--chart-expense'),
      cash: read('--chart-cash'),
      other: read('--chart-other'),
      track: read('--chart-track'),
      label: read('--chart-label'),
      muted: read('--chart-muted')
    };
  }

  function prepareCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    return { ctx, width, height };
  }

  /** Barra com cantos superiores arredondados, sem depender de ctx.roundRect (ausente em navegadores antigos). */
  function fillTopRoundedRect(ctx, x, y, width, height, radius) {
    if (height <= 0) return;
    const r = Math.min(radius, width / 2, height);
    ctx.beginPath();
    ctx.moveTo(x, y + height);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height);
    ctx.closePath();
    ctx.fill();
  }

  function legendItem(swatch, label, value, detail) {
    return `<li><span class="legend__swatch ${swatch}" aria-hidden="true"></span><span>${escapeHTML(label)}</span>`
      + ` <span class="legend__value">${escapeHTML(value)}</span>${detail ? ` <span class="muted">(${escapeHTML(detail)})</span>` : ''}</li>`;
  }

  function renderComparisonChart(totals, colors) {
    const canvas = $('financialComparisonChart');
    if (!canvas) return;
    const { ctx, width, height } = prepareCanvas(canvas);
    const bars = [
      { label: 'Arrecadado', value: totals.raised, color: colors.income },
      { label: 'Despesas pagas', value: totals.paid, color: colors.expense }
    ];
    const baseline = height - 34;
    const plotHeight = Math.max(10, baseline - 34);
    const max = Math.max(totals.raised, totals.paid, 1);
    const barWidth = Math.min(96, width / 4);
    const gap = Math.min(72, width / 5);
    const startX = (width - (barWidth * 2 + gap)) / 2;

    ctx.fillStyle = colors.track;
    ctx.fillRect(8, baseline, width - 16, 1);
    ctx.textAlign = 'center';
    bars.forEach((bar, i) => {
      const barHeight = bar.value > 0 ? Math.max(2, (bar.value / max) * plotHeight) : 0;
      const x = startX + i * (barWidth + gap);
      const centerX = x + barWidth / 2;
      ctx.fillStyle = bar.color;
      fillTopRoundedRect(ctx, x, baseline - barHeight, barWidth, barHeight, 8);
      ctx.fillStyle = colors.label;
      ctx.font = `600 13px ${FONT_MONO}`;
      ctx.fillText(formatCurrency(bar.value), centerX, baseline - barHeight - 10);
      ctx.fillStyle = colors.muted;
      ctx.font = `500 12px ${FONT_SANS}`;
      ctx.fillText(bar.label, centerX, baseline + 22);
    });

    canvas.setAttribute('aria-label', `Gráfico de barras. Arrecadado: ${formatCurrency(totals.raised)}. Despesas pagas: ${formatCurrency(totals.paid)}. Saldo disponível: ${formatCurrency(totals.balance)}.`);
    const legend = $('comparisonLegend');
    if (legend) {
      legend.innerHTML = [
        legendItem('swatch--income', 'Arrecadado', formatCurrency(totals.raised)),
        legendItem('swatch--expense', 'Despesas pagas', formatCurrency(totals.paid)),
        legendItem('swatch--none', 'Saldo', formatCurrency(totals.balance))
      ].join('');
    }
  }

  function renderPaymentChart(totals, colors) {
    const canvas = $('paymentMethodsChart');
    if (!canvas) return;
    const { ctx, width, height } = prepareCanvas(canvas);
    const palette = { PIX: [colors.income, 'swatch--income'], Dinheiro: [colors.cash, 'swatch--cash'] };
    const groups = groupByMethod(state.donations).map((group) => {
      const [color, swatch] = palette[group.label] || [colors.other, 'swatch--other'];
      return { ...group, color, swatch };
    });
    const total = groups.reduce((acc, group) => acc + group.cents, 0);
    const radius = Math.max(24, Math.min(width, height) / 2 - 8);
    const thickness = Math.max(14, radius * 0.3);
    const ringRadius = radius - thickness / 2;
    const cx = width / 2;
    const cy = height / 2;

    ctx.lineWidth = thickness;
    ctx.strokeStyle = colors.track;
    ctx.beginPath();
    ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const legend = $('methodsLegend');
    if (!total) {
      ctx.fillStyle = colors.muted;
      ctx.font = `500 13px ${FONT_SANS}`;
      ctx.fillText('Sem doações registradas', cx, cy);
      canvas.setAttribute('aria-label', 'Gráfico de formas de doação: nenhuma doação registrada.');
      if (legend) legend.innerHTML = '';
      return;
    }

    let start = -Math.PI / 2;
    groups.filter((group) => group.cents > 0).forEach((group) => {
      const angle = (group.cents / total) * Math.PI * 2;
      ctx.strokeStyle = group.color;
      ctx.beginPath();
      ctx.arc(cx, cy, ringRadius, start, start + angle);
      ctx.stroke();
      start += angle;
    });

    ctx.fillStyle = colors.label;
    ctx.font = `600 15px ${FONT_MONO}`;
    ctx.fillText(formatCurrency(total), cx, cy - 9);
    ctx.fillStyle = colors.muted;
    ctx.font = `500 12px ${FONT_SANS}`;
    ctx.fillText(plural(totals.donationCount, 'doação', 'doações'), cx, cy + 12);

    const visible = groups.filter((group) => group.cents > 0 || group.label !== 'Outras formas');
    const summary = visible.map((group) => `${group.label}: ${percentShortFormatter.format(group.cents / total)}, ${formatCurrency(group.cents)}`);
    canvas.setAttribute('aria-label', `Gráfico de rosca das formas de doação. ${summary.join('. ')}.`);
    if (legend) {
      legend.innerHTML = visible
        .map((group) => legendItem(group.swatch, group.label, percentShortFormatter.format(group.cents / total), formatCurrency(group.cents)))
        .join('');
    }
  }

  function renderCharts() {
    if (!state.loadedOnce || typeof document === 'undefined') return;
    try {
      const totals = computeTotals();
      const colors = readChartColors();
      renderComparisonChart(totals, colors);
      renderPaymentChart(totals, colors);
    } catch (error) {
      console.error('[Portal] Não foi possível desenhar os gráficos:', error);
    }
  }

  function atualizarDashboard() {
    syncOptions('donationFilterPayment', state.donations.map((d) => d.paymentMethod));
    syncOptions('expenseFilterCategory', state.expenses.map((e) => e.category));
    renderSummary(computeTotals());
    const updatedLabel = state.updatedText || 'não informada';
    document.querySelectorAll('[data-updated]').forEach((element) => {
      element.textContent = updatedLabel;
    });
    renderDonations();
    renderExpenses();
    renderPhases();
    renderCharts();
  }

  /* ----- Carregamento dos dados ----- */

  async function fetchText(path) {
    const url = new URL(path, document.baseURI);
    url.searchParams.set('t', String(Date.now())); // evita exibir uma versão antiga guardada em cache
    const response = await fetch(url.href, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status} ao ler ${path}`);
    return response.text();
  }

  function setStatus(kind, text) {
    const status = $('updateStatus');
    if (status) {
      status.classList.toggle('is-loading', kind === 'loading');
      status.classList.toggle('is-error', kind === 'error');
    }
    setText('lastUpdateText', text);
  }

  function setLoading(isLoading) {
    state.loading = isLoading;
    const button = $('btnFetchCSV');
    if (button) {
      button.classList.toggle('is-loading', isLoading);
      button.setAttribute('aria-disabled', String(isLoading));
    }
    const main = $('conteudo');
    if (main) main.setAttribute('aria-busy', String(isLoading));
  }

  function showAlert(type, title, message) {
    const box = $('alertBox');
    if (!box) return;
    box.classList.toggle('alert--warning', type === 'warning');
    setText('alertTitle', title);
    setText('alertMessage', message);
    box.hidden = false;
  }

  function hideAlert() {
    const box = $('alertBox');
    if (box) box.hidden = true;
  }

  async function loadCSVData(options) {
    if (state.loading) return;
    const manual = Boolean(options && options.manual);
    setLoading(true);
    setStatus('loading', 'Carregando dados…');

    const keys = ['donations', 'expenses', 'phases', 'updated'];
    const results = await Promise.allSettled(keys.map((key) => fetchText(CONFIG.paths[key])));
    const parsers = { donations: parseDonations, expenses: parseExpenses, phases: parsePhases };
    const labels = { donations: 'doações', expenses: 'despesas', phases: 'etapas da obra' };
    const failed = [];

    Object.keys(parsers).forEach((key) => {
      const result = results[keys.indexOf(key)];
      if (result.status === 'fulfilled') {
        try {
          state[key] = parsers[key](result.value);
          return;
        } catch (error) {
          console.error(`[Portal] Erro ao interpretar ${CONFIG.paths[key]}:`, error);
        }
      } else {
        console.error(`[Portal] Falha ao carregar ${CONFIG.paths[key]}:`, result.reason);
      }
      failed.push(labels[key]);
    });

    const updated = results[keys.indexOf('updated')];
    if (updated.status === 'fulfilled') state.updatedText = updated.value.trim() || null;

    state.loadedOnce = true;
    setLoading(false);
    try {
      atualizarDashboard();
    } catch (error) {
      console.error('[Portal] Erro ao exibir os dados:', error);
    }

    const updatedLabel = state.updatedText ? `Dados atualizados em ${state.updatedText}` : 'Data da última atualização não informada';
    if (failed.length === Object.keys(parsers).length) {
      setStatus('error', 'Dados indisponíveis no momento');
      showAlert('error', 'Não foi possível carregar os dados', window.location.protocol === 'file:'
        ? 'O navegador bloqueia a leitura das planilhas quando a página é aberta direto do computador. Publique o site ou use um servidor local, como explica o README.'
        : 'Verifique sua conexão com a internet e tente novamente. Se o problema continuar, avise pelo WhatsApp.');
    } else if (failed.length) {
      setStatus('ok', updatedLabel);
      showAlert('warning', 'Algumas informações não foram carregadas', `Não foi possível carregar: ${failed.join(', ')}. As demais informações estão atualizadas.`);
    } else {
      hideAlert();
      setStatus('ok', updatedLabel);
      if (manual) announce('Dados recarregados.');
    }
  }

  /* ----- Exportação ----- */

  function downloadFile(content, fileName, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function exportDonationsCSV() {
    downloadFile(donationsToCSV(), 'doacoes.csv', 'text/csv;charset=utf-8');
    announce('Planilha de doações gerada.');
  }

  function exportExpensesCSV() {
    downloadFile(expensesToCSV(), 'despesas.csv', 'text/csv;charset=utf-8');
    announce('Planilha de despesas gerada.');
  }

  /* ----- Tema, menu, cópia da chave Pix e controles ----- */

  function onMediaChange(query, handler) {
    if (!window.matchMedia) return;
    const media = window.matchMedia(query);
    if (typeof media.addEventListener === 'function') media.addEventListener('change', handler);
    else if (typeof media.addListener === 'function') media.addListener(handler);
  }

  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function storedTheme() {
    try {
      const value = window.localStorage.getItem(CONFIG.themeStorageKey);
      return value === 'light' || value === 'dark' ? value : null;
    } catch (error) {
      return null;
    }
  }

  function syncThemeUI() {
    const theme = currentTheme();
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute('content', CONFIG.themeColors[theme]));
    const button = $('themeToggle');
    if (!button) return;
    const label = theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro';
    button.setAttribute('aria-label', label);
    button.setAttribute('title', label);
    setIcon(button, theme === 'dark' ? 'sun' : 'moon');
  }

  function applyTheme(theme, persist) {
    document.documentElement.setAttribute('data-theme', theme);
    if (persist) {
      try {
        window.localStorage.setItem(CONFIG.themeStorageKey, theme);
      } catch (error) {
        /* armazenamento indisponível: o tema vale apenas nesta visita */
      }
    }
    syncThemeUI();
    renderCharts();
  }

  function setupTheme() {
    syncThemeUI();
    const button = $('themeToggle');
    if (button) button.addEventListener('click', () => applyTheme(currentTheme() === 'dark' ? 'light' : 'dark', true));
    onMediaChange('(prefers-color-scheme: dark)', (event) => {
      if (!storedTheme()) applyTheme(event.matches ? 'dark' : 'light', false);
    });
  }

  function setupMenu() {
    const toggle = $('navToggle');
    const nav = $('siteNav');
    if (!toggle || !nav) return;
    const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
    const setOpen = (open) => {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
      setIcon(toggle, open ? 'close' : 'menu');
    };
    toggle.addEventListener('click', () => {
      const open = !isOpen();
      setOpen(open);
      if (open) {
        const firstLink = nav.querySelector('a');
        if (firstLink) firstLink.focus();
      }
    });
    nav.addEventListener('click', (event) => {
      if (event.target.closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isOpen()) {
        setOpen(false);
        toggle.focus();
      }
    });
    document.addEventListener('click', (event) => {
      if (isOpen() && !nav.contains(event.target) && !toggle.contains(event.target)) setOpen(false);
    });
    onMediaChange('(min-width: 64rem)', (event) => {
      if (event.matches) setOpen(false);
    });
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (error) {
        /* tenta o método alternativo abaixo */
      }
    }
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.className = 'clipboard-helper';
    document.body.appendChild(helper);
    helper.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch (error) {
      copied = false;
    }
    helper.remove();
    return copied;
  }

  function setupCopyButtons() {
    document.querySelectorAll('[data-copy]').forEach((button) => {
      const label = button.querySelector('[data-copy-text]');
      const originalLabel = label ? label.textContent : '';
      let timer = 0;
      button.addEventListener('click', async () => {
        const copied = await copyText(button.dataset.copy);
        if (label) label.textContent = copied ? 'Chave copiada' : 'Copie manualmente';
        button.classList.toggle('is-copied', copied);
        setIcon(button, copied ? 'check' : 'copy');
        announce(copied
          ? `Chave Pix copiada: ${button.dataset.copyAnnounce || button.dataset.copy}.`
          : 'Não foi possível copiar automaticamente. Selecione o número da chave e copie manualmente.');
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          if (label) label.textContent = originalLabel;
          button.classList.remove('is-copied');
          setIcon(button, 'copy');
        }, 2500);
      });
    });
  }

  function bindControls() {
    const on = (id, type, handler) => {
      const element = $(id);
      if (element) element.addEventListener(type, handler);
    };
    const filterChanged = (kind, render) => () => {
      state.limits[kind] = PAGE_SIZE;
      render();
    };
    on('donationSearch', 'input', filterChanged('donations', renderDonations));
    on('donationFilterPayment', 'change', filterChanged('donations', renderDonations));
    on('donationSort', 'change', filterChanged('donations', renderDonations));
    on('expenseSearch', 'input', filterChanged('expenses', renderExpenses));
    on('expenseFilterCategory', 'change', filterChanged('expenses', renderExpenses));
    on('expenseFilterStatus', 'change', filterChanged('expenses', renderExpenses));
    on('btnMoreDonations', 'click', () => {
      state.limits.donations += PAGE_SIZE;
      renderDonations();
    });
    on('btnMoreExpenses', 'click', () => {
      state.limits.expenses += PAGE_SIZE;
      renderExpenses();
    });
    on('phaseSearch', 'input', () => renderPhases());
    on('btnExportDonations', 'click', () => exportDonationsCSV());
    on('btnExportExpenses', 'click', () => exportExpensesCSV());
    on('btnFetchCSV', 'click', () => loadCSVData({ manual: true }));
    on('alertRetry', 'click', () => loadCSVData({ manual: true }));
    on('alertClose', 'click', () => hideAlert());
  }

  let resizeFrame = 0;
  let lastWidth = 0;
  function onResize() {
    window.cancelAnimationFrame(resizeFrame);
    resizeFrame = window.requestAnimationFrame(() => {
      const width = document.documentElement.clientWidth;
      if (width !== lastWidth) {
        lastWidth = width;
        renderCharts();
      }
    });
  }

  /** As tabelas viram cartões no celular (display: block); estes papéis mantêm a semântica de tabela nos leitores de tela. */
  function restoreTableSemantics() {
    document.querySelectorAll('.data-table').forEach((table) => {
      table.setAttribute('role', 'table');
      table.querySelectorAll('thead, tbody').forEach((group) => group.setAttribute('role', 'rowgroup'));
      table.querySelectorAll('thead tr').forEach((row) => row.setAttribute('role', 'row'));
      table.querySelectorAll('th').forEach((cell) => cell.setAttribute('role', 'columnheader'));
    });
  }

  /** Na impressão, todas as linhas aparecem; depois volta ao limite normal. */
  function expandAll(expand) {
    state.limits.donations = expand ? Infinity : PAGE_SIZE;
    state.limits.expenses = expand ? Infinity : PAGE_SIZE;
    renderDonations();
    renderExpenses();
  }

  function init() {
    setText('footerSystemDate', String(new Date().getFullYear()));
    restoreTableSemantics();
    setupTheme();
    setupMenu();
    setupCopyButtons();
    bindControls();
    lastWidth = document.documentElement.clientWidth;
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('beforeprint', () => expandAll(true));
    window.addEventListener('afterprint', () => expandAll(false));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(renderCharts).catch(() => {});
    loadCSVData();
  }

  return {
    version: CONFIG.version,
    init,
    loadCSVData,
    renderDonations,
    renderExpenses,
    renderPhases,
    exportDonationsCSV,
    exportExpensesCSV,
    hideAlert,
    _test: {
      escapeHTML,
      normalize,
      toCents,
      centsToDecimal,
      parseCSV,
      parseDate,
      formatDateTime,
      compareDates,
      normalizeStatus,
      normalizeMethod,
      canonicalCategory,
      parseDonations,
      parseExpenses,
      parsePhases,
      computeTotals,
      groupByMethod,
      toCSV,
      donationsToCSV,
      expensesToCSV,
      formatCurrency
    }
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = PortalApp; // permite rodar os testes com: node --test tests/portal.test.js
} else if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', PortalApp.init);
  else PortalApp.init();
}
