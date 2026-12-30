'use strict';
const KEY = 'acproject.v1';
const ICONS = ['1fac2','1f507','1f917','1f622','1f6bd','1f4a7','1f34e','23f8','1f6cf','1f3a7','1f4a1','1f912','1f915','1f621','1f628','1f92f','1f6b6','1f333','1f4ac','1f9f8','1f4d6','2753',
  '1f642','1f971','1faa5','1f455','1f37d','1f392','1f6bf','1f4da','1f3ae','1f634','2b50','1f9d8','1f4cb'];
const MAX_ACTIVE = 4;

const DEFAULTS = {
  cards: [
    { id:'pausa', title:'Preciso de uma pausa', phrase:'Estou sobrecarregado. Preciso de uma pausa em um lugar quieto.', icon:'23f8', active:true,
      doThis:'Leve para um lugar calmo.\nFale pouco e devagar.\nDê tempo.', avoid:'Fazer muitas perguntas.\nExigir que explique agora.' },
    { id:'barulho', title:'Muito barulho', phrase:'O som está alto demais para mim. Podemos ir para um lugar mais silencioso?', icon:'1f507', active:true,
      doThis:'Reduza o som ou saia do local.\nOfereça fone ou abafador, se a pessoa usar.', avoid:'Falar alto.\nInsistir para ficar mais um pouco.' },
    { id:'abraco', title:'Quero um abraço', phrase:'Pode me dar um abraço?', icon:'1fac2', active:true,
      doThis:'Aproxime-se com calma.\nPare assim que a pessoa se afastar.', avoid:'Segurar ou apertar sem a pessoa querer.' },
    { id:'mal', title:'Não estou bem', phrase:'Não estou bem. Preciso de ajuda. Pode chamar um adulto de confiança?', icon:'1f622', active:true,
      doThis:'Fique por perto.\nVerifique se há dor, mal-estar ou perigo.\nSe houver risco, ligue 192.', avoid:'Deixar a pessoa sozinha.\nDar bronca.' }
  ],
  speech: 'Agora não consigo falar. Eu estou ouvindo. Por favor, espere um pouco.',
  style: 'crianca', theme: 'auto', voice: true, voiceName: '', rate: 0.9,
  log: [], auth: null,
  helps: '', hurts: '', abc: [], done: [], doneDay: '', tokens: 0, tokenDay: '', goal: 5, reward: '',
  routine: [
    { id:'r1', title:'Escovar os dentes', icon:'1faa5' },
    { id:'r2', title:'Trocar de roupa', icon:'1f455' },
    { id:'r3', title:'Arrumar a mochila', icon:'1f392' }
  ],
  ft: { first:{ title:'Lição', icon:'1f4da' }, then:{ title:'Jogo', icon:'1f3ae' }, firstDone:false }
};

let state = load();
let unlocked = false;
let picking = false;
let resetting = false; // novo PIN liberado; o antigo vale até salvar o novo
const app = document.getElementById('app');

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.cards)) return { ...structuredClone(DEFAULTS), ...s };
  } catch {}
  return structuredClone(DEFAULTS);
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
  catch { alert('Não foi possível salvar neste celular.'); return false; }
}

/* DOM sem innerHTML: texto do usuário nunca vira HTML */
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter(x => x !== null && x !== false && x !== undefined));
  return el;
}
const img = (code) => h('img', { src:`img/${code}.svg`, alt:'' });
const btn = (label, onclick, cls = '') => h('button', { type:'button', className:cls, onclick }, label);
const go = (r) => { if (location.hash === '#' + r) render(); else location.hash = r; };
const header = (title, back = 'inicio') => h('header', {},
  h('button', { type:'button', className:'icon', onclick:() => go(back), 'aria-label':'Voltar' }, '←'), h('h1', {}, title));
const sos = () => h('button', { type:'button', className:'sos', onclick:() => go('ajuda') }, img('1f198'), 'Ajuda');

