// Zdrowie: treningi, waga, wyniki badań. Dane w telefonie (działa bez zasięgu) i na koncie Supabase, każdy widzi tylko swoje.
const WERSJA = 'v8';
const START = '2027-01-01'; // od tego dnia liczą się treningi w miesiącu (Rafał 26.12.2026)
const KLUCZ = 'zdrowie-dom';
const PARTIE = ['Nogi i pośladki', 'Klatka', 'Plecy', 'Barki', 'Ręce', 'Brzuch', 'Kardio', 'Inne'];
// [id, nazwa, partia, typ]; typ: sila = kg i powtórzenia, czas = minuty i km. ID są stałe, nie zmieniać.
const WBUDOWANE = [
  ['przysiad', 'Przysiad ze sztangą', 0], ['suwnica', 'Wypychanie nóg na suwnicy', 0], ['prostowanie-nog', 'Prostowanie nóg na maszynie', 0],
  ['uginanie-nog', 'Uginanie nóg na maszynie', 0], ['wykroki', 'Wykroki', 0], ['hip-thrust', 'Unoszenie bioder (hip thrust)', 0],
  ['rdl', 'Martwy ciąg na prostych nogach', 0], ['lydki', 'Wspięcia na palce', 0], ['przywodziciele', 'Przywodziciele na maszynie', 0], ['odwodziciele', 'Odwodziciele na maszynie', 0],
  ['wyciskanie', 'Wyciskanie sztangi na ławce', 1], ['wyciskanie-hantli', 'Wyciskanie hantli na ławce', 1], ['wyciskanie-maszyna', 'Wyciskanie na maszynie, klatka', 1],
  ['rozpietki', 'Rozpiętki', 1], ['pompki', 'Pompki', 1],
  ['martwy-ciag', 'Martwy ciąg', 2], ['sciaganie', 'Ściąganie drążka do klatki', 2], ['wioslowanie-wyciag', 'Przyciąganie wyciągu siedząc', 2],
  ['wioslowanie', 'Wiosłowanie hantlem', 2], ['podciaganie', 'Podciąganie na drążku', 2],
  ['barki-wyciskanie', 'Wyciskanie hantli nad głowę', 3], ['barki-boki', 'Unoszenie hantli bokiem', 3], ['barki-tyl', 'Odwrotne rozpiętki', 3],
  ['biceps', 'Uginanie ramion z hantlami', 4], ['biceps-sztanga', 'Uginanie ramion ze sztangą', 4], ['triceps', 'Prostowanie ramion na wyciągu', 4], ['dipy', 'Pompki na poręczach', 4],
  ['brzuszki', 'Brzuszki', 5], ['nogi-zwis', 'Unoszenie nóg w zwisie', 5], ['plank', 'Deska (plank)', 5, 'czas'],
  ['bieznia', 'Bieżnia', 6, 'czas'], ['rower', 'Rower stacjonarny', 6, 'czas'], ['orbitrek', 'Orbitrek', 6, 'czas'], ['wioslarz', 'Wioślarz', 6, 'czas'], ['schody', 'Schody', 6, 'czas'],
].map(([id, nazwa, p, typ]) => ({ id, nazwa, partia: PARTIE[p], typ: typ || 'sila' }));
const NA_START = ['bieznia', 'suwnica', 'wyciskanie-maszyna', 'sciaganie', 'barki-wyciskanie', 'brzuszki'];

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const iso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const zIso = s => { const [r, m, d] = s.split('-').map(Number); return new Date(r, m - 1, d, 12); };
const dzienTxt = s => zIso(s).toLocaleDateString('pl-PL', { weekday: 'short', day: 'numeric', month: 'short', ...(s.slice(0, 4) !== iso().slice(0, 4) && { year: 'numeric' }) });
const liczba = t => { const s = String(t).trim().replace(',', '.'); if (!s) return null; const n = Number(s); return Number.isFinite(n) && n >= 0 && n < 10000 ? Math.round(n * 100) / 100 : null; };
const pl = n => n == null ? '' : Number(n).toLocaleString('pl-PL', { maximumFractionDigits: 3, useGrouping: false });
const odm = (n, a, b, c) => n === 1 ? a : (n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14)) ? b : c;
const treningow = n => `${n} ${odm(n, 'trening', 'treningi', 'treningów')}`;

// ---------- dane ----------
const PUSTA = () => ({ v: 1, aktywna: null, osoby: [], cwiczenia: [], treningi: [], wagi: [], badania: [], usuniete: [], przerwa: 90, konto: null, wyslane: {}, od: null, widziane: 0, fotoUsun: [], doPowiadom: [], powOsoba: null });
let db = PUSTA(), zepsute = false;
try { const s = localStorage.getItem(KLUCZ); if (s) db = { ...PUSTA(), ...JSON.parse(s) }; }
catch (e) { zepsute = true; }
function zapisz() { zapiszTu(); planujSync(); }
function zapiszTu() {
  if (zepsute) return;
  try { localStorage.setItem(KLUCZ, JSON.stringify(db)); }
  catch (e) { toast('Nie udało się zapisać. Zrób kopię danych w ustawieniach.'); }
}
const osoba = () => db.osoby.find(o => o.id === db.aktywna);
const wszystkieCw = () => [...WBUDOWANE, ...db.cwiczenia];
const cw = id => wszystkieCw().find(c => c.id === id) || { id, nazwa: 'Usunięte ćwiczenie', partia: 'Inne', typ: 'sila' };
const moje = () => db.treningi.filter(t => t.osoba === db.aktywna && t.koniec).sort((a, b) => b.data.localeCompare(a.data) || b.start - a.start);
const trwajacy = () => db.treningi.find(t => t.osoba === db.aktywna && !t.koniec);
const wagi = () => db.wagi.filter(w => w.osoba === db.aktywna).sort((a, b) => a.data.localeCompare(b.data));
const usun = (lista, id) => { db[lista] = db[lista].filter(x => x.id !== id); db.usuniete.push(id); };
const historia = (id, poza) => moje().filter(t => t.id !== poza).flatMap(t => { const p = t.poz.filter(p => p.cw === id).flatMap(p => p.serie.filter(s => s.ok)); return p.length ? [{ data: t.data, serie: p }] : []; });
const seriaTxt = (s, typ) => typ === 'czas' ? `${pl(s.a)} min${s.b ? `, ${pl(s.b)} km` : ''}` : s.a ? `${pl(s.a)} kg × ${pl(s.b)}` : `${pl(s.b)} powt.`;
const serieTxt = (ss, typ) => ss.map(s => seriaTxt(s, typ)).join(' · ');
// Miara postępu: czas = minuty razem, siła = największy ciężar, a bez ciężaru najwięcej powtórzeń
function miara(id) {
  const h = historia(id), typ = cw(id).typ;
  if (typ === 'czas') return { jedn: 'min', nazwa: 'Minuty na treningu', pkt: h.map(x => ({ data: x.data, y: x.serie.reduce((a, s) => a + (s.a || 0), 0) })).reverse() };
  const kg = h.some(x => x.serie.some(s => s.a > 0));
  return { jedn: kg ? 'kg' : 'powt.', nazwa: kg ? 'Największy ciężar na treningu' : 'Najwięcej powtórzeń w serii', pkt: h.map(x => ({ data: x.data, y: Math.max(...x.serie.map(s => (kg ? s.a : s.b) || 0)) })).reverse() };
}

// ---------- stan ekranu ----------
let tab = 'trening', edycja = null, miesiac = (iso() < START ? START : iso()).slice(0, 7), szukaj = '', cel = null;
let toastT;
function toast(t) { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => e.hidden = true, 3000); }
let powrot = null;
function arkusz(tytul, html) {
  if ($('#arkusz').hidden) powrot = document.activeElement;
  $('#ark-tytul').textContent = tytul; $('#ark-tresc').innerHTML = html;
  $('#tlo').hidden = $('#arkusz').hidden = false; $('#arkusz').scrollTop = 0;
  $('#arkusz [data-a=zamknij]').focus({ preventScroll: true });
}
function zamknij() { $('#tlo').hidden = $('#arkusz').hidden = true; if (czekaRys) setTimeout(() => { if (czekaRys) odswiez(); }, 0); if (powrot && powrot.isConnected) powrot.focus({ preventScroll: true }); }

