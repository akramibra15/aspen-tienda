/* ================= ASPEN Tienda · datos (versión en línea, Supabase) =================
   Mismas funciones que la muestra de Claude, pero conectadas a Supabase.
   Solo usa la clave PÚBLICA: la seguridad la ponen las reglas de la base de datos
   (RLS), la función place_order() y la función "usuarios-tienda" del servidor.   */
(() => {
const T = window.TD, CFG = window.ASPEN_CONFIG || {};
const DOMAIN = CFG.userDomain || 'panel.aspen.com.gt';
const PUBLIC = ['categorias', 'productos'];
let sb = null, ADMIN = false, chan = null;
T.me = null; T.setupNeeded = false;

const mapErr = e => { const m = String(e && (e.message || e.details) || e); if (/row-level security|permission|42501/i.test(m + (e && e.code))) return {user:true, message:'No tienes permiso para esta acción.'}; if (/fetch|network/i.test(m)) return {user:true, message:'Sin conexión con el servidor. Intenta de nuevo.'}; return {user:true, message:m} };
const toList = rows => (rows || []).map(r => ({id:r.id, ...(r.data || {})}));
const store = {categorias:[], productos:[], pedidos:[]};
const publish = () => {
  T.cats = store.categorias.filter(c => typeof c.name === 'string').sort(T.byOrder);
  T.prods = store.productos.filter(p => typeof p.name === 'string');
  T.orders = store.pedidos.filter(o => typeof o.num === 'string').sort((a, b) => String(b.at).localeCompare(String(a.at)));
  T.emit();
};
const userOf = r => ({id:r.id, name:r.name || r.username, user:r.username, role:r.role, active:r.active !== false, last:r.last_login || ''});

async function fetchCol(col){
  const out = [];
  for (let from = 0; ; from += 1000) {
    const r = await sb.from('docs').select('id,data').eq('collection', col).order('id').range(from, from + 999);
    if (r.error) throw mapErr(r.error);
    out.push(...r.data); if (r.data.length < 1000) break;
  }
  return toList(out);
}
async function loadPublic(){
  const [c, p, f] = await Promise.all([fetchCol('categorias'), fetchCol('productos'), sb.from('docs').select('data').eq('collection', 'config').eq('id', 'sitio').maybeSingle()]);
  store.categorias = c; store.productos = p; T.cfg = (f.data && f.data.data) || {};
}
async function loadStaff(){
  const me = await sb.from('perfiles').select('*').eq('id', T.sessionUser.id).maybeSingle();
  T.me = me.data && me.data.active !== false ? userOf(me.data) : null;
  if (!T.me) return;
  const [o, u] = await Promise.all([fetchCol('pedidos'), sb.from('perfiles').select('*').order('name')]);
  store.pedidos = o; T.users = (u.data || []).map(userOf);
  if (!chan) chan = sb.channel('tienda-docs').on('postgres_changes', {event:'*', schema:'public', table:'docs'}, ev => {
    const row = ev.new && ev.new.collection ? ev.new : ev.old, col = row && row.collection; if (!col) return;
    if (col === 'config') { if (ev.eventType !== 'DELETE' && row.id === 'sitio') T.cfg = row.data || {}; T.emit(); return }
    if (!store[col]) return;
    const L = store[col], i = L.findIndex(x => x.id === row.id);
    if (ev.eventType === 'DELETE') { if (i >= 0) L.splice(i, 1) } else { const d = {id:row.id, ...(row.data || {})}; if (i >= 0) L[i] = d; else L.push(d) }
    publish();
  }).subscribe();
}
const reloadUsers = async () => { const u = await sb.from('perfiles').select('*').order('name'); if (!u.error) { T.users = u.data.map(userOf); T.emit() } };

T.start = async (opts = {}) => {
  ADMIN = !!opts.admin;
  if (!CFG.supabaseUrl || !CFG.supabaseAnonKey || !window.supabase) { console.error('Falta config.js o la librería de Supabase.'); T.failed = true; T.emit(); return }
  sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {auth:{persistSession:ADMIN, autoRefreshToken:ADMIN, detectSessionInUrl:false, storageKey:'aspen-tienda-panel'}});
  try {
    await loadPublic();
    if (ADMIN) {
      const s = await sb.auth.getSession(); T.sessionUser = s.data.session ? s.data.session.user : null;
      if (T.sessionUser) await loadStaff();
      if (!T.me) { const r = await sb.rpc('panel_needs_setup'); T.setupNeeded = r.data === true }
    }
    T.ok = true; publish();
  } catch (e) { console.error(e); T.failed = true; T.emit() }
  /* la tienda revisa precios y stock cuando el cliente regresa a la pestaña */
  if (!ADMIN) document.addEventListener('visibilitychange', async () => { if (document.visibilityState === 'visible' && T.ok) { try { await loadPublic(); publish() } catch (e) {} } });
};

/* ---------- escritura (solo el equipo; la base de datos lo verifica) ---------- */
const local = (col, id, data) => { if (col === 'config') { if (id === 'sitio') T.cfg = data; return } const L = store[col]; if (!L) return; const i = L.findIndex(x => x.id === id), d = {id, ...data}; if (i >= 0) L[i] = d; else L.push(d) };
T.set = async (col, id, data) => { const r = await sb.from('docs').upsert({collection:col, id, data}); if (r.error) throw mapErr(r.error); local(col, id, data); publish() };
T.upd = async (col, id, patch) => {
  const cur = col === 'config' ? T.cfg : ((store[col] || []).find(x => x.id === id));
  if (!cur) { const r = await sb.from('docs').select('data').eq('collection', col).eq('id', id).maybeSingle(); if (!r.data) throw {user:true, message:'Ya no existe.'}; return T.set(col, id, {...r.data.data, ...patch}) }
  const {id:_, ...base} = cur; return T.set(col, id, {...base, ...patch});
};
T.del = async (col, id) => { const r = await sb.from('docs').delete().eq('collection', col).eq('id', id); if (r.error) throw mapErr(r.error); if (store[col]) store[col] = store[col].filter(x => x.id !== id); publish() };
T.setCfg = data => T.set('config', 'sitio', {...T.cfg, ...data});
T.assets = true;
T.upload = async blob => {
  const ext = /png/.test(blob.type) ? 'png' : /webp/.test(blob.type) ? 'webp' : 'jpg';
  const path = new Date().toISOString().slice(0, 7) + '/' + (crypto.randomUUID ? crypto.randomUUID() : T.uid('f')) + '.' + ext;
  const r = await sb.storage.from('fotos').upload(path, blob, {contentType:blob.type || 'image/jpeg', cacheControl:'31536000', upsert:false});
  if (r.error) throw mapErr(r.error);
  return sb.storage.from('fotos').getPublicUrl(path).data.publicUrl;
};

/* ---------- pedido desde la tienda: lo arma y valida el servidor ---------- */
T.placeOrder = async (cart, customer, opts) => {
  const r = await sb.rpc('place_order', {p:{items:cart.map(l => ({id:l.id, qty:l.qty, color:l.color || '', combo:l.combo || ''})), customer, ship:opts.ship, pay:opts.pay, notes:opts.notes || ''}});
  if (r.error) { const m = String(r.error.message || ''); throw {user:true, message:/fetch|network/i.test(m) ? 'Sin conexión. Intenta de nuevo.' : m || 'No pudimos registrar tu pedido.'} }
  try { await loadPublic(); publish() } catch (e) {}
  return r.data;
};

/* ---------- acceso al panel (Supabase Auth) ---------- */
const emailOf = u => { u = String(u || '').trim().toLowerCase(); return u.includes('@') ? u : u + '@' + DOMAIN };
const fnErr = async (r, def) => { if (r.error) { let m = ''; try { m = (await r.error.context.json()).error } catch (e) {} return m || def } return r.data && r.data.error ? r.data.error : '' };
T.auth = {
  needsSetup:() => !T.me && T.setupNeeded,
  current:() => T.me,
  signIn:async (user, pw) => {
    const r = await sb.auth.signInWithPassword({email:emailOf(user), password:pw});
    if (r.error) return {error:/invalid|credentials/i.test(r.error.message) ? 'Usuario o contraseña incorrectos.' : /banned/i.test(r.error.message) ? 'Este usuario está desactivado.' : /rate|too many/i.test(r.error.message) ? 'Demasiados intentos. Espera un momento.' : r.error.message};
    T.sessionUser = r.data.user; await loadStaff();
    if (!T.me) { await sb.auth.signOut(); T.sessionUser = null; return {error:'Este usuario no tiene acceso al panel.'} }
    sb.rpc('touch_login').then(() => {}, () => {}); publish(); return {};
  },
  signOut:async () => { try { await sb.auth.signOut() } catch (e) {} T.me = null; T.sessionUser = null; store.pedidos = []; T.users = []; if (chan) { try { sb.removeChannel(chan) } catch (e) {} chan = null } publish() },
  setup:async (name, user, pw) => {
    const r = await sb.functions.invoke('usuarios-tienda', {body:{action:'setup', name, user, password:pw}});
    const e = await fnErr(r, 'No se pudo crear. ¿Ya publicaste la función «usuarios-tienda» en Supabase (PASO 3)?'); if (e) return {error:e};
    T.setupNeeded = false; return T.auth.signIn(user, pw);
  },
  changePw:async (oldPw, newPw) => {
    const v = await sb.auth.signInWithPassword({email:T.sessionUser.email, password:oldPw}); if (v.error) return {error:'La contraseña actual no es correcta.'};
    const r = await sb.auth.updateUser({password:newPw});
    return r.error ? {error:/same|different/i.test(r.error.message) ? 'La nueva contraseña debe ser distinta de la anterior.' : 'No se pudo cambiar: ' + r.error.message} : {};
  },
  saveUser:async u => { const r = await sb.functions.invoke('usuarios-tienda', {body:{action:'save', user:u}}); const e = await fnErr(r, 'No se pudo guardar el usuario.'); if (e) return {error:e}; await reloadUsers(); return {} },
  deleteUser:async id => { const r = await sb.functions.invoke('usuarios-tienda', {body:{action:'delete', id}}); const e = await fnErr(r, 'No se pudo eliminar el usuario.'); if (e) return {error:e}; await reloadUsers(); return {} }
};
})();
