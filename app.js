// Convertitore PLN <-> EUR
const API = 'https://api.frankfurter.dev/v2/rate/EUR/PLN'; // risposta: {date, base, quote, rate}
const $ = id => document.getElementById(id);

// Lettura e scrittura locale protette: se non disponibili l'app funziona comunque
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

let amount = '';                       // importo digitato, con la virgola
let plnToEur = true;                   // direzione della conversione
let data = load('rate');               // {rate: PLN per 1 EUR, date, manual}
$('fee').value = load('fee') || '';

const money = n => n.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const number = s => parseFloat(String(s).replace(',', '.')) || 0;
const itDate = d => d.split('-').reverse().join('/');

function render() {
  const src = plnToEur ? 'PLN' : 'EUR';
  const dst = plnToEur ? 'EUR' : 'PLN';
  $('fromLabel').textContent = 'Importo in ' + (plnToEur ? 'złoty (PLN)' : 'euro (EUR)');
  $('toLabel').textContent = 'Valore in ' + (plnToEur ? 'euro (EUR)' : 'złoty (PLN)');
  const [intPart, decPart] = amount.split(',');
  const shown = Number(intPart || 0).toLocaleString('it-IT') + (decPart !== undefined ? ',' + decPart : '');
  $('from').textContent = shown + ' ' + src;

  if (!data) { $('to').textContent = '?'; $('feeInfo').textContent = 'Serve il cambio: collegati a internet o inseriscilo a mano'; return; }

  const base = plnToEur ? number(amount) / data.rate : number(amount) * data.rate;
  const fee = Math.max(0, number($('fee').value));
  // La commissione aumenta sempre il costo. PLN->EUR: euro addebitati.
  // EUR->PLN: gli euro digitati includono la commissione, quindi si ottengono meno złoty.
  const total = plnToEur ? base * (1 + fee / 100) : base / (1 + fee / 100);
  $('to').textContent = money(total) + ' ' + dst;
  $('feeInfo').textContent = fee ? 'Senza commissione: ' + money(base) + ' ' + dst : '';
  $('status').textContent = '1 EUR = ' + data.rate.toLocaleString('it-IT', { maximumFractionDigits: 4 }) + ' PLN, ' +
    (data.manual ? 'inserito a mano' : 'cambio del ' + itDate(data.date));
}

async function update(userAsked) {
  try {
    const r = await fetch(API, { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    if (!(j.rate > 0) || !j.date) throw new Error('risposta non valida');
    data = { rate: j.rate, date: j.date };
    save('rate', data);
    render();
  } catch {
    render();
    if (userAsked) alert('Aggiornamento non riuscito. Controlla la connessione.');
  }
}

function press(key) {
  if (key === 'clear') amount = '';
  else if (key === 'back') amount = amount.slice(0, -1);
  else if (key === ',') { if (!amount.includes(',')) amount = (amount || '0') + ','; }
  else {
    const [i, d] = amount.split(',');
    if (d !== undefined) { if (d.length < 2) amount += key; }
    else if (i.length < 9) amount = amount === '0' ? key : amount + key;
  }
  render();
}

$('keys').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b) press(b.dataset.key || b.textContent);
});
$('swap').addEventListener('click', () => { plnToEur = !plnToEur; render(); });
$('fee').addEventListener('input', () => { save('fee', $('fee').value); render(); });
$('refresh').addEventListener('click', () => update(true));
$('manual').addEventListener('click', () => {
  const s = prompt('Quanti PLN vale 1 EUR?', data ? String(data.rate).replace('.', ',') : '');
  if (s === null) return;
  const v = number(s);
  if (v <= 0) return alert('Valore non valido');
  data = { rate: v, manual: true };
  save('rate', data);
  render();
});

// All'avvio e al ritorno della connessione aggiorna, senza sovrascrivere un cambio manuale
const auto = () => { if (!data || !data.manual) update(false); };
window.addEventListener('online', auto);
document.addEventListener('visibilitychange', () => { if (!document.hidden) auto(); });
render();
auto();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