function rysuj() {
  const o = db.konto && osoba();
  $('#tabs').hidden = $('#btn-osoba').hidden = $('#btn-ust').hidden = !o;
  if (zepsute) { $('#ekran').innerHTML = '<div class="karta"><h3>Nie mogę odczytać zapisanych danych</h3><p>Niczego nie nadpisuję. Zamknij aplikację i otwórz ją ponownie. Jeśli to nie pomoże, potrzebna będzie ostatnia kopia.</p></div>'; return; }
  if (!db.konto) { $('#ekran').innerHTML = `<div class="karta"><h2>Zaloguj się</h2><p>Ten sam e-mail i hasło co w Zadaniach RM. Tylko Ty widzisz te dane, biuro nie ma do nich dostępu.</p>${formLogin()}</div>`; return; }
  if (!o) { $('#ekran').innerHTML = powitanie(); return; }
  $('#btn-osoba').textContent = o.imie;
  document.querySelectorAll('nav button').forEach(b => { const on = b.dataset.tab === tab; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  $('#ekran').innerHTML = { trening: eTrening, miesiac: eMiesiac, cwiczenia: eCwiczenia, waga: eWaga, badania: eBadania }[tab]();
  if (sync.login) $('#ekran').insertAdjacentHTML('afterbegin', '<div class="karta"><h3>Logowanie wygasło</h3><div class="maly">Zapisy zostają w telefonie. Zaloguj się, żeby trafiły też na konto.</div><button class="btn" data-a="login">Zaloguj się</button></div>');
  ekranWlaczony();
}
const formLogin = () => `<form data-f="login"><label>E-mail <input type="email" name="email" autocomplete="username" autocapitalize="off" required></label><label>Hasło <input type="password" name="haslo" autocomplete="current-password" required></label><button class="btn gl">Zaloguj</button><div class="stan poza" role="alert" id="login-blad"></div></form>`;
const powitanie = () => `<div class="karta"><h2>Dziennik zdrowia</h2>
  <p>Treningi, waga i wyniki badań w jednym miejscu. Zapisują się na Twoim koncie i działają też bez zasięgu.</p>
  <form data-f="osoba"><label>Imię <input name="imie" maxlength="20" required autocomplete="off"></label>
  <label>Ile treningów w miesiącu? <input name="cel" inputmode="numeric" value="12" required></label>
  <button class="btn gl">Zaczynamy</button></form>
  <button class="btn" data-a="wczytaj">Mam plik kopii</button></div>`;

function eTrening() {
  const t = biezacy();
  if (t) return edytor(t);
  const lista = moje(), przed = Math.round((zIso(START) - zIso(iso())) / 864e5), m = lista.filter(x => x.data >= START && x.data.startsWith(iso().slice(0, 7))).length, c = osoba().cel;
  return `<div class="karta">${przed > 0 ? `<div class="maly">Start 1 stycznia 2027</div><div class="duza">${przed} <small>${przed === 1 ? 'dzień' : 'dni'} do startu, cel: ${c} w miesiącu</small></div>
    <div class="maly">Wagę i badania możesz wpisywać już teraz. Trening też, ale nie liczy się do miesiąca.</div>` : `<div class="maly">W tym miesiącu</div>
    <div class="duza">${m} <small>z ${c} ${odm(c, 'treningu', 'treningów', 'treningów')}</small></div>
    <div class="pasek"><div style="width:${Math.min(100, m / c * 100)}%"></div></div>
    <div class="maly">${lista[0] ? `Ostatni: ${dzienTxt(lista[0].data)}` : 'Pierwszy trening jeszcze przed Tobą.'}</div>`}
    <button class="btn gl" data-a="start">Zacznij trening</button>
    ${lista.length ? '' : '<button class="btn" data-a="start-zestaw">Zacznij z gotową listą na całe ciało</button>'}</div>
    ${tablica()}
    ${lista.length ? `<div class="karta"><h3>Powtórz trening</h3>${lista.slice(0, 5).map(x => `<button class="poz" data-a="powtorz" data-id="${x.id}"><span>${esc(opis(x))}<span class="maly">${dzienTxt(x.data)}</span></span><span class="prawo">↻</span></button>`).join('')}</div>` : ''}`;
}
const opis = t => { const p = [...new Set(t.poz.map(p => cw(p.cw).partia))]; return p.join(', ') || 'Trening'; };

function edytor(t) {
  const stary = !!t.koniec;
  return `<div class="karta"><div class="wiersz"><h2>${stary ? 'Poprawiasz trening' : 'Trening trwa'}</h2>${stary ? '' : '<button class="link" data-a="porzuc">Porzuć</button>'}</div>
    <label>Data <input type="date" data-pole="data" value="${t.data}" max="${iso()}"></label></div>
    ${t.poz.map((p, i) => kartaCw(t, p, i)).join('')}
    <button class="btn" data-a="wybierz">+ Dodaj ćwiczenie</button>
    <button class="btn gl" data-a="${stary ? 'zapisz-edycje' : 'zakoncz'}">${stary ? 'Zapisz zmiany' : 'Zakończ trening'}</button>`;
}
function kartaCw(t, p, i) {
  const c = cw(p.cw), ost = historia(p.cw, t.id).find(h => h.data <= t.data), cz = c.typ === 'czas';
  return `<div class="karta"><div class="wiersz"><h3>${esc(c.nazwa)}</h3><button class="link" data-a="usun-cw" data-i="${i}" aria-label="Usuń ${esc(c.nazwa)}">Usuń</button></div>
    <div class="maly">${ost ? `Ostatnio (${dzienTxt(ost.data)}): ${serieTxt(ost.serie, c.typ)}` : 'Pierwszy raz w dzienniku'}</div>
    <div class="seria nagl"><span></span><span class="nr">${cz ? 'minuty' : 'kg'}</span><span class="nr">${cz ? 'km' : 'powtórzenia'}</span><span class="nr">zrobione</span><span></span></div>
    ${p.serie.map((s, j) => `<div class="seria ${s.ok ? 'zrob' : ''}"><span class="nr">${j + 1}</span>
      <input inputmode="decimal" maxlength="7" data-s="a" data-i="${i}" data-j="${j}" value="${pl(s.a)}" aria-label="Seria ${j + 1}, ${cz ? 'minuty' : 'kilogramy'}">
      <input inputmode="${cz ? 'decimal' : 'numeric'}" maxlength="7" data-s="b" data-i="${i}" data-j="${j}" value="${pl(s.b)}" aria-label="Seria ${j + 1}, ${cz ? 'kilometry' : 'powtórzenia'}">
      <button class="ok" data-a="ok" data-i="${i}" data-j="${j}" aria-pressed="${!!s.ok}" aria-label="Seria ${j + 1} zrobiona">✓</button>
      <button class="x" data-a="usun-serie" data-i="${i}" data-j="${j}" aria-label="Usuń serię ${j + 1}">✕</button></div>`).join('')}
    <button class="link" data-a="seria" data-i="${i}">+ ${cz ? 'Kolejny odcinek' : 'Kolejna seria'}</button></div>`;
}

function eMiesiac() {
  const [r, m] = miesiac.split('-').map(Number), lista = moje().filter(t => t.data >= START), wM = lista.filter(t => t.data.startsWith(miesiac)), c = osoba().cel;
  const pierwszy = (new Date(r, m - 1, 1).getDay() + 6) % 7, ile = new Date(r, m, 0).getDate(), teraz = iso().slice(0, 7);
  let dni = '<span></span>'.repeat(pierwszy);
  for (let d = 1; d <= ile; d++) {
    const s = `${miesiac}-${String(d).padStart(2, '0')}`, byl = wM.some(t => t.data === s), k = `d${s === iso() ? ' dzis' : ''}`;
    dni += byl ? `<button class="${k} byl" data-a="dzien" data-d="${s}" aria-label="${d}, trening">${d}</button>` : `<span class="${k}">${d}</span>`;
  }
  const licz = {}; let serii = 0;
  wM.forEach(t => { new Set(t.poz.map(p => p.cw)).forEach(id => (licz[id] ??= { t: 0, s: 0 }).t++); t.poz.forEach(p => { licz[p.cw].s += p.serie.length; serii += p.serie.length; }); });
  const cwicz = Object.entries(licz).sort((a, b) => b[1].t - a[1].t || b[1].s - a[1].s);
  const slupki = [...Array(6)].map((_, i) => { const d = new Date(r, m - 6 + i, 1), k = iso(d).slice(0, 7); return { k, n: d.toLocaleDateString('pl-PL', { month: 'short' }), y: lista.filter(t => t.data.startsWith(k)).length }; }).filter(x => x.k >= START.slice(0, 7));
  return `<div class="karta"><div class="wiersz"><button class="link" data-a="mies" data-k="-1" aria-label="Poprzedni miesiąc" ${miesiac <= START.slice(0, 7) ? 'disabled style="opacity:.3"' : ''}>◀</button>
    <h2>${new Date(r, m - 1, 1).toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' })}</h2>
    <button class="link" data-a="mies" data-k="1" aria-label="Następny miesiąc" ${miesiac >= teraz ? 'disabled style="opacity:.3"' : ''}>▸</button></div>
    <div class="kal">${['pn', 'wt', 'śr', 'cz', 'pt', 'so', 'nd'].map(x => `<span class="dn">${x}</span>`).join('')}${dni}</div></div>
    <div class="karta"><div class="duza">${wM.length} <small>z ${c} ${odm(c, 'treningu', 'treningów', 'treningów')}</small></div>
    <div class="maly">${cwicz.length} ${odm(cwicz.length, 'różne ćwiczenie', 'różne ćwiczenia', 'różnych ćwiczeń')}, ${serii} ${odm(serii, 'seria', 'serie', 'serii')}</div></div>
    <div class="karta"><h3>Ćwiczenia w tym miesiącu</h3>${cwicz.map(([id, x]) => `<button class="poz" data-a="postep" data-id="${esc(id)}"><span>${esc(cw(id).nazwa)}</span><span class="prawo">${x.t} ${x.t === 1 ? 'raz' : 'razy'}<span class="maly">${x.s} ${odm(x.s, 'seria', 'serie', 'serii')}</span></span></button>`).join('') || '<div class="maly">W tym miesiącu nie ma jeszcze treningów.</div>'}</div>
    <div class="karta"><h3>Treningi w kolejnych miesiącach</h3>${wykSlupki(slupki)}</div>`;
}

function eCwiczenia() {
  const ile = {}; moje().forEach(t => new Set(t.poz.map(p => p.cw)).forEach(id => ile[id] = (ile[id] || 0) + 1));
  const robione = Object.keys(ile).sort((a, b) => ile[b] - ile[a]);
  return `<div class="karta"><h3>Twoje postępy</h3>${robione.map(id => { const m = miara(id), y = m.pkt.map(p => p.y); return `<button class="poz" data-a="postep" data-id="${esc(id)}"><span>${esc(cw(id).nazwa)}<span class="maly">${treningow(ile[id])}</span></span><span class="prawo">${pl(y.at(-1))} ${m.jedn}<span class="maly">rekord ${pl(Math.max(...y))}</span></span></button>`; }).join('') || '<div class="maly">Po pierwszym treningu zobaczysz tu swoje ćwiczenia, ciężary i rekordy.</div>'}</div>
    <button class="btn" data-a="nowe-cw">+ Dodaj własne ćwiczenie</button>
    ${db.cwiczenia.some(c => !c.ukryte) ? `<div class="karta" style="margin-top:12px"><h3>Własne ćwiczenia</h3>${db.cwiczenia.filter(c => !c.ukryte).map(c => `<div class="poz"><span>${esc(c.nazwa)}<span class="maly">${esc(c.partia)}</span></span><button class="link" data-a="ukryj-cw" data-id="${esc(c.id)}">Ukryj</button></div>`).join('')}</div>` : ''}`;
}

function eWaga() {
  const w = wagi(), o = osoba(), ost = w.at(-1), zm = (a, b) => { const r = Math.round((a - b) * 10) / 10; return `${r > 0 ? '+' : ''}${pl(r).replace('-', '−')} kg`; };
  const granica = ost && iso(new Date(zIso(ost.data).getTime() - 30 * 864e5)), m30 = ost && w.find(x => x.data >= granica);
  return `<div class="karta">${ost ? `<div class="maly">${dzienTxt(ost.data)}</div><div class="duza">${pl(ost.kg)} <small>kg</small></div>
      <div class="maly">${w.length > 1 ? `${zm(ost.kg, w[0].kg)} od początku${m30 !== ost && m30 !== w[0] ? `, ${zm(ost.kg, m30.kg)} w 30 dni` : ''}` : 'Pierwszy pomiar zapisany.'}${o.celWaga ? `. Cel: ${pl(o.celWaga)} kg` : ''}</div>` : '<h3>Pierwszy pomiar</h3><div class="maly">Najlepiej porównywać pomiary z tej samej pory dnia, na przykład rano.</div>'}
    <form data-f="waga"><div class="para"><label>Waga (kg) <input name="kg" inputmode="decimal" required autocomplete="off"></label><label>Data <input type="date" name="data" value="${iso()}" max="${iso()}" required></label></div><button class="btn gl">Zapisz wagę</button></form></div>
    ${w.length > 1 ? `<div class="karta"><h3>Waga w czasie (kg)</h3>${wykLinia(w.map(x => ({ data: x.data, y: x.kg })), 'kg', o.celWaga)}</div>` : ''}
    ${w.length ? `<div class="karta"><h3>Pomiary</h3>${[...w].reverse().map(x => `<div class="poz"><span>${dzienTxt(x.data)}</span><span class="prawo"><b>${pl(x.kg)} kg</b> <button class="link" data-a="usun-wage" data-id="${esc(x.id)}" aria-label="Usuń pomiar z ${dzienTxt(x.data)}">Usuń</button></span></div>`).join('')}</div>` : ''}`;
}

// ---------- tablica i zdjęcia z treningów ----------
// Zdjęcie leży w IndexedDB telefonu i w prywatnym folderze konta (Storage „zdrowie”), przy treningu jest tylko jego id.
const idb = new Promise((ok, zle) => { const r = indexedDB.open('zdrowie-foto', 1); r.onupgradeneeded = () => r.result.createObjectStore('foto'); r.onsuccess = () => ok(r.result); r.onerror = () => zle(r.error); });
idb.catch(() => {});
const wIdb = async (tryb, fn) => { const d = await idb; return new Promise((ok, zle) => { const t = d.transaction('foto', tryb), r = fn(t.objectStore('foto')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => zle(t.error); }); };
const fotoDaj = id => wIdb('readonly', s => s.get(id)), fotoWloz = (id, x) => wIdb('readwrite', s => s.put(x, id)), fotoSkasuj = id => wIdb('readwrite', s => s.delete(id)), fotoIds = () => wIdb('readonly', s => s.getAllKeys());
const sciezka = (id, k = db.konto) => `${k}/${id}.jpg`;
const urle = new Map(), pobierane = new Set();
async function fotoUrl(id) {
  if (urle.has(id)) return urle.get(id);
  let x = await fotoDaj(id).catch(() => null);
  if (!x && sb && !pobierane.has(id)) {
    pobierane.add(id); const k = db.konto;
    try { const { data } = await sb.storage.from('zdrowie').download(sciezka(id)); if (data && db.konto === k) { x = { blob: data, wyslane: true }; await fotoWloz(id, x).catch(() => {}); } } finally { pobierane.delete(id); }
  }
  if (!x) return null; const u = URL.createObjectURL(x.blob); urle.set(id, u); return u;
}
function pokazFoto() {
  document.querySelectorAll('[data-foto]:not([data-gotowe])').forEach(async e => {
    const u = await fotoUrl(e.dataset.foto).catch(() => null); if (!e.isConnected) return;
    if (u) { e.dataset.gotowe = 1; e.innerHTML = `<img src="${u}" alt="Zdjęcie z treningu">`; } else e.textContent = 'Zdjęcie jeszcze się nie pobrało';
  });
}
new MutationObserver(pokazFoto).observe(document.body, { childList: true, subtree: true });
const ramkaFoto = t => t.foto ? `<button class="foto" data-a="foto-duze" data-foto="${esc(t.foto)}" aria-label="Powiększ zdjęcie z treningu">Wczytuję zdjęcie…</button>` : '';
const przyciskiFoto = t => `${ramkaFoto(t)}<button class="btn" data-a="foto-dodaj" data-id="${esc(t.id)}">${t.foto ? 'Zmień zdjęcie' : 'Dodaj zdjęcie z treningu'}</button>${t.foto ? `<button class="btn" data-a="foto-usun" data-id="${esc(t.id)}">Usuń zdjęcie</button>` : ''}`;
function zdejmijFoto(t) { if (!t?.foto) return; db.fotoUsun.push(t.foto); fotoSkasuj(t.foto).catch(() => {}); if (urle.has(t.foto)) { URL.revokeObjectURL(urle.get(t.foto)); urle.delete(t.foto); } t.foto = null; t.zm = Date.now(); }
let fotoDla = null;
async function dodajFoto(f) {
  const t = db.treningi.find(x => x.id === fotoDla); if (!t || !f) return;
  try {
    const c = await zmniejsz(f, 1280), blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82)), id = nid();
    await fotoWloz(id, { blob, wyslane: false }).catch(() => { throw new Error('Telefon nie pozwolił zapisać zdjęcia. Zwolnij miejsce i spróbuj ponownie.'); });
    zdejmijFoto(t); t.foto = id; t.zm = Date.now(); zapisz(); rysuj(); poTreningu(t, 'Zdjęcie dodane');
  } catch (e) { toast(e.message); }
}
async function syncFoto(k) { // osobno od danych: kłopot ze zdjęciem nie wstrzymuje treningów, wagi i badań
  const s = sb.storage.from('zdrowie'), uzyte = new Set(db.treningi.map(t => t.foto).filter(Boolean)); let blad = '';
  for (const id of await fotoIds().catch(() => [])) {
    const x = await fotoDaj(id); if (db.konto !== k) return ''; if (!x || x.wyslane || !uzyte.has(id)) continue;
    const { error } = await s.upload(sciezka(id, k), x.blob, { contentType: 'image/jpeg' });
    if (error && !/exists|duplicate/i.test(error.message)) blad = 'Zdjęcie czeka na wysłanie.'; else if (db.konto === k && await fotoDaj(id)) await fotoWloz(id, { ...x, wyslane: true });
  }
  if (db.fotoUsun.length && db.konto === k) { const l = [...db.fotoUsun], { error } = await s.remove(l.map(id => sciezka(id, k))); if (!error && db.konto === k) { db.fotoUsun = db.fotoUsun.filter(x => !l.includes(x)); zapiszTu(); } }
  return blad;
}
// ---------- powiadomienia o treningu drugiej osoby ----------
const pushJest = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!CFG.vapidPublic;
async function wolaj(cialo) {
  const { data } = await sb.auth.getSession(); if (!data.session) throw new Error('Zaloguj się ponownie.');
  const r = await fetch(CFG.supabaseUrl + '/functions/v1/zdrowie-powiadom', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.supabaseKey, Authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify(cialo) });
  return { status: r.status, d: await r.json().catch(() => null) };
}
async function wyslijPowiadomienia(k) { // po wysłaniu treningu na konto; nieudane próby ponawiamy przez dobę
  for (const id of [...db.doPowiadom]) {
    const t = db.treningi.find(x => x.id === id); let gotowe = !t || Date.now() - t.koniec > 864e5;
    if (!gotowe) { const r = await wolaj({ trening: id }).catch(() => null); gotowe = r?.status === 200 || r?.status === 400; }
    if (db.konto !== k) return; if (gotowe) { db.doPowiadom = db.doPowiadom.filter(x => x !== id); zapiszTu(); }
  }
}
const bajty = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
async function powWlacz() {
  if (!pushJest()) return toast('Na iPhonie dodaj aplikację do ekranu głównego i otwórz ją stamtąd');
  try {
    if (await Notification.requestPermission() !== 'granted') throw new Error('Powiadomienia są zablokowane. Włącz je w ustawieniach telefonu dla tej aplikacji.');
    const reg = await navigator.serviceWorker.ready, osoba = db.aktywna;
    const p = (await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bajty(CFG.vapidPublic) })).toJSON();
    const { error } = await sb.from('zdrowie_subskrypcje').upsert({ endpoint: p.endpoint, user_id: db.konto, osoba, p256dh: p.keys.p256dh, auth: p.keys.auth }, { onConflict: 'endpoint' });
    if (error) throw new Error(['PGRST205', '42P01'].includes(error.code) ? 'Powiadomienia nie są jeszcze włączone w Supabase (setup-powiadomienia.sql).' : 'Nie udało się zapisać. Sprawdź internet.');
    db.powOsoba = osoba; zapiszTu();
    const r = await wolaj({ test: p.endpoint }).catch(() => null);
    toast(r?.d?.wyslano ? 'Włączone, zaraz przyjdzie próbne powiadomienie' : r?.status === 404 ? 'Brakuje jeszcze funkcji „zdrowie-powiadom” w Supabase' : 'Włączone, ale próbne powiadomienie nie wyszło');
  } catch (e) { toast(e.message || 'Nie udało się włączyć powiadomień'); }
  if ($('#pow')) $('#pow').innerHTML = powHtml();
}
async function powWylacz() {
  db.powOsoba = null; zapiszTu();
  try { const p = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (p) { await sb.from('zdrowie_subskrypcje').delete().eq('endpoint', p.endpoint); await p.unsubscribe(); } } catch (e) {}
  if ($('#pow')) $('#pow').innerHTML = powHtml();
}
const powHtml = () => db.powOsoba ? `<div class="maly">Włączone. Ten telefon należy do osoby: ${esc(imie(db.powOsoba))}. Przyjdzie powiadomienie, gdy ktoś inny skończy trening.</div><button class="btn" data-a="pow-wylacz">Wyłącz na tym telefonie</button>`
  : `<div class="maly">Telefon da znać, gdy druga osoba skończy trening. Włączasz jako: ${esc(osoba().imie)}.</div><button class="btn" data-a="pow-wlacz">Włącz powiadomienia</button>`;
