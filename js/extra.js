'use strict';
/* Etapas 2 e 3. Funções chamadas pelo roteador em app.js. */
const FEELINGS = [['1f642','Bem'],['1f622','Triste'],['1f621','Bravo'],['1f628','Com medo'],['1f971','Cansado']];
const LEVELS = ['Pouco','Médio','Muito'];
let ticker = null, recorder = null;

function cleanup() {
  clearInterval(ticker); ticker = null;
  if (recorder && recorder.state !== 'inactive') recorder.stop();
}
function stopAudio() { if (current) { current.pause(); current = null; } }
let current = null;
function sayCard(c) {
  if (!state.voice) return;
  stopAudio();
  if (c.audio) { current = new Audio(c.audio); current.play().catch(() => speak(c.phrase)); }
  else speak(c.phrase);
}
const pic = (item) => item.photo ? h('img', { src:item.photo, alt:'', className:'photo' }) : img(item.icon);
const today = () => new Date().toLocaleDateString('sv');
const tile = (code, label, onclick, cls = 'mid') => h('button', { type:'button', className:cls, onclick }, img(code), label);

/* ---------- sentimentos e termômetro ---------- */
function feelings() {
  return [ header('Como estou me sentindo'),
    h('div', { className:'grid' }, FEELINGS.map(([code, label], i) =>
      tile(code, label, () => go('termometro/' + i), 'c' + (i % 4)))), sos() ];
}
function thermometer(i) {
  const f = FEELINGS[i];
  if (!f) return feelings();
  const pick = (n) => {
    record(`${f[1]}: ${LEVELS[n]}`);
    if (i === '0') go('inicio'); else go(n === 2 ? 'ajuda' : 'acalmar');
  };
  return [ header(f[1], 'sentimentos'),
    h('div', { className:'show' }, img(f[0]), h('strong', {}, 'Quanto?')),
    h('div', { className:'stack' }, LEVELS.map((label, n) =>
      h('button', { type:'button', className:'level l' + n, onclick:() => pick(n) }, `${n + 1} · ${label}`))), sos() ];
}

/* ---------- acalmar ---------- */
function calm() {
  return [ header('Hora de acalmar'),
    h('div', { className:'stack' },
      tile('1f9d8', 'Respirar', () => { record('Respirar'); go('respirar'); }),
      tile('23f8', 'Pausa com tempo', () => go('pausa'))),
    state.helps.trim() ? h('div', { className:'plan' }, h('h2', {}, 'O que me ajuda'), h('p', {}, state.helps)) : null, sos() ];
}
function breathe() {
  const circle = h('div', { className:'circle in' });
  const label = h('p', { className:'phase', role:'status' }, 'Puxe o ar');
  let s = 0;
  ticker = setInterval(() => {
    s = (s + 1) % 10; // 4 s puxando, 6 s soltando
    const inhale = s < 4;
    circle.className = 'circle ' + (inhale ? 'in' : 'out');
    const text = inhale ? 'Puxe o ar' : 'Solte devagar';
    if (label.textContent !== text) label.textContent = text;
  }, 1000);
  return [ header('Respirar', 'acalmar'), h('div', { className:'breath' }, circle), label, sos() ];
}

/* ---------- temporizador visual (pausa e transição) ---------- */
function countdown(minutes, doneText) {
  const total = minutes * 60000, end = Date.now() + total;
  const disc = h('div', { className:'disc', role:'img', 'aria-label':'Tempo restante' });
  const text = h('p', { className:'phase', role:'status' });
  let lock = null;
  navigator.wakeLock?.request('screen').then(l => { if (ticker) lock = l; else l.release(); }).catch(() => {});
  const tick = () => {
    const left = Math.max(0, end - Date.now());
    disc.style.background = `conic-gradient(var(--pri) ${left / total * 360}deg, var(--line) 0)`;
    const sec = Math.ceil(left / 1000);
    text.textContent = left ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : doneText;
    if (!left) { clearInterval(ticker); speak(doneText); navigator.vibrate?.(400); lock?.release(); }
  };
  ticker = setInterval(tick, 500);
  tick();
  return h('div', {}, disc, text);
}
function timerScreen(title, back, doneText) {
  const box = h('div', { className:'stack' });
  box.append(...[1, 3, 5, 10].map(m => btn(`${m} minuto${m > 1 ? 's' : ''}`, () => {
    clearInterval(ticker);
    box.replaceChildren(countdown(m, doneText), btn('Parar', render));
  })));
  return [ header(title, back), box, sos() ];
}