function speak(text) {
  if (!state.voice || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'pt-BR';
  u.rate = state.rate;
  const v = speechSynthesis.getVoices().find(x => x.name === state.voiceName);
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}
function record(label) {
  state.log.push({ t:Date.now(), label });
  if (state.log.length > 1000) state.log = state.log.slice(-1000);
  save();
}
const active = () => state.cards.filter(c => c.active).slice(0, MAX_ACTIVE);

/* ---------- telas da criança ---------- */
function home() {
  return [
    h('header', {}, h('h1', {}, 'ACProject'),
      h('button', { type:'button', className:'icon', onclick:() => go('adulto'), 'aria-label':'Área do Adulto' }, img('1f512'))),
    h('div', { className:'stack' },
      h('button', { type:'button', className:'big', onclick:() => go('ajuda') }, img('1f198'), 'Ajuda'),
      h('div', { className:'grid menu' },
        tile('1f642', 'Sentimentos', () => go('sentimentos')),
        tile('1f9d8', 'Acalmar', () => go('acalmar')),
        tile('1f4cb', 'Rotina', () => go('rotina')),
        tile('1f4ac', 'Não consigo falar', () => { record('Não consigo falar'); go('falar'); })))
  ];
}
function help() {
  return [ header('Ajuda'),
    h('div', { className:'grid' }, active().map((c, i) =>
      h('button', { type:'button', className:'c' + i, onclick:() => { record(c.title); sayCard(c); go('cartao/' + c.id); } },
        pic(c), c.title))),
    active().length ? null : h('p', {}, 'Nenhum cartão ativo. Chame um adulto.') ];
}
function cardView(id) {
  const c = state.cards.find(x => x.id === id);
  if (!c) return help();
  const i = Math.max(0, active().indexOf(c));
  const plan = h('div', { className:'plan', hidden:true },
    h('h2', {}, 'Faça'), h('p', {}, c.doThis || 'Sem orientação cadastrada.'),
    h('h2', {}, 'Evite'), h('p', {}, c.avoid || 'Sem orientação cadastrada.'),
    state.helps.trim() ? [h('h2', {}, 'Ajuda esta pessoa'), h('p', {}, state.helps)] : [],
    state.hurts.trim() ? [h('h2', {}, 'Incomoda esta pessoa'), h('p', {}, state.hurts)] : []);
  return [ header(c.title, 'ajuda'),
    h('div', { className:'show c' + i }, pic(c), h('strong', {}, c.phrase)),
    h('div', { className:'stack' },
      state.voice ? btn('Ouvir de novo', () => sayCard(c)) : null,
      btn('Para o adulto', () => { plan.hidden = !plan.hidden; })),
    plan, sos() ];
}
function cantSpeak() {
  return [ header('Não consigo falar'),
    h('div', { className:'show c0' }, img('1f4ac'), h('strong', {}, state.speech)),
    state.voice ? btn('Falar em voz alta', () => speak(state.speech)) : null,
    sos() ];
}

/* ---------- PIN ---------- */
async function hash(text, salt) {
  const data = new TextEncoder().encode(salt + ':' + text);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
const norm = (s) => s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const field = (label, props) => { const input = h('input', props); return { input, el:h('label', {}, label, input) }; };
const pinField = (label) => field(label, { type:'password', inputMode:'numeric', maxLength:4, autocomplete:'off' });

function form(title, parts, submit, extra = null) {
  const msg = h('p', { className:'msg', role:'alert' });
  return [ header(title),
    h('form', { className:'stack', onsubmit: async (e) => { e.preventDefault(); msg.textContent = (await submit()) || ''; } },
      parts, msg, h('button', { type:'submit' }, 'Continuar'), extra) ];
}
function createPin() {
  const a = pinField('Crie um PIN de 4 números'), b = pinField('Repita o PIN');
  const q = field('Pergunta de recuperação', { placeholder:'Ex.: nome do meu primeiro animal', maxLength:100 });
  const r = field('Resposta', { autocomplete:'off', maxLength:100 });
  return form('Área do Adulto', [a.el, b.el, q.el, r.el], async () => {
    if (!/^\d{4}$/.test(a.input.value)) return 'O PIN precisa ter 4 números.';
    if (a.input.value !== b.input.value) return 'Os PINs são diferentes.';
    if (!q.input.value.trim() || !r.input.value.trim()) return 'Preencha a pergunta e a resposta.';
    const salt = crypto.randomUUID();
    state.auth = { salt, pin:await hash(a.input.value, salt), question:q.input.value.trim(), answer:await hash(norm(r.input.value), salt) };
    save(); resetting = false; unlocked = true; render();
  });
}
function login() {
  const a = pinField('PIN');
  return form('Área do Adulto', [a.el], async () => {
    if (await hash(a.input.value, state.auth.salt) !== state.auth.pin) { a.input.value = ''; return 'PIN incorreto.'; }
    unlocked = true; render();
  }, btn('Esqueci o PIN', () => go('recuperar')));
}
function recover() {
  if (!state.auth) return createPin();
  const r = field(state.auth.question, { autocomplete:'off' });
  return form('Recuperar PIN', [r.el], async () => {
    if (await hash(norm(r.input.value), state.auth.salt) !== state.auth.answer) return 'Resposta incorreta.';
    resetting = true; go('adulto');
  });
}

/* ---------- Área do Adulto ---------- */
const select = (label, value, options, onchange) => h('label', {}, label,
  h('select', { onchange:(e) => onchange(e.target.value) },
    options.map(([v, t]) => h('option', { value:v, selected:v === value }, t))));
const set = (key, value) => { state[key] = value; save(); render(); };

function admin() {
  const speech = h('textarea', { rows:3, maxLength:200, value:state.speech,
    onchange:(e) => { state.speech = e.target.value.trim() || DEFAULTS.speech; save(); } });
  const voices = ('speechSynthesis' in window ? speechSynthesis.getVoices() : []).filter(v => v.lang.toLowerCase().startsWith('pt'));
  const counts = {};
  state.log.forEach(e => { counts[e.label] = (counts[e.label] || 0) + 1; });
  const file = h('input', { type:'file', accept:'.json,application/json', onchange:importBackup });

  return [ header('Área do Adulto'),
    h('h2', {}, `Cartões (${active().length} de ${MAX_ACTIVE} ativos)`),
    h('div', { className:'stack' },
      state.cards.map(c => h('button', { type:'button', className:'row', onclick:() => go('editar/' + c.id) },
        pic(c), h('span', {}, c.title), c.active ? 'Ativo' : 'Oculto')),
      btn('+ Novo cartão', () => go('editar/novo'))),
    h('h2', {}, 'Não consigo falar'), h('label', {}, 'Frase mostrada', speech),
    adminExtra(),
    h('h2', {}, 'Aparência'),
    h('div', { className:'stack' },
      select('Estilo', state.style, [['crianca','Infantil (8 a 11 anos)'], ['teen','Teen (12 a 18 anos)']], v => set('style', v)),
      select('Tema', state.theme, [['auto','Automático'], ['claro','Claro'], ['escuro','Escuro'], ['baixo','Baixo estímulo']], v => set('theme', v))),
    h('h2', {}, 'Voz'),
    h('div', { className:'stack' },
      select('Falar os cartões', String(state.voice), [['true','Sim'], ['false','Não']], v => set('voice', v === 'true')),
      select('Voz do celular', state.voiceName, [['','Padrão'], ...voices.map(v => [v.name, v.name])], v => set('voiceName', v)),
      select('Velocidade', String(state.rate), [['0.7','Lenta'], ['0.9','Normal'], ['1.1','Rápida']], v => set('rate', Number(v))),
      btn('Testar voz', () => speak('Esta é a voz do aplicativo.'))),
    h('h2', {}, 'Registro de uso'),
    Object.keys(counts).length ? h('ul', {}, Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, n]) => h('li', {}, `${k}: ${n}`)))
      : h('p', { className:'mut' }, 'Nenhum uso registrado.'),
    state.log.length ? h('details', {}, h('summary', {}, 'Últimos 50 registros'),
      h('ul', {}, state.log.slice(-50).reverse().map(e => h('li', {}, `${new Date(e.t).toLocaleString('pt-BR')} · ${e.label}`)))) : null,
    h('div', { className:'stack' }, state.log.length ? btn('Apagar registro', () => { if (confirm('Apagar todo o registro?')) set('log', []); }, 'danger') : null),
    h('h2', {}, 'Backup'),
    h('p', { className:'mut' }, 'O arquivo contém cartões, fotos, gravações, rotina e registros. Guarde em local seguro.'),
    h('div', { className:'stack' }, btn('Exportar backup', exportBackup),
      btn('Importar backup', () => { picking = true; file.click(); }), file),
    h('h2', {}, 'PIN'),
    h('div', { className:'stack' },
      btn('Trocar PIN', () => { if (confirm('Criar um novo PIN agora?')) { resetting = true; render(); } }),
      btn('Bloquear e sair', () => go('inicio'))),
    h('h2', {}, 'Sobre'),
    h('p', { className:'mut' }, 'Este app apoia a comunicação. Não substitui acompanhamento profissional. Os dados ficam só neste celular. Ícones: Twemoji (CC BY 4.0). Fonte: Atkinson Hyperlegible (OFL).') ];
}
function editCard(id) {
  const old = state.cards.find(c => c.id === id);
  const c = old ? { ...old } : { id:crypto.randomUUID(), title:'', phrase:'', icon:'2753', doThis:'', avoid:'', photo:'', audio:'', active:active().length < MAX_ACTIVE };
  const text = (label, key, max, rows) => h('label', {}, label,
    h(rows ? 'textarea' : 'input', { value:c[key], maxLength:max, ...(rows ? { rows } : {}), oninput:(e) => { c[key] = e.target.value; } }));
  const icons = h('div', { className:'icons' }, ICONS.map(code =>
    h('button', { type:'button', 'aria-label':'Ícone', 'aria-pressed':String(code === c.icon), onclick:(e) => {
      c.icon = code;
      [...icons.children].forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
    } }, img(code))));
  const msg = h('p', { className:'msg', role:'alert' });
  const submit = (e) => {
    e.preventDefault();
    if (!c.title.trim() || !c.phrase.trim()) { msg.textContent = 'Preencha o título e a frase.'; return; }
    if (c.active && state.cards.filter(x => x.active && x.id !== c.id).length >= MAX_ACTIVE) {
      msg.textContent = `Máximo de ${MAX_ACTIVE} cartões ativos. Oculte outro antes.`; return;
    }
    if (old) Object.assign(old, c); else state.cards.push(c);
    if (save()) go('adulto');
  };
  return [ header(old ? 'Editar cartão' : 'Novo cartão', 'adulto'),
    h('form', { className:'stack', onsubmit:submit },
      text('Título curto', 'title', 30), text('Frase falada', 'phrase', 160, 3),
      h('strong', {}, 'Ícone'), icons, mediaFields(c),
      text('Plano do adulto: faça', 'doThis', 300, 4), text('Plano do adulto: evite', 'avoid', 300, 3),
      h('label', { className:'check' }, h('input', { type:'checkbox', checked:c.active, onchange:(e) => { c.active = e.target.checked; } }), 'Mostrar na tela de Ajuda'),
      msg, h('button', { type:'submit', className:'c0' }, 'Salvar'),
      old ? btn('Apagar cartão', () => {
        if (!confirm('Apagar este cartão?')) return;
        state.cards = state.cards.filter(x => x.id !== c.id); save(); go('adulto');
      }, 'danger') : null) ];
}