const imie = id => db.osoby.find(o => o.id === id)?.imie || '';
const kiedyTxt = d => d === iso() ? 'dziś' : d === iso(new Date(Date.now() - 864e5)) ? 'wczoraj' : dzienTxt(d);
const skrot = t => { const n = t.poz.reduce((a, p) => a + p.serie.length, 0); return `${opis(t)}, ${n} ${odm(n, 'seria', 'serie', 'serii')}`; };
let nowoscOd = db.widziane;
const nowy = t => t.osoba !== db.aktywna && t.koniec > nowoscOd;
function tablica() {
  const l = db.treningi.filter(t => t.koniec && imie(t.osoba)).sort((a, b) => b.data.localeCompare(a.data) || b.koniec - a.koniec).slice(0, 10); if (!l.length) return '';
  const m = iso().slice(0, 7), max = Math.max(...l.map(t => t.koniec)); if (max > db.widziane) { db.widziane = max; zapiszTu(); }
  const razem = db.osoby.length > 1 && iso() >= START ? `<div class="maly">W tym miesiącu: ${db.osoby.map(o => `${esc(o.imie)} ${db.treningi.filter(t => t.koniec && t.osoba === o.id && t.data >= START && t.data.startsWith(m)).length}`).join(', ')}</div>` : '';
  return `<div class="karta"><h3>Kto ćwiczył</h3>${razem}${l.map(t => `<div class="wpis"><div class="wiersz"><b>${esc(imie(t.osoba))}</b><span class="maly">${nowy(t) ? '<span class="nowe">Nowe</span> ' : ''}${kiedyTxt(t.data)}</span></div><div class="maly">${esc(skrot(t))}</div>${ramkaFoto(t)}${t.osoba === db.aktywna ? `<button class="link" data-a="szczegoly" data-id="${esc(t.id)}">Popraw lub usuń</button>` : ''}</div>`).join('')}</div>`;
}
const poTreningu = (t, tytul) => arkusz(tytul, `<p>${esc(imie(t.osoba))}, ${kiedyTxt(t.data)}: ${esc(skrot(t))}.</p>${przyciskiFoto(t)}<button class="btn gl" data-a="zamknij">Gotowe</button>`);