/* ---------- rotina, primeiro/depois, fichas ---------- */
function routineScreen() {
  if (state.doneDay !== today()) { state.done = []; state.doneDay = today(); save(); }
  const toggle = (id) => {
    state.done = state.done.includes(id) ? state.done.filter(x => x !== id) : [...state.done, id];
    const all = state.routine.length && state.routine.every(s => state.done.includes(s.id));
    if (all && state.tokenDay !== today()) {
      state.tokenDay = today(); state.tokens = Math.min(state.tokens + 1, state.goal);
      record('Rotina completa'); speak('Rotina completa. Você ganhou uma ficha.');
    }
    save(); render();
  };
  return [ header('Minha rotina'),
    h('div', { className:'stack' },
      btn('Primeiro e depois', () => go('primeiro')),
      btn('Avisar troca de atividade', () => go('transicao')),
      state.routine.map(s => h('button', { type:'button', className:'row' + (state.done.includes(s.id) ? ' done' : ''),
        'aria-pressed':String(state.done.includes(s.id)), onclick:() => toggle(s.id) },
        img(s.icon), h('span', {}, s.title), state.done.includes(s.id) ? '✓ Feito' : ''))),
    state.routine.length ? null : h('p', {}, 'Nenhuma atividade. Um adulto pode criar na área com cadeado.'),
    h('div', { className:'plan' }, h('h2', {}, `Fichas: ${state.tokens} de ${state.goal}`),
      h('div', { className:'tokens' }, Array.from({ length:state.goal }, (_, i) =>
        h('img', { src:'img/2b50.svg', alt:'', className:i < state.tokens ? '' : 'off' }))),
      state.reward ? h('p', {}, (state.tokens >= state.goal ? 'Você conseguiu: ' : 'Prêmio: ') + state.reward) : null),
    sos() ];
}
function firstThen() {
  const { first, then, firstDone } = state.ft;
  const box = (label, item, off) => h('div', { className:'show c' + (label === 'Primeiro' ? 0 : 1) + (off ? ' done' : '') },
    h('p', {}, label), img(item.icon), h('strong', {}, item.title || 'A definir'));
  return [ header('Primeiro e depois', 'rotina'),
    box('Primeiro', first, firstDone), box('Depois', then, false),
    btn(firstDone ? 'Recomeçar' : 'Terminei o primeiro', () => {
      state.ft.firstDone = !firstDone; save();
      if (!firstDone) speak('Muito bem. Agora: ' + then.title);
      render();
    }), sos() ];
}

/* ---------- área do adulto: blocos extras ---------- */
function shrink(file) {
  return new Promise((ok, fail) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const k = Math.min(1, 400 / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.75));
    };
    im.onerror = fail;
    im.src = url; // data: é montado só após reduzir
  });
}
function mediaFields(c) {
  const msg = h('p', { className:'msg', role:'status' });
  const preview = h('div', {});
  const show = () => preview.replaceChildren(...(c.photo ? [h('img', { src:c.photo, alt:'Foto do cartão', className:'photo' })] : []));
  show();
  const file = h('input', { type:'file', accept:'image/*', onchange:async (e) => {
    picking = false;
    const f = e.target.files[0];
    if (!f) return;
    try { c.photo = await shrink(f); show(); msg.textContent = 'Foto pronta. Toque em Salvar.'; }
    catch { msg.textContent = 'Não foi possível abrir a foto.'; }
  } });
  const rec = btn('Gravar voz (até 8 s)', async () => {
    if (recorder?.state === 'recording') { recorder.stop(); return; }
    try {
      picking = true;
      const stream = await navigator.mediaDevices.getUserMedia({ audio:true });
      picking = false;
      if (!rec.isConnected) { stream.getTracks().forEach(t => t.stop()); return; }
      const parts = [], r = new MediaRecorder(stream, { audioBitsPerSecond:32000 });
      recorder = r;
      r.ondataavailable = (e) => parts.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        const reader = new FileReader();
        reader.onload = () => { c.audio = reader.result; msg.textContent = 'Voz gravada. Toque em Salvar.'; };
        reader.readAsDataURL(new Blob(parts, { type:r.mimeType }));
        rec.textContent = 'Gravar voz (até 8 s)';
      };
      r.start(); rec.textContent = 'Parar gravação';
      setTimeout(() => { if (r.state === 'recording') r.stop(); }, 8000);
    } catch { picking = false; msg.textContent = 'Microfone indisponível ou sem permissão.'; }
  });
  return h('div', { className:'stack' },
    h('strong', {}, 'Foto (substitui o ícone)'), preview,
    btn('Escolher foto', () => { picking = true; file.click(); }), file,
    btn('Remover foto', () => { c.photo = ''; show(); }),
    h('strong', {}, 'Voz própria'), rec,
    btn('Ouvir gravação', () => { if (c.audio) new Audio(c.audio).play(); else msg.textContent = 'Sem gravação.'; }),
    btn('Remover gravação', () => { c.audio = ''; msg.textContent = 'Removida. Toque em Salvar.'; }), msg);
}
const iconSelect = (item) => h('select', { 'aria-label':'Ícone', onchange:(e) => { item.icon = e.target.value; save(); render(); } },
  ICONS.map(code => h('option', { value:code, selected:code === item.icon }, String.fromCodePoint(parseInt(code, 16)))));
