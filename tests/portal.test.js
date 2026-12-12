/*
 * Testes do Portal da Transparência Solidária.
 * Usam apenas o executor nativo do Node.js (versão 18 ou superior), sem dependências:
 *   node --test tests/portal.test.js
 */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { _test: t } = require('../assets/js/portal.js');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const plain = (text) => text.replace(/\u00a0/g, ' ');

test('toCents converte os formatos das planilhas sem erro de arredondamento', () => {
  assert.equal(t.toCents('500.00'), 50000);
  assert.equal(t.toCents('0.01'), 1);
  assert.equal(t.toCents('50,00'), 5000);
  assert.equal(t.toCents('1.234,56'), 123456);
  assert.equal(t.toCents('R$ 1.234,56'), 123456);
  assert.equal(t.toCents('1.234.567'), 123456700);
  assert.equal(t.toCents('0.285'), 29);
  assert.equal(t.toCents(''), 0);
  assert.equal(t.toCents('abc'), 0);
  assert.equal(t.toCents(12.5), 1250);
  assert.equal(t.centsToDecimal(305500), '3055.00');
  assert.equal(t.centsToDecimal(1), '0.01');
});

test('parseCSV lê ponto e vírgula, BOM, aspas e apóstrofos', () => {
  const rows = t.parseCSV('\uFEFFdescricao;valor\r\nCaixa d\'água 1000 L;450.00\r\n"Tinta; galão ""premium""";99,90\r\n\r\n');
  assert.deepEqual(rows, [
    ['descricao', 'valor'],
    ["Caixa d'água 1000 L", '450.00'],
    ['Tinta; galão "premium"', '99,90']
  ]);
});

test('parseCSV aceita vírgula como separador e quebra de linha dentro de aspas', () => {
  assert.deepEqual(t.parseCSV('a,b\n"linha 1\nlinha 2",2\n'), [['a', 'b'], ['linha 1\nlinha 2', '2']]);
});

test('normalizeStatus nunca conta status desconhecido como pago', () => {
  assert.equal(t.normalizeStatus('Pago'), 'Pago');
  assert.equal(t.normalizeStatus(' PAGA '), 'Pago');
  assert.equal(t.normalizeStatus(''), 'Pago'); // regra da versão 1 mantida
  assert.equal(t.normalizeStatus('Pendente'), 'Pendente');
  assert.equal(t.normalizeStatus('A pagar'), 'Pendente');
  assert.equal(t.normalizeStatus('Pgo'), 'Pendente');
});

test('normalizeMethod mantém PIX e Dinheiro e não rotula outras formas como PIX', () => {
  assert.equal(t.normalizeMethod('PIX'), 'PIX');
  assert.equal(t.normalizeMethod(''), 'PIX'); // regra da versão 1 mantida
  assert.equal(t.normalizeMethod('DINHEIRO'), 'Dinheiro');
  assert.equal(t.normalizeMethod('espécie'), 'Dinheiro');
  assert.equal(t.normalizeMethod('Transferência'), 'Transferência');
});

test('canonicalCategory agrupa variações de escrita da mesma categoria', () => {
  assert.equal(t.canonicalCategory('mão de obra'), 'Mão de Obra');
  assert.equal(t.canonicalCategory('SERVICOS'), 'Serviços');
  assert.equal(t.canonicalCategory(''), 'Outros');
  assert.equal(t.canonicalCategory('Transporte'), 'Transporte');
});

test('parseDate entende ISO local e dd/mm/aaaa e rejeita datas impossíveis', () => {
  const parsed = t.parseDate('2026-10-06T09:41');
  assert.equal(parsed.hasTime, true);
  assert.equal(parsed.date.getHours(), 9);
  assert.equal(t.formatDateTime('2026-10-06T09:41'), '06/10/2026 09:41');
  assert.equal(t.formatDateTime('18/10/2026'), '18/10/2026');
  assert.equal(t.parseDate('31/02/2026'), null);
  assert.equal(t.formatDateTime(''), 'Data não informada');
  assert.ok(t.compareDates('', '2026-10-06') > 0, 'registros sem data vão para o fim');
});

test('escapeHTML neutraliza HTML vindo das planilhas', () => {
  assert.equal(t.escapeHTML('<img src=x onerror="alert(1)">'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  assert.equal(t.escapeHTML("d'água & cia"), 'd&#39;água &amp; cia');
});

test('toCSV gera UTF-8 com BOM, ponto e vírgula e proteção contra fórmulas', () => {
  const csv = t.toCSV(['a', 'b'], [['=SOMA(1;2)', 'texto "com" aspas']]);
  assert.ok(csv.startsWith('\uFEFFa;b\r\n'));
  assert.ok(csv.includes('"\'=SOMA(1;2)"'));
  assert.ok(csv.includes('"texto ""com"" aspas"'));
});

test('bugs da auditoria: apóstrofo não some e "A pagar" não conta como pago', () => {
  const csv = '\uFEFFdescricao;categoria;valor;status;data_hora;comprovante\r\n'
    + "Caixa d'água 1000 L;Materiais;450.00;Pago;2026-11-01T10:00;\r\n"
    + 'Areia média;Materiais;100.00;A pagar;2026-11-02T10:00;\r\n';
  const expenses = t.parseExpenses(csv);
  assert.equal(expenses.length, 2);
  const totals = t.computeTotals({ donations: [], expenses, phases: [] });
  assert.equal(totals.paid, 45000);
  assert.equal(totals.pending, 10000);
});

test('a planilha exportada pelo portal volta a ser lida sem perdas', () => {
  const donations = t.parseDonations(read('dados/doacoes.csv'));
  assert.deepEqual(t.parseDonations(t.donationsToCSV(donations)), donations);
  const expenses = t.parseExpenses(read('dados/despesas.csv'));
  assert.deepEqual(t.parseExpenses(t.expensesToCSV(expenses)), expenses);
});

test('totais das planilhas publicadas são idênticos aos da versão 1 (regressão)', () => {
  const data = {
    donations: t.parseDonations(read('dados/doacoes.csv')),
    expenses: t.parseExpenses(read('dados/despesas.csv')),
    phases: t.parsePhases(read('dados/fases.csv'))
  };
  const totals = t.computeTotals(data);
  assert.equal(totals.donationCount, 27);
  assert.equal(plain(t.formatCurrency(totals.raised)), 'R$ 3.055,00');
  assert.equal(plain(t.formatCurrency(totals.paid)), 'R$ 0,01');
  assert.equal(plain(t.formatCurrency(totals.balance)), 'R$ 3.054,99');
  assert.equal(plain(t.formatCurrency(totals.pending)), 'R$ 0,00');
  assert.equal(plain(t.formatCurrency(totals.average)), 'R$ 113,15');
  assert.equal(data.phases.length, 1);
});