// ---------- badania ----------
// Podpowiadamy tylko nazwy. Jednostki i normy są z wydruku, bo każde laboratorium ma własne.
const NAZWY_BADAN = ['Hemoglobina', 'Erytrocyty', 'Leukocyty', 'Płytki krwi', 'Hematokryt', 'Glukoza', 'Hemoglobina glikowana (HbA1c)', 'Insulina', 'Cholesterol całkowity', 'Cholesterol LDL', 'Cholesterol HDL', 'Trójglicerydy', 'TSH', 'FT3', 'FT4', 'ALT', 'AST', 'GGTP', 'Bilirubina całkowita', 'Kreatynina', 'eGFR', 'Mocznik', 'Kwas moczowy', 'CRP', 'OB', 'Żelazo', 'Ferrytyna', 'Witamina D (25-OH)', 'Witamina B12', 'Kwas foliowy', 'Magnez', 'Potas', 'Sód', 'Wapń', 'PSA', 'Testosteron', 'Ciśnienie skurczowe', 'Ciśnienie rozkurczowe', 'Tętno spoczynkowe'];
const badania = () => (db.badania || []).filter(b => b.osoba === db.aktywna).sort((a, b) => b.data.localeCompare(a.data) || (b.zm || 0) - (a.zm || 0));
const badanieHist = n => badania().filter(b => goly(b.nazwa) === goly(n));
const wynikLiczba = t => { const s = String(t ?? '').trim().replace(/\s/g, '').replace(/^−/, '-').replace(',', '.'); return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null; };
const wynikTxt = b => `${typeof b.wynik === 'number' ? pl(b.wynik) : esc(b.wynik)}${b.jedn ? ' ' + esc(b.jedn) : ''}`;
const normaTxt = b => b.od != null && b.do != null ? `${pl(b.od)} do ${pl(b.do)}` : b.od != null ? `od ${pl(b.od)}` : b.do != null ? `do ${pl(b.do)}` : '';
function stan(b) {
  if (typeof b.wynik !== 'number' || (b.od == null && b.do == null)) return '';
  const s = b.od != null && b.wynik < b.od ? '↓ poniżej normy' : b.do != null && b.wynik > b.do ? '↑ powyżej normy' : '';
  return `<span class="stan ${s ? 'poza' : ''}">${s || 'w normie'}</span>`;
}
// porównanie z poprzednim wynikiem tego samego badania, tylko w tej samej jednostce
const jed = b => (b.jedn || '').toLowerCase().replace(/\s/g, '').replace(/[µμ]/g, 'u');
const poprzedni = b => typeof b.wynik !== 'number' ? null : db.badania.filter(x => x.osoba === b.osoba && x.data < b.data && typeof x.wynik === 'number' && goly(x.nazwa) === goly(b.nazwa) && jed(x) === jed(b)).sort((a, c) => c.data.localeCompare(a.data))[0];
function zmianaTxt(b) {
  const p = poprzedni(b); if (!p) return '';
  const r = Math.round((b.wynik - p.wynik) * 1000) / 1000, proc = p.wynik > 0 ? Math.round(r / p.wynik * 100) : 0;
  return `było ${pl(p.wynik)} (${dzienTxt(p.data)}), ${r ? `${r > 0 ? '+' : '−'}${pl(Math.abs(r))}${proc ? `, ${proc > 0 ? '+' : '−'}${Math.abs(proc)}%` : ''}` : 'bez zmian'}`;
}

// ---------- odczyt ze zdjęcia lub PDF ----------
let odczyt = null; // { osoba, stan: 'czyta' | 'gotowe' | 'blad', blad, uwagi, w: [{ tak, data, nazwa, wynik, jedn, od, do, niepewne }] }
const base64 = b => new Promise((ok, zle) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = zle; r.readAsDataURL(b); });
async function zmniejsz(f, max) {
  let bmp; try { bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch (e) { throw new Error('Nie umiem otworzyć tego zdjęcia. Zrób zrzut ekranu i dodaj go.'); }
  const sk = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.round(bmp.width * sk); c.height = Math.round(bmp.height * sk);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close(); return c;
}
async function naPlik(f) {
  if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) return { typ: 'pdf', data: await base64(f) };
  const c = await zmniejsz(f, 2200);
  return { typ: 'obraz', data: c.toDataURL('image/jpeg', 0.85).split(',')[1] };
}
async function czytajPliki(lista) {
  const o = odczyt = { osoba: db.aktywna, stan: 'czyta', w: [] }; rysuj();
  try {
    if (lista.length > 10) throw new Error('Najwyżej 10 zdjęć naraz.');
    const pliki = []; for (const f of lista) pliki.push(await naPlik(f));
    if (pliki.reduce((s, p) => s + p.data.length, 0) > 9e6) throw new Error('Za duże pliki. Dodaj mniej stron naraz.');
    const { data: s } = await sb.auth.getSession(); if (!s.session) throw new Error('Do odczytu trzeba być zalogowanym i mieć internet.');
    let r; try { r = await fetch(CFG.supabaseUrl + '/functions/v1/badania', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.supabaseKey, Authorization: 'Bearer ' + s.session.access_token }, body: JSON.stringify({ pliki, znane: [...new Set([...badania().map(b => b.nazwa), ...NAZWY_BADAN])] }) }); }
    catch (e) { throw new Error('Brak połączenia. Spróbuj, gdy będzie internet.'); }
    const d = await r.json().catch(() => null);
    if (r.status === 404) throw new Error('Odczyt nie jest jeszcze włączony w Supabase (funkcja „badania”).');
    if (!r.ok || !Array.isArray(d?.wyniki)) throw new Error(d?.blad || 'Odczyt się nie udał. Spróbuj ponownie.');
    if (!d.wyniki.length) throw new Error('Nie widzę tu wyników badań. Zrób wyraźniejsze zdjęcie całej strony.');
    const t = (x, n) => String(x ?? '').trim().slice(0, n), dt = x => dataOk(x) && x <= iso() ? x : '';
    o.brakDaty = !dt(d.data); o.uwagi = t(d.uwagi, 200);
    o.w = d.wyniki.map(x => { const w = { tak: true, data: dt(x.data) || dt(d.data) || iso(), nazwa: t(x.nazwa, 60), wynik: t(x.wynik, 40), jedn: t(x.jednostka, 20), od: t(x.norma_od, 12), do: t(x.norma_do, 12), niepewne: !!x.niepewne }; w.tak = !takiSam(o, w); return w; }).filter(w => w.nazwa && w.wynik);
    o.stan = 'gotowe';
  } catch (e) { o.stan = 'blad'; o.blad = e.message; }
  if (odczyt !== o) return;
  if (o.stan === 'gotowe' && tab === 'badania' && db.aktywna === o.osoba && $('#arkusz').hidden) { rysuj(); przeglad(); } else { odswiez(); toast(o.stan === 'gotowe' ? 'Wyniki odczytane, sprawdź je w Badaniach' : o.blad); }
}
const naBadanie = (o, w) => ({ osoba: o.osoba, data: w.data, nazwa: w.nazwa.trim(), wynik: wynikLiczba(w.wynik) ?? w.wynik.trim(), jedn: w.jedn.trim(), od: wynikLiczba(w.od), do: wynikLiczba(w.do) });
const zapisany = (o, w) => db.badania.find(b => b.osoba === o.osoba && b.data === w.data && goly(b.nazwa) === goly(w.nazwa.trim()));
const takiSam = (o, w) => { const z = zapisany(o, w); return !!z && z.wynik === naBadanie(o, w).wynik; };
const opisOdczytu = w => { const z = zapisany(odczyt, w); return `${w.niepewne ? '<b>Słabo czytelne, porównaj z wydrukiem.</b> ' : ''}${z ? takiSam(odczyt, w) ? 'Już zapisane. ' : `Zastąpi zapisany wynik ${wynikTxt(z)}. ` : ''}${zmianaTxt(naBadanie(odczyt, w))} ${stan(naBadanie(odczyt, w))}`; };
function przeglad() {
  const o = odczyt, pole = (i, k, op, w) => `<label>${op} <input data-o="${k}" data-i="${i}" value="${esc(w[k])}" maxlength="${k === 'nazwa' ? 60 : 40}" autocomplete="off"></label>`;
  arkusz('Sprawdź odczyt', `<div class="maly">Porównaj z wydrukiem i popraw, co trzeba. Zapiszą się tylko zaznaczone.${o.uwagi ? ` Uwaga: ${esc(o.uwagi)}` : ''}</div>
    ${o.brakDaty ? '<p><b>Nie znalazłem daty badania, ustaw ją.</b></p>' : ''}<label>Data badania <input type="date" id="o-data" value="${o.w[0].data}" max="${iso()}"></label>
    ${o.w.map((w, i) => `<div class="odcz"><label class="tak"><input type="checkbox" data-o="tak" data-i="${i}" ${w.tak ? 'checked' : ''}> Zapisz${w.data !== o.w[0].data ? `, wynik z ${dzienTxt(w.data)}` : ''}</label>${pole(i, 'nazwa', 'Badanie', w)}
      <div class="para">${pole(i, 'wynik', 'Wynik', w)}${pole(i, 'jedn', 'Jednostka', w)}</div><div class="para">${pole(i, 'od', 'Norma od', w)}${pole(i, 'do', 'Norma do', w)}</div><div class="maly" data-opis="${i}">${opisOdczytu(w)}</div></div>`).join('')}
    <button class="btn gl" data-a="zapisz-odczyt">Zapisz zaznaczone</button><button class="btn zle" data-a="odrzuc-odczyt">Odrzuć odczyt</button>`);
}
function kartaOdczytu() {
  const o = odczyt; if (!o || o.osoba !== db.aktywna) return '';
  if (o.stan === 'czyta') return '<div class="karta" role="status"><h3>Czytam wyniki…</h3><div class="maly">Może to potrwać około minuty. Nie zamykaj aplikacji.</div></div>';
  if (o.stan === 'blad') return `<div class="karta" role="alert"><h3>Nie udało się odczytać</h3><div class="maly">${esc(o.blad)}</div><button class="btn" data-a="odrzuc-odczyt">Zamknij</button></div>`;
  return `<div class="karta"><h3>Odczytane, czeka na sprawdzenie</h3><div class="maly">${o.w.length} ${odm(o.w.length, 'wynik', 'wyniki', 'wyników')}. Nic nie jest jeszcze zapisane.</div><button class="btn gl" data-a="przeglad">Sprawdź i zapisz</button></div>`;
}
function eBadania() {
  const w = badania(), naj = [...new Map([...w].reverse().map(b => [goly(b.nazwa), b])).values()].sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'));
  const dni = [...new Set(w.map(b => b.data))];
  return `${kartaOdczytu()}${odczyt?.stan === 'czyta' ? '' : '<button class="btn gl" data-a="z-pliku" style="margin:0">Dodaj ze zdjęcia lub PDF</button>'}
    <button class="btn" data-a="nowy-wynik" style="margin:8px 0">Wpisz ręcznie</button>
    <p class="maly" style="margin:0 0 12px">Zdjęcie czyta AI (Claude). Aplikacja nie zapisuje pliku, tylko wyniki. Możesz zasłonić nazwisko i PESEL.</p>
    <div class="karta"><h3>Ostatnie wyniki</h3>${naj.map(b => `<button class="poz" data-a="badanie" data-n="${esc(b.nazwa)}"><span>${esc(b.nazwa)}<span class="maly">${dzienTxt(b.data)}${zmianaTxt(b) ? `<br>${zmianaTxt(b)}` : ''}</span></span><span class="prawo"><b>${wynikTxt(b)}</b>${stan(b)}</span></button>`).join('') || '<div class="maly">Dodaj pierwszy wydruk. Przy kolejnym badaniu zobaczysz, co się zmieniło.</div>'}</div>
    ${dni.length ? `<div class="karta"><h3>Badania według dat</h3>${dni.map(d => { const n = w.filter(b => b.data === d).length; return `<button class="poz" data-a="badania-dnia" data-d="${d}"><span>${dzienTxt(d)}</span><span class="prawo">${n} ${odm(n, 'wynik', 'wyniki', 'wyników')}</span></button>`; }).join('')}</div>` : ''}
    <p class="maly">„W normie” znaczy tylko tyle, że wynik mieści się w zakresie przepisanym z wydruku. Wyniki omów z lekarzem.</p>`;
}
const wierszWyniku = (b, tytul) => `<div class="poz"><span>${tytul}<span class="maly">${normaTxt(b) ? `norma z wydruku: ${normaTxt(b)}` : 'bez normy'}${zmianaTxt(b) ? `<br>${zmianaTxt(b)}` : ''}${b.uwagi ? `<br>${esc(b.uwagi)}` : ''}</span></span><span class="prawo"><b>${wynikTxt(b)}</b>${stan(b)}<button class="link" data-a="popraw-wynik" data-id="${esc(b.id)}">Popraw</button></span></div>`;
function formWynik(b, data) {
  arkusz(b ? 'Popraw wynik' : 'Dodaj wynik', `<form data-f="wynik" data-id="${b ? esc(b.id) : ''}"><label>Data badania <input type="date" name="data" value="${b?.data || data || iso()}" max="${iso()}" required></label>
    <label>Badanie <input name="nazwa" id="b-nazwa" list="b-lista" maxlength="60" required autocomplete="off" value="${esc(b?.nazwa)}" placeholder="np. TSH"></label><datalist id="b-lista">${[...new Set([...badania().map(x => x.nazwa), ...NAZWY_BADAN])].map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <div class="para"><label>Wynik <input name="wynik" maxlength="40" required autocomplete="off" value="${b ? esc(typeof b.wynik === 'number' ? pl(b.wynik) : b.wynik) : ''}"></label><label>Jednostka <input name="jedn" maxlength="20" autocomplete="off" autocapitalize="off" value="${esc(b?.jedn)}" placeholder="z wydruku"></label></div>
    <div class="para"><label>Norma od <input name="od" maxlength="12" autocomplete="off" value="${pl(b?.od)}" placeholder="z wydruku"></label><label>Norma do <input name="do" maxlength="12" autocomplete="off" value="${pl(b?.do)}" placeholder="z wydruku"></label></div>
    <label>Uwagi <input name="uwagi" maxlength="200" autocomplete="off" value="${esc(b?.uwagi)}" placeholder="np. na czczo"></label>
    ${b ? `<button class="btn gl">Zapisz zmiany</button><button type="button" class="btn zle" data-a="usun-wynik" data-id="${esc(b.id)}">Usuń wynik</button>` : '<button class="btn gl" name="dalej" value="1">Zapisz i dodaj kolejny</button><button class="btn" name="dalej" value="">Zapisz i zamknij</button>'}</form>`);
}