const textInput = (label, value, max, onchange) => h('label', {}, label,
  h('input', { value, maxLength:max, onchange:(e) => { onchange(e.target.value.trim()); save(); } }));
const area = (label, value, onchange) => h('label', {}, label,
  h('textarea', { rows:3, maxLength:300, value, onchange:(e) => { onchange(e.target.value); save(); } }));

function adminExtra() {
  const move = (i) => { const r = state.routine; [r[i - 1], r[i]] = [r[i], r[i - 1]]; save(); render(); };
  const item = (label, obj) => h('div', { className:'stack' }, textInput(label, obj.title, 40, v => { obj.title = v; state.ft.firstDone = false; }), iconSelect(obj));
  return [
    h('h2', {}, 'Preferências sensoriais'),
    h('div', { className:'stack' }, area('O que ajuda', state.helps, v => { state.helps = v; }),
      area('O que incomoda', state.hurts, v => { state.hurts = v; })),
    h('h2', {}, 'Rotina'),
    h('div', { className:'stack' },
      state.routine.map((s, i) => h('div', { className:'plan stack' },
        textInput(`Atividade ${i + 1}`, s.title, 40, v => { s.title = v; }), iconSelect(s),
        i ? btn('Subir', () => move(i)) : null,
        btn('Remover', () => { state.routine.splice(i, 1); save(); render(); }, 'danger'))),
      state.routine.length < 20 ? btn('+ Atividade', () => {
        state.routine.push({ id:crypto.randomUUID(), title:'Nova atividade', icon:'1f4cb' }); save(); render();
      }) : null),
    h('h2', {}, 'Primeiro e depois'),
    h('div', { className:'stack' }, item('Primeiro', state.ft.first), item('Depois', state.ft.then)),
    h('h2', {}, `Fichas (${state.tokens} de ${state.goal})`),
    h('p', { className:'mut' }, 'Entregue logo após o comportamento. Pedido de ajuda é atendido sem exigir nem retirar fichas.'),
    h('div', { className:'stack' },
      btn('+ 1 ficha', () => set('tokens', Math.min(state.tokens + 1, state.goal))),
      btn('Zerar fichas (prêmio entregue)', () => set('tokens', 0)),
      select('Meta', String(state.goal), [3, 5, 8, 10].map(n => [String(n), `${n} fichas`]), v => {
        state.goal = Number(v); set('tokens', Math.min(state.tokens, state.goal));
      }),
      textInput('Prêmio combinado', state.reward, 60, v => { state.reward = v; })),
    h('h2', {}, 'Registro ABC'),
    h('div', { className:'stack' }, btn(`Abrir registro (${state.abc.length})`, () => go('abc')))
  ];
}

function abcScreen() {
  const entry = { a:'', b:'', c:'', n:1 };
  const f = (label, key) => h('label', {}, label, h('textarea', { rows:2, maxLength:300, required:true, oninput:(e) => { entry[key] = e.target.value; } }));
  const csv = () => {
    // apóstrofo evita que planilhas executem texto como fórmula
    const q = (v) => `"${String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
    const rows = [['Data','Antecedente','Comportamento','Consequência','Intensidade'],
      ...state.abc.map(e => [new Date(e.t).toLocaleString('pt-BR'), e.a, e.b, e.c, LEVELS[e.n]])];
    download('\ufeff' + rows.map(r => r.map(q).join(';')).join('\r\n'), 'text/csv', 'acproject-abc.csv');
  };
  return [ header('Registro ABC', 'adulto'),
    h('form', { className:'stack', onsubmit:(e) => {
      e.preventDefault();
      state.abc.push({ t:Date.now(), ...entry });
      state.abc = state.abc.slice(-500);
      if (save()) render();
    } },
      f('Antecedente (o que aconteceu antes)', 'a'), f('Comportamento (o que a pessoa fez)', 'b'), f('Consequência (o que aconteceu depois)', 'c'),
      select('Intensidade', '1', LEVELS.map((l, i) => [String(i), l]), v => { entry.n = Number(v); }),
      h('button', { type:'submit', className:'c0' }, 'Registrar')),
    h('p', { className:'mut' }, 'Descreva o que foi observado, sem interpretar.'),
    state.abc.length ? btn('Exportar planilha (CSV)', csv) : null,
    h('ul', {}, state.abc.map((e, i) => h('li', {},
      h('p', {}, `${new Date(e.t).toLocaleString('pt-BR')} · ${LEVELS[e.n]}`),
      h('p', {}, `A: ${e.a}`), h('p', {}, `B: ${e.b}`), h('p', {}, `C: ${e.c}`),
      btn('Apagar', () => { if (confirm('Apagar este registro?')) { state.abc.splice(i, 1); save(); render(); } }, 'danger'))).reverse()) ];
}