/* ---------- backup ---------- */
function exportBackup() {
  const { auth, ...data } = state;
  download(JSON.stringify(data, null, 2), 'application/json', `acproject-backup-${today()}.json`);
}
function download(content, type, name) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  h('a', { href:url, download:name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const str = (v, max) => String(v ?? '').slice(0, max);
function step(x, withId) {
  const out = { title:str(x?.title, 40), icon:ICONS.includes(x?.icon) ? x.icon : '1f4cb' };
  if (withId) out.id = /^[\w-]{1,40}$/.test(x?.id) ? x.id : crypto.randomUUID();
  return out;
}
function sanitize(d) {
  if (!d || !Array.isArray(d.cards)) throw new Error('formato');
  let on = 0;
  return {
    cards:d.cards.slice(0, 50).map(c => ({
      id:/^[\w-]{1,40}$/.test(c.id) ? c.id : crypto.randomUUID(),
      title:str(c.title, 30), phrase:str(c.phrase, 160), doThis:str(c.doThis, 300), avoid:str(c.avoid, 300),
      icon:ICONS.includes(c.icon) ? c.icon : '2753',
      photo:/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(c.photo) ? c.photo : '',
      audio:/^data:audio\/[\w.+-]+(;codecs=[\w.,"-]+)?;base64,[A-Za-z0-9+/=]+$/.test(c.audio) ? c.audio : '', active:c.active === true && ++on <= MAX_ACTIVE })),
    speech:str(d.speech, 200) || DEFAULTS.speech,
    style:d.style === 'teen' ? 'teen' : 'crianca',
    theme:['auto','claro','escuro','baixo'].includes(d.theme) ? d.theme : 'auto',
    voice:d.voice !== false, voiceName:str(d.voiceName, 100),
    rate:[0.7, 0.9, 1.1].includes(d.rate) ? d.rate : 0.9,
    helps:str(d.helps, 300), hurts:str(d.hurts, 300), reward:str(d.reward, 60),
    goal:[3, 5, 8, 10].includes(d.goal) ? d.goal : 5,
    tokens:Number.isInteger(d.tokens) ? Math.max(0, Math.min(d.tokens, 10)) : 0,
    tokenDay:str(d.tokenDay, 10), doneDay:str(d.doneDay, 10),
    done:(Array.isArray(d.done) ? d.done : []).slice(0, 20).map(x => str(x, 40)),
    routine:(Array.isArray(d.routine) ? d.routine : DEFAULTS.routine).slice(0, 20).map(x => step(x, true)),
    ft:{ first:step(d.ft?.first), then:step(d.ft?.then), firstDone:d.ft?.firstDone === true },
    abc:(Array.isArray(d.abc) ? d.abc : []).slice(-500).filter(e => e && Number.isFinite(e.t))
      .map(e => ({ t:e.t, a:str(e.a, 300), b:str(e.b, 300), c:str(e.c, 300), n:[0, 1, 2].includes(e.n) ? e.n : 1 })),
    log:(Array.isArray(d.log) ? d.log : []).slice(-1000).filter(e => e && Number.isFinite(e.t)).map(e => ({ t:e.t, label:str(e.label, 30) }))
  };
}
async function importBackup(e) {
  picking = false;
  const f = e.target.files[0];
  if (!f) return;
  try {
    const data = sanitize(JSON.parse(await f.text()));
    if (!confirm('Substituir os dados atuais pelo backup?')) return;
    state = { ...data, auth:state.auth };
    if (save()) { render(); alert('Backup importado.'); }
  } catch { alert('Arquivo inválido.'); }
}

/* ---------- rotas ---------- */
function render() {
  cleanup();
  const [route, id] = location.hash.slice(1).split('/');
  const isAdmin = ['adulto', 'editar', 'abc'].includes(route);
  if (!isAdmin) { unlocked = false; if (route !== 'recuperar') resetting = false; }
  document.documentElement.dataset.theme = state.theme;
  document.documentElement.dataset.style = state.style;
  let view;
  if (isAdmin) view = !state.auth || resetting ? createPin() : !unlocked ? login() : route === 'editar' ? editCard(id) : route === 'abc' ? abcScreen() : admin();
  else if (route === 'ajuda') view = help();
  else if (route === 'cartao') view = cardView(id);
  else if (route === 'falar') view = cantSpeak();
  else if (route === 'recuperar') view = recover();
  else if (route === 'sentimentos') view = feelings();
  else if (route === 'termometro') view = thermometer(id);
  else if (route === 'acalmar') view = calm();
  else if (route === 'respirar') view = breathe();
  else if (route === 'pausa') view = timerScreen('Pausa', 'acalmar', 'A pausa terminou');
  else if (route === 'rotina') view = routineScreen();
  else if (route === 'primeiro') view = firstThen();
  else if (route === 'transicao') view = timerScreen('Trocar de atividade', 'rotina', 'Hora de trocar de atividade');
  else view = home();
  app.replaceChildren(...view.flat().filter(Boolean));
}
addEventListener('hashchange', () => { if (!location.hash.startsWith('#cartao')) stopAudio(); if ('speechSynthesis' in window && !location.hash.startsWith('#cartao')) speechSynthesis.cancel(); render(); scrollTo(0, 0); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && unlocked && !picking) { unlocked = false; go('inicio'); }
  if (!document.hidden) setTimeout(() => { picking = false; }, 1000);
});
if ('speechSynthesis' in window) speechSynthesis.getVoices();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
render();