// ---------- wykresy ----------
function wykSlupki(d) {
  const W = 340, H = 150, dol = 122, max = Math.max(1, ...d.map(x => x.y)), kr = W / d.length;
  return `<div class="wykres"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${d.map(x => `${x.n}: ${x.y}`).join(', ')}"><line x1="0" x2="${W}" y1="${dol}" y2="${dol}" stroke="#b9bcc0"/>${d.map((x, i) => {
    const h = x.y / max * 96, cx = kr * i + kr / 2, r = Math.min(4, h);
    return `${h ? `<path d="M${cx - 12},${dol}v${-(h - r)}q0,${-r} ${r},${-r}h${24 - 2 * r}q${r},0 ${r},${r}v${h - r}z" fill="#c2410c"/>` : ''}<text class="w" x="${cx}" y="${dol - h - 6}" text-anchor="middle">${x.y}</text><text x="${cx}" y="${dol + 18}" text-anchor="middle">${x.n}</text>`; }).join('')}</svg></div>`;
}
function wykLinia(pkt, jedn, celY, pas) {
  const W = 340, H = 180, L = 36, R = 12, G = 34, D = 26;
  const ys = pkt.map(p => p.y).concat(celY || []); let lo = Math.min(...ys), hi = Math.max(...ys);
  const krok = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 50000, 100000].find(k => (hi - lo) / k <= 3) || hi - lo;
  lo = Math.floor(lo / krok) * krok; hi = Math.ceil(hi / krok) * krok; if (hi === lo) { const o = lo ? 10 ** Math.floor(Math.log10(Math.abs(lo))) : 1; hi = lo + o; }
  const t = pkt.map(p => zIso(p.data).getTime()), t0 = t[0], t1 = t.at(-1);
  const X = v => t1 === t0 ? (L + W - R) / 2 : L + (v - t0) / (t1 - t0) * (W - L - R), Y = v => H - D - (v - lo) / (hi - lo) * (H - G - D);
  const co = Math.max(krok, (hi - lo) / 4), pa = pas && Math.max(lo, pas[0] ?? lo), pb = pas && Math.min(hi, pas[1] ?? hi);
  let siatka = pas && pb > pa ? `<rect x="${L}" y="${Y(pb)}" width="${W - L - R}" height="${Y(pa) - Y(pb)}" fill="#e6f4ea"/><text class="pasn" x="${W - R - 4}" y="${Y(pa) - 5}" text-anchor="end">norma</text>` : ''; for (let v = lo; v <= hi + co * 1e-6; v += co) siatka += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e6e7e4"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${pl(v)}</text>`;
  const p = pkt.map((q, i) => ({ x: X(t[i]), y: Y(q.y), t: `${dzienTxt(q.data)}: ${pl(q.y)} ${jedn}` }));
  return `<div class="wykres" data-pkt="${esc(JSON.stringify(p))}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Od ${pl(pkt[0].y)} do ${pl(pkt.at(-1).y)} ${jedn}">${siatka}
    ${celY ? `<line x1="${L}" x2="${W - R}" y1="${Y(celY)}" y2="${Y(celY)}" stroke="#5f6570" stroke-dasharray="4 4"/><text x="${W - R}" y="${Y(celY) - 5}" text-anchor="end">cel</text>` : ''}
    <polyline points="${p.map(q => `${q.x},${q.y}`).join(' ')}" fill="none" stroke="#c2410c" stroke-width="2" stroke-linejoin="round"/>
    ${(p.length <= 15 ? p : p.slice(-1)).map(q => `<circle cx="${q.x}" cy="${q.y}" r="4" fill="#c2410c" stroke="#fff" stroke-width="2"/>`).join('')}
    <text x="${L}" y="${H - 6}">${dzienTxt(pkt[0].data)}</text>${t1 > t0 ? `<text x="${W - R}" y="${H - 6}" text-anchor="end">${dzienTxt(pkt.at(-1).data)}</text>` : ''}</svg><div class="dymek" hidden></div></div>`;
}
const naWykresie = e => {
  const w = e.target.closest?.('.wykres[data-pkt]'); if (!w) return;
  const r = w.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 340, p = JSON.parse(w.dataset.pkt).reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a);
  const d = w.querySelector('.dymek'); d.textContent = p.t; d.hidden = false; const pol = d.offsetWidth / 2;
  d.style.left = Math.max(pol, Math.min(r.width - pol, p.x / 340 * r.width)) + 'px';
};
document.addEventListener('pointermove', naWykresie); document.addEventListener('pointerdown', naWykresie);

// ---------- przerwa między seriami ----------
let przKoniec = 0, przT, audio;
function przerwaStart(s) {
  if (!s) return;
  try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) {}
  przKoniec = Date.now() + s * 1000; $('#przerwa').classList.remove('koniec'); $('#przerwa').hidden = false; clearInterval(przT); przT = setInterval(przTik, 250); przTik();
}
function przTik() {
  const s = Math.ceil((przKoniec - Date.now()) / 1000);
  if (s > 0) { $('#przerwa-czas').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; return; }
  clearInterval(przT); $('#przerwa-czas').textContent = 'Następna seria'; $('#przerwa').classList.add('koniec');
  navigator.vibrate?.([200, 100, 200]);
  try { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = 0.2; o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.4); } catch (e) {}
  przT = setTimeout(przerwaStop, 8000);
}
function przerwaStop() { clearInterval(przT); clearTimeout(przT); $('#przerwa').hidden = true; }
let blokada = null, blokadaTrwa = false;
async function ekranWlaczony() { // telefon nie gaśnie w trakcie treningu
  const chce = !!trwajacy();
  if (!chce && blokada) { blokada.release().catch(() => {}); blokada = null; }
  if (!chce || blokada || blokadaTrwa || !navigator.wakeLock || document.hidden) return;
  blokadaTrwa = true;
  try { blokada = await navigator.wakeLock.request('screen'); blokada.addEventListener('release', () => blokada = null); } catch (e) {}
  blokadaTrwa = false;
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { nowoscOd = db.widziane; return; } ekranWlaczony(); planujSync(0); });
setInterval(() => { if (!document.hidden) planujSync(0); }, 60000); // trening drugiej osoby pojawia się sam
window.addEventListener('online', () => planujSync(0));

// ---------- akcje ----------
const biezacy = () => edycja || trwajacy(); // edycja = robocza kopia zakończonego treningu
function zapiszEdycje() {
  if (!edycja.poz.some(p => p.serie.some(s => s.ok))) { toast('Zostaw przynajmniej jedną odhaczoną serię'); return false; }
  posprzataj(edycja); const i = db.treningi.findIndex(x => x.id === edycja.id); if (i >= 0) db.treningi[i] = edycja;
  edycja = null; zapisz(); return true;
}
function nowaPoz(id, t) { const h = historia(id, t.id)[0], cz = cw(id).typ === 'czas'; return { cw: id, serie: h ? h.serie.map(s => ({ a: s.a, b: s.b, ok: false })) : [...Array(cz ? 1 : 3)].map(() => ({ a: null, b: null, ok: false })) }; }
function start(ids) {
  if (trwajacy()) return;
  const t = { id: nid(), osoba: db.aktywna, data: iso(), start: Date.now(), koniec: null, zm: Date.now(), poz: [] };
  t.poz = ids.map(id => nowaPoz(id, t)); db.treningi.push(t); zapisz(); rysuj(); scrollTo(0, 0);
  navigator.storage?.persist?.().catch(() => {});
  if (!ids.length) wybor();
}
function posprzataj(t) { t.poz = t.poz.map(p => ({ ...p, serie: p.serie.filter(s => s.ok) })).filter(p => p.serie.length); t.zm = Date.now(); }
function wybor() { szukaj = ''; arkusz('Wybierz ćwiczenie', `<input id="szukaj" placeholder="Szukaj, np. suwnica" aria-label="Szukaj ćwiczenia" autocomplete="off"><div id="wybor-lista"></div><button class="btn" data-a="nowe-cw">+ Dodaj własne ćwiczenie</button>`); listaWyboru(); }
const goly = s => s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function listaWyboru() {
  const t = biezacy(), sa = new Set(t?.poz.map(p => p.cw)), l = wszystkieCw().filter(c => !c.ukryte && !sa.has(c.id) && goly(c.nazwa + ' ' + c.partia).includes(goly(szukaj)));
  $('#wybor-lista').innerHTML = PARTIE.map(p => { const x = l.filter(c => c.partia === p); return x.length ? `<div class="partia">${p}</div>${x.map(c => `<button class="poz" data-a="dodaj-cw" data-id="${esc(c.id)}"><span>${esc(c.nazwa)}</span><span class="prawo">+</span></button>`).join('')}` : ''; }).join('') || '<p class="maly">Nie ma takiego ćwiczenia. Możesz dodać własne.</p>';
}
function pokazTrening(t) {
  return `<div class="karta"><b>${dzienTxt(t.data)}</b>${t.poz.map(p => `<div class="poz"><span>${esc(cw(p.cw).nazwa)}<span class="maly">${serieTxt(p.serie, cw(p.cw).typ)}</span></span></div>`).join('')}
    ${przyciskiFoto(t)}<div class="para"><button class="btn" data-a="edytuj" data-id="${t.id}">Popraw</button><button class="btn zle" data-a="usun-trening" data-id="${t.id}">Usuń</button></div></div>`;
}
function ustawienia() {
  const o = osoba();
  arkusz('Ustawienia', `<form data-f="ustawienia"><label>Imię <input name="imie" value="${esc(o.imie)}" maxlength="20" required></label>
    <div class="para"><label>Treningi w miesiącu <input name="cel" inputmode="numeric" value="${o.cel}" required></label><label>Docelowa waga (kg) <input name="celWaga" inputmode="decimal" value="${pl(o.celWaga)}" placeholder="bez celu"></label></div>
    <label>Przerwa między seriami <select name="przerwa">${[[0, 'bez odliczania'], [60, '1 minuta'], [90, '1,5 minuty'], [120, '2 minuty'], [180, '3 minuty']].map(([v, n]) => `<option value="${v}" ${db.przerwa === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <button class="btn gl">Zapisz ustawienia</button></form>
    <h3 style="margin-top:24px">Konto</h3><div class="maly">${stanSync()}</div><button class="btn" data-a="wyloguj">Wyloguj</button>
    <h3 style="margin-top:24px">Powiadomienia</h3><div id="pow">${powHtml()}</div>
    <h3 style="margin-top:24px">Kopia w pliku</h3><div class="maly">Dodatkowe zabezpieczenie, bez zdjęć. Plik nie jest zaszyfrowany, trzymaj go w prywatnym miejscu.</div>
    <button class="btn" data-a="kopia">Zapisz kopię</button><button class="btn" data-a="wczytaj">Wczytaj kopię</button>`);
}
async function kopia() {
  const nazwa = `zdrowie-kopia-${iso()}.json`, plik = new File([JSON.stringify({ ...db, app: KLUCZ, konto: undefined, wyslane: undefined, od: undefined, widziane: undefined, fotoUsun: undefined, doPowiadom: undefined, powOsoba: undefined })], nazwa, { type: 'application/json' });
  try {
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [plik] })) await navigator.share({ files: [plik] });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(plik); a.download = nazwa; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  } catch (e) { toast(e.name === 'AbortError' ? 'Kopia niezapisana' : 'Nie udało się zapisać kopii'); return; }
  toast('Kopia gotowa');
}
const tekst = (x, n) => typeof x === 'string' && x.length > 0 && x.length <= n, dataOk = x => /^\d{4}-\d\d-\d\d$/.test(x), idOk = x => /^[a-z0-9-]{1,40}$/.test(x), licz0 = x => x == null || (typeof x === 'number' && x >= 0 && x < 10000);
const DOBRE = {
  osoby: x => tekst(x.imie, 20) && x.cel >= 1 && x.cel <= 31 && licz0(x.celWaga),
  cwiczenia: x => tekst(x.nazwa, 60) && PARTIE.includes(x.partia) && ['sila', 'czas'].includes(x.typ),
  treningi: x => idOk(x.osoba) && dataOk(x.data) && typeof x.start === 'number' && (x.foto == null || idOk(x.foto)) && Array.isArray(x.poz) && x.poz.every(p => idOk(p.cw) && Array.isArray(p.serie) && p.serie.every(s => licz0(s.a) && licz0(s.b))),
  wagi: x => idOk(x.osoba) && dataOk(x.data) && typeof x.kg === 'number' && x.kg >= 30 && x.kg <= 300,
  badania: x => idOk(x.osoba) && dataOk(x.data) && tekst(x.nazwa, 60) && (Number.isFinite(x.wynik) || tekst(x.wynik, 40)) && ['od', 'do'].every(k => x[k] == null || Number.isFinite(x[k])) && ['jedn', 'uwagi'].every(k => x[k] == null || (typeof x[k] === 'string' && x[k].length <= 200)),
};
function polacz(n) {
  if (n && n.badania === undefined) n.badania = [];
  if (!n || n.app !== KLUCZ || Object.keys(DOBRE).some(k => !Array.isArray(n[k]) || !n[k].every(x => x && idOk(x.id) && DOBRE[k](x)))) throw new Error('zly plik');
  const us = new Set([...db.usuniete, ...(Array.isArray(n.usuniete) ? n.usuniete.filter(idOk) : [])]);
  for (const k of Object.keys(DOBRE)) {
    const m = new Map(db[k].map(x => [x.id, x]));
    n[k].forEach(x => { const s = m.get(x.id); if (!s || (x.zm || 0) > (s.zm || 0)) m.set(x.id, x); });
    db[k] = [...m.values()].filter(x => !us.has(x.id));
  }
  db.usuniete = [...us];
  uporzadkuj();
}
// jeden trwający trening na osobę i jeden pomiar wagi na dzień (nowszy wygrywa)
function uporzadkuj() {
  const w = new Map(); [...db.wagi].sort((a, b) => (a.zm || 0) - (b.zm || 0)).forEach(x => { const s = w.get(x.osoba + x.data); if (s) usun('wagi', s.id); w.set(x.osoba + x.data, x); });
  const trw = new Set(); db.treningi = db.treningi.filter(t => t.koniec || (!trw.has(t.osoba) && trw.add(t.osoba)));
  if (!osoba()) db.aktywna = db.osoby[0]?.id || null;
}

// ---------- konto i synchronizacja ----------
// Każdy zapis to osobny wiersz. Najpierw pobieramy nowsze z konta, potem wysyłamy swoje; nowsza zmiana wygrywa, usunięcie jest ostateczne.
const CFG = window.RM_CONFIG || {};
const sb = window.supabase && CFG.supabaseUrl ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'zdrowie-konto' } }) : null;
const sync = { trwa: false, znowu: false, login: false, blad: '', kiedy: 0, t: 0 };
const doWyslania = () => [
  ...Object.keys(DOBRE).flatMap(k => db[k].filter(x => (k !== 'treningi' || x.koniec) && db.wyslane[x.id] !== (x.zm || 0)).map(x => ({ id: x.id, rodzaj: k, dane: x, zm: x.zm || 0, usuniete: false }))),
  ...db.usuniete.filter(id => db.wyslane[id] !== 'x').map(id => ({ id, rodzaj: 'usuniete', dane: null, zm: Date.now(), usuniete: true }))];
function stanSync() {
  const n = doWyslania().length;
  return sync.login ? 'Logowanie wygasło, zaloguj się ponownie.' : n || sync.blad ? `Czeka na wysłanie: ${n}. ${sync.blad || 'Wyślę, gdy będzie internet.'}` : 'Wszystko zapisane na koncie.';
}
const planujSync = (ms = 1500) => { if (!db.konto) return; clearTimeout(sync.t); sync.t = setTimeout(synchronizuj, ms); };
async function pobierzWiersze(od) {
  let w = [];
  for (let n = 0; ; n += 1000) {
    let q = sb.from('zdrowie_rekordy').select('id,rodzaj,dane,zm,usuniete,serwer').order('serwer').order('id').range(n, n + 999);
    if (od) q = q.gte('serwer', new Date(Date.parse(od) - 60000).toISOString());
    const { data, error } = await q; if (error) throw error;
    w = w.concat(data); if (data.length < 1000) return w;
  }
}
function zastosuj(w) {
  let zmiana = false; const us = new Set(db.usuniete);
  for (const r of w) {
    if (r.usuniete) {
      if (!us.has(r.id)) { us.add(r.id); db.usuniete.push(r.id); for (const k of Object.keys(DOBRE)) db[k] = db[k].filter(x => x.id !== r.id); zmiana = true; }
      db.wyslane[r.id] = 'x'; continue;
    }
    const k = r.rodzaj, x = r.dane; if (us.has(r.id) || !DOBRE[k] || !x || x.id !== r.id || !idOk(x.id) || !DOBRE[k](x)) continue;
    const i = db[k].findIndex(y => y.id === x.id);
    if (i < 0) { db[k].push(x); zmiana = true; } else if ((x.zm || 0) > (db[k][i].zm || 0)) { db[k][i] = x; zmiana = true; }
    db.wyslane[r.id] = x.zm || 0;
  }
  if (w.length) db.od = w.at(-1).serwer;
  uporzadkuj(); return zmiana;
}
async function synchronizuj() {
  if (!sb || !db.konto) return;
  if (sync.trwa) { sync.znowu = true; return; }
  sync.trwa = true; const k = db.konto;
  try {
    const { data, error } = await sb.auth.getSession(); if (db.konto !== k) return;
    if (!data.session) { if (error?.name === 'AuthRetryableFetchError' || !navigator.onLine) throw error || new Error('offline'); if (!sync.login) { sync.login = true; odswiez(); } return; }
    if (data.session.user.id !== k) return;
    if (sync.login) { sync.login = false; odswiez(); }
    const w = await pobierzWiersze(db.od); if (db.konto !== k) return;
    const znane = new Set(db.treningi.map(t => t.id)), zmiana = zastosuj(w); zapiszTu(); if (zmiana) odswiez();
    const swiezy = db.treningi.filter(t => !znane.has(t.id) && t.osoba !== db.aktywna && t.koniec > nowoscOd).sort((a, b) => b.koniec - a.koniec)[0];
    if (swiezy) toast(`${imie(swiezy.osoba)}: nowy trening`);
    const wys = doWyslania();
    for (let i = 0; i < wys.length; i += 200) {
      const cz = wys.slice(i, i + 200), { error: e } = await sb.from('zdrowie_rekordy').upsert(cz.map(r => ({ ...r, user_id: k })), { onConflict: 'user_id,id' });
      if (db.konto !== k) return; if (e) throw e;
      cz.forEach(r => db.wyslane[r.id] = r.usuniete ? 'x' : r.zm); zapiszTu();
    }
    await wyslijPowiadomienia(k); if (db.konto !== k) return;
    sync.blad = await syncFoto(k).catch(() => 'Zdjęcie czeka na wysłanie.');
  } catch (e) { sync.blad = navigator.onLine ? 'Nie udało się połączyć z kontem, spróbuję ponownie.' : 'Brak internetu, wyślę później.'; }
  finally { sync.trwa = false; if (sync.znowu) { sync.znowu = false; planujSync(); } }
}
// nie przerysowuj w trakcie pisania ani pod otwartym arkuszem
let czekaRys = false;
const zajety = () => !$('#arkusz').hidden || ['INPUT', 'SELECT'].includes(document.activeElement?.tagName);
function odswiez() { if (zajety()) czekaRys = true; else { czekaRys = false; rysuj(); } }
document.addEventListener('focusout', () => setTimeout(() => { if (czekaRys) odswiez(); }, 300));
async function zaloguj(email, haslo) {
  if (!sb) throw new Error('Do logowania potrzebny jest internet. Otwórz aplikację ponownie.');
  const { data, error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: haslo });
  if (error) throw new Error(/invalid login/i.test(error.message) ? 'Zły e-mail albo hasło' : 'Nie udało się zalogować. Sprawdź internet.');
  const id = data.user.id;
  try {
    if (db.konto && db.konto !== id) throw new Error('Ten telefon ma dane innego konta. Najpierw się wyloguj.');
    let w; try { w = await pobierzWiersze(null); } catch (e) { throw new Error(['PGRST205', '42P01'].includes(e.code) ? 'Baza nie jest jeszcze gotowa (setup.sql)' : 'Nie udało się pobrać danych. Spróbuj ponownie.'); }
    if (!db.konto) { // zapisy sprzed logowania: to samo imię = ta sama osoba
      db.wyslane = {}; const us = new Set(w.filter(r => r.usuniete).map(r => r.id));
      for (const r of w.filter(r => r.rodzaj === 'osoby' && !us.has(r.id))) {
        const o = db.osoby.find(x => x.id !== r.id && goly(x.imie) === goly(r.dane.imie || '')); if (!o || db.osoby.some(x => x.id === r.id)) continue;
        for (const l of ['treningi', 'wagi', 'badania']) db[l].forEach(x => { if (x.osoba === o.id) x.osoba = r.id; });
        db.osoby = db.osoby.filter(x => x !== o); if (db.aktywna === o.id) db.aktywna = r.id;
      }
    }
    db.konto = id; sync.login = false; zastosuj(w); nowoscOd = db.widziane = Math.max(db.widziane, ...db.treningi.map(t => t.koniec || 0)); zapiszTu();
  } catch (e) { await sb.auth.signOut({ scope: 'local' }).catch(() => {}); throw e; }
}
async function wyloguj() {
  await synchronizuj(); let n = doWyslania().length + db.treningi.filter(t => !t.koniec).length;
  for (const t of db.treningi) if (t.foto && (await fotoDaj(t.foto).catch(() => null))?.wyslane === false) n++;
  if (!confirm(n ? `Niewysłane zapisy: ${n}. Po wylogowaniu przepadną. Wylogować mimo to?` : 'Wylogować? Dane znikną z tego telefonu, na koncie zostają.')) return;
  if (db.powOsoba) await powWylacz();
  clearTimeout(sync.t); przerwaStop(); edycja = null; odczyt = null; db = PUSTA(); nowoscOd = 0; urle.forEach(u => URL.revokeObjectURL(u)); urle.clear(); await wIdb('readwrite', x => x.clear()).catch(() => {}); localStorage.removeItem(KLUCZ); await sb?.auth.signOut({ scope: 'local' }).catch(() => {}); sync.login = false; sync.blad = ''; zamknij(); rysuj();
}
const celOk = v => { const n = Math.round(liczba(v) || 0); return n >= 1 && n <= 31 ? n : null; };

const AKCJE = {
  zamknij, wyloguj, login: () => arkusz('Zaloguj się', formLogin()), wybierz: wybor, ustawienia, kopia, 'przerwa-stop': przerwaStop,
  'przerwa-plus': () => przerwaStart(Math.max(0, Math.ceil((przKoniec - Date.now()) / 1000)) + 30),
  start: () => start([]), 'start-zestaw': () => start(NA_START),
  powtorz: d => { const t = db.treningi.find(x => x.id === d.id); start([...new Set(t.poz.map(p => p.cw))]); },
  porzuc: () => { if (confirm('Porzucić ten trening? Wpisane serie znikną.')) { usun('treningi', trwajacy().id); przerwaStop(); zapisz(); rysuj(); } },
  zakoncz: () => {
    const t = trwajacy(), zrob = t.poz.flatMap(p => p.serie).filter(s => s.ok).length, wpis = t.poz.flatMap(p => p.serie).filter(s => !s.ok).length;
    if (!zrob) return toast('Najpierw odhacz ✓ przynajmniej jedną serię');
    if (wpis && !confirm(`Nieodhaczone serie: ${wpis}. Zakończyć bez nich?`)) return;
    posprzataj(t); t.koniec = Date.now(); db.doPowiadom.push(t.id); przerwaStop(); zapisz(); rysuj(); scrollTo(0, 0); poTreningu(t, 'Trening zapisany');
  },
  'zapisz-edycje': () => { if (!zapiszEdycje()) return; tab = 'miesiac'; rysuj(); scrollTo(0, 0); toast('Zmiany zapisane'); },
  'dodaj-cw': d => { const t = biezacy(); t.poz.push(nowaPoz(d.id, t)); zapisz(); zamknij(); rysuj(); [...document.querySelectorAll('.seria.nagl')].at(-1).closest('.karta').scrollIntoView({ block: 'center' }); },
  'usun-cw': d => { const t = biezacy(), p = t.poz[d.i]; if (p.serie.some(s => s.ok) && !confirm(`Usunąć „${cw(p.cw).nazwa}” z treningu?`)) return; t.poz.splice(d.i, 1); zapisz(); rysuj(); },
  seria: d => { const p = biezacy().poz[d.i], o = p.serie.at(-1); p.serie.push({ a: o?.a ?? null, b: o?.b ?? null, ok: false }); zapisz(); rysuj(); },
  'usun-serie': d => { biezacy().poz[d.i].serie.splice(d.j, 1); zapisz(); rysuj(); },
  ok: d => {
    const t = biezacy(), p = t.poz[d.i], s = p.serie[d.j], cz = cw(p.cw).typ === 'czas';
    if (s.ok) s.ok = false;
    else {
      if (!(cz ? s.a : s.b)) return toast(cz ? 'Wpisz minuty' : 'Wpisz liczbę powtórzeń');
      const byly = historia(p.cw, t.id).flatMap(h => h.serie).concat(p.serie.filter(x => x.ok)).map(x => x.a || 0);
      s.ok = true;
      const n = p.serie[+d.j + 1]; if (n && n.a == null && n.b == null) { n.a = s.a; n.b = s.b; }
      if (!cz && s.a && byly.length && Math.max(...byly) > 0 && s.a > Math.max(...byly)) toast(`Nowy rekord: ${pl(s.a)} kg`);
      if (!edycja && !cz) przerwaStart(db.przerwa);
    }
    zapisz(); rysuj();
  },
  mies: d => { const [r, m] = miesiac.split('-').map(Number); miesiac = iso(new Date(r, m - 1 + +d.k, 1)).slice(0, 7); rysuj(); },
  dzien: d => arkusz('Trening', moje().filter(t => t.data === d.d).map(pokazTrening).join('')),
  edytuj: d => { edycja = JSON.parse(JSON.stringify(db.treningi.find(t => t.id === d.id))); tab = 'trening'; zamknij(); przerwaStop(); rysuj(); scrollTo(0, 0); },
  'usun-trening': d => { if (confirm('Usunąć ten trening na stałe?')) { zdejmijFoto(db.treningi.find(t => t.id === d.id)); usun('treningi', d.id); zapisz(); zamknij(); rysuj(); } },
  postep: d => {
    const c = cw(d.id), m = miara(d.id), h = historia(d.id); if (!h.length) return;
    arkusz(c.nazwa, `<div class="maly">Rekord</div><div class="duza">${pl(Math.max(...m.pkt.map(p => p.y)))} <small>${m.jedn}</small></div>
      ${m.pkt.length > 1 ? `<h3 style="margin-top:16px">${m.nazwa} (${m.jedn})</h3>${wykLinia(m.pkt, m.jedn)}` : ''}<h3 style="margin-top:16px">Historia</h3>${h.map(x => `<div class="poz"><span>${dzienTxt(x.data)}<span class="maly">${serieTxt(x.serie, c.typ)}</span></span></div>`).join('')}`);
  },
  'nowe-cw': () => { cel = !$('#arkusz').hidden; arkusz('Własne ćwiczenie', `<form data-f="cwiczenie"><label>Nazwa <input name="nazwa" maxlength="60" required autocomplete="off" value="${cel ? esc(szukaj) : ''}"></label><label>Partia <select name="partia">${PARTIE.map(p => `<option>${p}</option>`).join('')}</select></label><label>Co zapisujesz <select name="typ"><option value="sila">Ciężar i powtórzenia</option><option value="czas">Czas i dystans</option></select></label><button class="btn gl">Dodaj ćwiczenie</button></form>`); },
  'ukryj-cw': d => { const c = db.cwiczenia.find(x => x.id === d.id); c.ukryte = true; c.zm = Date.now(); zapisz(); rysuj(); toast('Ukryte. Historia zostaje.'); },
  'usun-wage': d => { if (confirm('Usunąć ten pomiar?')) { usun('wagi', d.id); zapisz(); rysuj(); } },
  osoby: () => arkusz('Kto ćwiczy?', `${db.osoby.map(o => `<button class="poz" data-a="przelacz" data-id="${esc(o.id)}"><span>${esc(o.imie)}</span><span class="prawo">${o.id === db.aktywna ? '✓' : ''}</span></button>`).join('')}
    <h3 style="margin-top:20px">Dodaj osobę</h3><form data-f="osoba"><label>Imię <input name="imie" maxlength="20" required autocomplete="off"></label><label>Ile treningów w miesiącu? <input name="cel" inputmode="numeric" value="12" required></label><button class="btn gl">Dodaj</button></form>`),
  przelacz: d => { db.aktywna = d.id; edycja = null; przerwaStop(); zapisz(); zamknij(); rysuj(); },
  wczytaj: () => $('#plik').click(),
  'pow-wlacz': powWlacz, 'pow-wylacz': powWylacz,
  szczegoly: d => arkusz('Trening', pokazTrening(db.treningi.find(t => t.id === d.id))),
  'foto-dodaj': d => { fotoDla = d.id; $('#fotka').click(); },
  'foto-usun': d => { const t = db.treningi.find(x => x.id === d.id); if (!confirm('Usunąć to zdjęcie?')) return; zdejmijFoto(t); zapisz(); rysuj(); poTreningu(t, 'Zdjęcie usunięte'); },
  'foto-duze': d => { if (urle.has(d.foto)) arkusz('Zdjęcie z treningu', `<img class="duze" src="${urle.get(d.foto)}" alt="Zdjęcie z treningu">`); },
  'z-pliku': () => { if (odczyt?.stan === 'gotowe' && !confirm('Poprzedni odczyt nie jest zapisany. Zastąpić go nowym?')) return; $('#wydruk').click(); },
  przeglad, 'odrzuc-odczyt': () => { if (odczyt?.stan === 'gotowe' && !confirm('Odrzucić ten odczyt?')) return; odczyt = null; if (!$('#arkusz').hidden) zamknij(); rysuj(); },
  'zapisz-odczyt': () => {
    const o = odczyt, l = o.w.filter(w => w.tak); if (!l.length) return toast('Zaznacz przynajmniej jeden wynik');
    for (const w of l) {
      if (!w.nazwa.trim() || !w.wynik.trim()) return toast('Uzupełnij nazwę i wynik przy zaznaczonych');
      const b = naBadanie(o, w); if ((w.od.trim() && b.od == null) || (w.do.trim() && b.do == null) || (b.od != null && b.do != null && b.od > b.do)) return toast(`Sprawdź normę: ${w.nazwa}`);
    }
    if (new Set(l.map(w => w.data + goly(w.nazwa.trim()))).size < l.length) return toast('Dwa zaznaczone wyniki mają tę samą nazwę i datę');
    l.forEach(w => { const z = zapisany(o, w), n = { uwagi: '', ...z, ...naBadanie(o, w), id: z?.id || nid(), zm: Date.now() }; if (z) db.badania[db.badania.indexOf(z)] = n; else db.badania.push(n); });
    odczyt = null; zapisz(); zamknij(); rysuj(); scrollTo(0, 0); toast(`Zapisane: ${l.length} ${odm(l.length, 'wynik', 'wyniki', 'wyników')}`);
    const d = l[0].data; if (l.some(w => poprzedni(naBadanie(o, w)))) AKCJE['badania-dnia']({ d });
  },
  'nowy-wynik': d => { formWynik(null, d.d); },
  'popraw-wynik': d => formWynik(db.badania.find(b => b.id === d.id)),
  'usun-wynik': d => { if (confirm('Usunąć ten wynik na stałe?')) { usun('badania', d.id); zapisz(); zamknij(); rysuj(); } },
  'badania-dnia': d => arkusz(`Badania, ${dzienTxt(d.d)}`, badania().filter(b => b.data === d.d).map(b => wierszWyniku(b, esc(b.nazwa))).join('') + `<button class="btn" data-a="nowy-wynik" data-d="${d.d}">+ Dodaj wynik z tego dnia</button>`),
  badanie: d => {
    const h = badanieHist(d.n), o = h[0]; if (!o) return; // wykres tylko z wyników w tej samej jednostce
    const l = h.filter(b => typeof b.wynik === 'number' && jed(b) === jed(o)).reverse();
    arkusz(o.nazwa, `${l.length > 1 ? wykLinia(l.map(b => ({ data: b.data, y: b.wynik })), o.jedn || '', null, o.od != null || o.do != null ? [o.od, o.do] : null) + '' + (o.od != null || o.do != null ? '<div class="maly">Zielone pole to norma z ostatniego wydruku.</div>' : '') : ''}${h.map(b => wierszWyniku(b, dzienTxt(b.data))).join('')}`);
  },
};
const FORMY = {
  login: async (f, form) => {
    const b = form.querySelector('button'), bl = form.querySelector('#login-blad'); bl.textContent = ''; b.disabled = true; b.textContent = 'Loguję…';
    try { await zaloguj(f.email, f.haslo); document.activeElement?.blur?.(); if (!$('#arkusz').hidden) zamknij(); rysuj(); planujSync(0); }
    catch (e) { bl.textContent = e.message; b.disabled = false; b.textContent = 'Zaloguj'; }
  },
  osoba: f => { const cel = celOk(f.cel); if (!f.imie.trim()) return toast('Wpisz imię'); if (!cel) return toast('Cel: od 1 do 31 treningów'); const o = { id: nid(), imie: f.imie.trim(), cel, celWaga: null, zm: Date.now() }; db.osoby.push(o); db.aktywna = o.id; edycja = null; przerwaStop(); zapisz(); zamknij(); rysuj(); },
  waga: f => {
    const kg = liczba(f.kg); if (!kg || kg < 30 || kg > 300) return toast('Wpisz wagę od 30 do 300 kg'); if (f.data > iso()) return toast('Ta data jest w przyszłości');
    const s = db.wagi.find(w => w.osoba === db.aktywna && w.data === f.data);
    if (s) { s.kg = kg; s.zm = Date.now(); } else db.wagi.push({ id: nid(), osoba: db.aktywna, data: f.data, kg, zm: Date.now() });
    zapisz(); rysuj(); toast(s ? 'Pomiar z tego dnia poprawiony' : 'Waga zapisana');
  },
  ustawienia: f => {
    const cel = celOk(f.cel), cw = liczba(f.celWaga); if (!f.imie.trim()) return toast('Wpisz imię'); if (!cel) return toast('Cel: od 1 do 31 treningów'); if (f.celWaga.trim() && !(cw >= 30 && cw <= 300)) return toast('Docelowa waga: od 30 do 300 kg');
    Object.assign(osoba(), { imie: f.imie.trim(), cel, celWaga: cw, zm: Date.now() }); db.przerwa = +f.przerwa; zapisz(); zamknij(); rysuj(); toast('Ustawienia zapisane');
  },
  wynik: (f, form) => {
    const nazwa = f.nazwa.trim(), n = wynikLiczba(f.wynik), od = wynikLiczba(f.od), gora = wynikLiczba(f.do);
    if (!nazwa) return toast('Wpisz nazwę badania'); if (!f.wynik.trim()) return toast('Wpisz wynik'); if (f.data > iso()) return toast('Ta data jest w przyszłości');
    if ((f.od.trim() && od == null) || (f.do.trim() && gora == null)) return toast('Norma musi być liczbą'); if (od != null && gora != null && od > gora) return toast('Norma „od” jest większa niż „do”');
    const id = form.dataset.id, w = { id: id || nid(), osoba: db.aktywna, data: f.data, nazwa, wynik: n ?? f.wynik.trim(), jedn: f.jedn.trim(), od, do: gora, uwagi: f.uwagi.trim(), zm: Date.now() };
    if (id) db.badania[db.badania.findIndex(b => b.id === id)] = w; else db.badania.push(w);
    zapisz(); rysuj(); toast(`Zapisane: ${nazwa}`);
    if (f.dalej) { formWynik(null, f.data); $('#b-nazwa').focus(); } else zamknij();
  },
  cwiczenie: f => {
    const nazwa = f.nazwa.trim(); if (!nazwa) return toast('Wpisz nazwę'); if (wszystkieCw().some(c => !c.ukryte && goly(c.nazwa) === goly(nazwa))) return toast('Takie ćwiczenie już jest na liście');
    const c = { id: nid(), nazwa, partia: f.partia, typ: f.typ, zm: Date.now() }; db.cwiczenia.push(c); zapisz();
    if (cel && biezacy()) AKCJE['dodaj-cw']({ id: c.id }); else { zamknij(); rysuj(); }
  },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a],[data-tab]'); if (!b) return;
  if (b.dataset.tab) { if (edycja && !zapiszEdycje()) return; tab = b.dataset.tab; rysuj(); scrollTo(0, 0); return; }
  AKCJE[b.dataset.a]?.(b.dataset);
});
document.addEventListener('submit', e => { e.preventDefault(); FORMY[e.target.dataset.f]?.(Object.fromEntries(new FormData(e.target, e.submitter)), e.target); });
document.addEventListener('input', e => {
  const x = e.target, d = x.dataset;
  if (d.o && odczyt) { const w = odczyt.w[d.i]; w[d.o] = d.o === 'tak' ? x.checked : x.value; $(`[data-opis="${d.i}"]`).innerHTML = opisOdczytu(w); }
  if (x.id === 'szukaj') { szukaj = x.value; listaWyboru(); }
  if (d.s) { biezacy().poz[d.i].serie[d.j][d.s] = liczba(x.value); zapisz(); } // zapis przy każdym znaku, nic nie ginie
});
document.addEventListener('change', e => {
  const x = e.target, d = x.dataset;
  if (x.id === 'b-nazwa' && !x.form.dataset.id) { // jednostka i norma jak ostatnio, do sprawdzenia z wydrukiem
    const o = badanieHist(x.value.trim())[0], p = x.form.elements;
    if (o && !p.jedn.value && !p.od.value && !p.do.value) { p.jedn.value = o.jedn || ''; p.od.value = pl(o.od); p.do.value = pl(o.do); toast('Jednostka i norma jak ostatnio, sprawdź z wydrukiem'); }
  }
  if (d.s) x.value = pl(biezacy().poz[d.i].serie[d.j][d.s]);
  if (x.id === 'o-data' && odczyt) { if (!x.value || x.value > iso()) x.value = odczyt.w[0].data; else { const st = odczyt.w[0].data; odczyt.brakDaty = false; odczyt.w.forEach(w => { if (w.data === st) w.data = x.value; }); przeglad(); } }
  if (x.id === 'fotka' && x.files[0]) { const f = x.files[0]; x.value = ''; dodajFoto(f); }
  if (x.id === 'wydruk' && x.files.length) { const l = [...x.files]; x.value = ''; czytajPliki(l); }
  if (d.pole === 'data') { if (x.value && x.value <= iso()) { biezacy().data = x.value; zapisz(); rysuj(); } else x.value = biezacy().data; }
  if (x.id === 'plik' && x.files[0]) x.files[0].text().then(t => { polacz(JSON.parse(t)); edycja = null; zapisz(); zamknij(); rysuj(); toast('Kopia wczytana'); }).catch(() => toast('To nie jest plik kopii z tej aplikacji')).finally(() => x.value = '');
});
document.addEventListener('focusin', e => { if (e.target.dataset.s) e.target.select(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#arkusz').hidden) zamknij(); });

document.querySelectorAll('[data-wersja]').forEach(e => e.textContent = WERSJA);
rysuj(); planujSync(0);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const mial = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (mial && !['INPUT', 'SELECT'].includes(document.activeElement.tagName) && $('#przerwa').hidden) location.reload(); });
}
