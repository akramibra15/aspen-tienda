/* ================= ASPEN Tienda · panel de administración ================= */
(() => {
const T = window.TD, $ = T.$, esc = T.esc, q = T.q;
const ico = (n, s = 18) => `<svg width="${s}" height="${s}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
let ME = null, route = 'resumen';
const F = {ost:'', oq:'', pq:'', pc:'', pst:''};

/* ---------- utilidades ---------- */
let tt; const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3200) };
const st = s => { const x = T.STATUS[s] || [s, 'mute']; return `<span class="st ${x[1]}">${esc(x[0])}</span>` };
const thumb = v => T.src(v) ? `<img class="th" src="${esc(T.src(v))}" alt="" loading="lazy">` : '<span class="th" style="display:block"></span>';
const isAdmin = () => ME && ME.role === 'admin';
/* por agotarse: 2 o menos en bodega (los que se venden bajo pedido sin stock no cuentan) */
const lowStock = p => p.active !== false && T.stock(p) <= 2 && !(T.stock(p) === 0 && p.backorder);
const sure = (btn, fn) => { if (btn.dataset.sure === '1') { btn.dataset.sure = ''; fn(); return } const old = btn.innerHTML; btn.dataset.sure = '1'; btn.textContent = '¿Seguro? Toca otra vez'; setTimeout(() => { if (btn.dataset.sure === '1') { btn.dataset.sure = ''; btn.innerHTML = old } }, 4000) };
const fail = (e, m) => { console.error(e); toast(e && e.user ? e.message : m || 'No se pudo guardar. Intenta de nuevo.') };
const val = id => ($(id) ? $(id).value : '').trim();
const waTo = phone => { const n = String(phone || '').replace(/\D/g, ''); return n ? `https://wa.me/${n.length === 8 ? '502' + n : n}` : '' };
async function shrink(file, max = 1800){ const url = URL.createObjectURL(file); try { const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url }); const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return await new Promise(ok => c.toBlob(ok, 'image/jpeg', .88)) } finally { URL.revokeObjectURL(url) } }
const uploadImg = async file => { if (!/^image\//.test(file.type)) throw {user:true, message:'Sube una imagen (JPG, PNG o WEBP).'}; return T.upload(await shrink(file)) };

/* ---------- panel lateral ---------- */
let lastFocus = null;
const drawer = (title, body, foot, wide) => { lastFocus = document.activeElement; $('drT').textContent = title; $('drB').innerHTML = body; $('drF').innerHTML = foot || ''; $('dr').classList.toggle('wide', !!wide); $('dr').classList.add('on'); $('dr').setAttribute('aria-hidden', 'false'); $('veil').classList.add('on'); $('drB').scrollTop = 0; setTimeout(() => { const f = $('drB').querySelector('.fg input:not([type=file]):not([type=checkbox]),.fg select,.fg textarea'); (f || $('dr').querySelector('[data-close]')).focus() }, 60) };
const close = () => { $('dr').classList.remove('on'); $('dr').setAttribute('aria-hidden', 'true'); $('veil').classList.remove('on'); document.querySelector('.side') && document.querySelector('.side').classList.remove('on'); if (lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus() };

/* ---------- sesión ---------- */
const login = () => { ME = T.auth.current(); location.hash = '#resumen'; render() };
let fails = 0, lockUntil = 0;
const authPage = setup => `<div class="auth"><div class="ph"><img src="img/h508.jpg" alt=""><div class="tx"><b>Administra tu tienda en línea</b><span>Pedidos, productos, fotos y stock en un solo lugar.</span></div></div>
  <div class="fm"><form id="authF" novalidate><img class="logo" src="logo-black.png" alt="ASPEN"><div class="kick">Panel de la tienda</div>
    <h1>${setup ? 'Crea tu usuario administrador' : 'Iniciar sesión'}</h1><p>${setup ? 'Es la primera vez que entras. Este usuario podrá crear a los demás.' : 'Entra con tu usuario y contraseña.'}</p>
    ${setup ? `<label class="f">Tu nombre<input id="aN" autocomplete="name"></label>` : ''}
    <label class="f">Usuario<input id="aU" autocomplete="username" autocapitalize="none" spellcheck="false"></label>
    <label class="f">Contraseña<input id="aP" type="password" autocomplete="${setup ? 'new-password' : 'current-password'}"></label>
    ${setup ? `<label class="f">Repite la contraseña<input id="aP2" type="password" autocomplete="new-password"></label>` : ''}
    <p class="err" id="aE" role="alert"></p><button class="btn wide" type="submit" id="aB">${setup ? 'Crear y entrar' : 'Entrar'}</button>
    <a href="index.html" style="font-size:13px;color:var(--mut);text-align:center">← Ver la tienda</a></form></div></div>`;
const doAuth = async setup => {
  const u = val('aU').toLowerCase(), p = $('aP').value, E = m => { $('aE').textContent = m };
  if (setup) {
    const n = val('aN'); if (!n) return E('Escribe tu nombre.'); if (!/^[a-z0-9._-]{3,30}$/.test(u)) return E('El usuario debe tener de 3 a 30 letras o números, sin espacios.');
    if (p.length < 8) return E('La contraseña debe tener al menos 8 caracteres.'); if (p !== $('aP2').value) return E('Las contraseñas no coinciden.');
    $('aB').disabled = true; $('aB').textContent = 'Creando…';
    try { const r = await T.auth.setup(n, u, p); if (r.error) { $('aB').disabled = false; $('aB').textContent = 'Crear y entrar'; return E(r.error) } login() } catch (e) { $('aB').disabled = false; $('aB').textContent = 'Crear y entrar'; fail(e) }
    return;
  }
  if (!u || !p) return E('Escribe tu usuario y contraseña.');
  if (Date.now() < lockUntil) return E('Demasiados intentos. Espera unos segundos.');
  $('aB').disabled = true; $('aB').textContent = 'Entrando…';
  let r; try { r = await T.auth.signIn(u, p) } catch (e) { r = {error:'No se pudo conectar. Intenta de nuevo.'} }
  $('aB').disabled = false; $('aB').textContent = 'Entrar';
  if (r.error) { fails++; if (fails >= 5) { lockUntil = Date.now() + 30000; fails = 0 } return E(r.error) }
  fails = 0; login();
};

/* ---------- estructura ---------- */
const NAV = [['resumen', 'Resumen', 'home'], ['pedidos', 'Pedidos', 'bag'], ['productos', 'Productos', 'box'], ['categorias', 'Categorías', 'grid'], ['sitio', 'Portada y textos', 'brush'], ['usuarios', 'Usuarios', 'users']];
const shell = body => {
  const nuevos = T.orders.filter(o => o.status === 'nuevo').length;
  return `<div class="mbar"><button type="button" data-a="menu" aria-label="Menú">${ico('menu', 20)}</button><img src="logo-black.png" alt="ASPEN"><a class="btn gh sm" href="index.html" target="_blank" rel="noopener">${ico('ext', 15)}Tienda</a></div>
  <div class="app"><aside class="side" id="side"><div class="brand"><img src="logo-black.png" alt="ASPEN"><small>Panel de la tienda</small></div>
    ${NAV.filter(n => n[0] !== 'usuarios' || isAdmin()).map(([k, l, i]) => `<a class="nv" href="#${k}"${route === k ? ' aria-current="page"' : ''}>${ico(i)}${l}${k === 'pedidos' && nuevos ? `<span class="b">${nuevos}</span>` : ''}</a>`).join('')}
    <a class="nv" href="index.html" target="_blank" rel="noopener">${ico('ext')}Ver la tienda</a>
    <div class="me"><div><b>${esc(ME.name)}</b><small>${ME.role === 'admin' ? 'Administrador' : 'Editor'} · ${esc(ME.user)}</small></div><div style="display:flex;gap:8px"><button class="btn gh sm" type="button" data-a="mypw">Mi contraseña</button><button class="btn gh sm" type="button" data-a="logout">${ico('out', 15)}Salir</button></div></div></aside>
    <main class="main" id="main">${body}</main></div>`;
};
const head = (t, p, acts) => `<div class="top"><div><h1>${t}</h1>${p ? `<p>${p}</p>` : ''}</div>${acts ? `<div class="acts">${acts}</div>` : ''}</div>`;

/* ---------- resumen ---------- */
const pResumen = () => {
  const m = T.today().slice(0, 7), act = T.orders.filter(o => o.status !== 'cancelado');
  const month = act.filter(o => String(o.date).startsWith(m)), nuevos = T.orders.filter(o => o.status === 'nuevo');
  const live = T.prods.filter(p => p.active !== false), low = T.prods.filter(lowStock).sort((a, b) => T.stock(a) - T.stock(b));
  return head(`Hola, ${esc(String(ME.name).split(' ')[0])}`, `Así va tu tienda en ${T.MES[+m.slice(5) - 1]}.`, `<a class="btn" href="#productos" data-a="pnew">+ Nuevo producto</a>`)
    + `<div class="kpis"><a class="kpi dark" href="#pedidos" data-ost="nuevo"><span class="l"><i>${ico('bag')}</i>Pedidos nuevos</span><span class="v">${nuevos.length}</span></a>
      <div class="kpi"><span class="l"><i>${ico('cash')}</i>Ventas del mes</span><span class="v">${q(month.reduce((a, o) => a + T.n(o.total), 0))}</span></div>
      <div class="kpi"><span class="l"><i>${ico('bag')}</i>Pedidos del mes</span><span class="v">${month.length}</span></div>
      <a class="kpi" href="#productos" data-pst="low"><span class="l"><i>${ico('alert')}</i>Por agotarse</span><span class="v">${low.length}</span></a></div>
    <div class="grid2"><div class="card"><h2>Últimos pedidos <a class="btn gh sm" href="#pedidos">Ver todos</a></h2>${T.orders.length ? `<div class="list">${T.orders.slice(0, 7).map(o => `<a href="#pedidos" data-a="oview" data-id="${esc(o.id)}"><span><b>${esc(o.num)}</b> · ${esc(o.customer.name)}<small>${T.fdt(o.at)} · ${o.items.reduce((a, l) => a + l.qty, 0)} artículo(s)</small></span><span style="text-align:right">${st(o.status)}<small>${q(o.total)}</small></span></a>`).join('')}</div>` : '<div class="empty"><b>Todavía no hay pedidos</b>Cuando un cliente compre en la tienda, aparecerá aquí.</div>'}</div>
      <div class="card"><h2>Por agotarse <small>${live.length} productos publicados</small></h2>${low.length ? `<div class="list">${low.slice(0, 8).map(p => `<div class="r"><span style="display:flex;gap:12px;align-items:center">${thumb((p.imgs || [])[0])}<span><b>${esc(p.name)}</b><small>${T.stock(p) ? 'Quedan ' + T.stock(p) : p.backorder ? 'Sin stock · se vende bajo pedido' : 'Agotado en la tienda'}</small></span></span>${stk(p)}</div>`).join('')}</div>` : '<div class="empty">Todo con buen stock.</div>'}</div></div>`;
};
const stk = p => `<span class="stk${T.stock(p) <= 2 ? ' low' : ''}"><button type="button" data-a="stk" data-id="${esc(p.id)}" data-d="-1" aria-label="Restar uno">−</button><span>${T.stock(p)}</span><button type="button" data-a="stk" data-id="${esc(p.id)}" data-d="1" aria-label="Sumar uno">+</button></span>`;

/* ---------- pedidos ---------- */
const pPedidos = () => {
  const s = F.oq.toLowerCase(), L = T.orders.filter(o => (!F.ost || o.status === F.ost) && (!s || [o.num, o.customer.name, o.customer.phone, o.customer.email].join(' ').toLowerCase().includes(s)));
  const cnt = k => T.orders.filter(o => o.status === k).length;
  return head('Pedidos', 'Los pedidos que hacen tus clientes en la tienda en línea.')
    + `<div class="tabs"><button type="button" data-a="ost" data-v="" aria-pressed="${!F.ost}">Todos<span>${T.orders.length}</span></button>${Object.entries(T.STATUS).map(([k, v]) => `<button type="button" data-a="ost" data-v="${k}" aria-pressed="${F.ost === k}">${v[0]}<span>${cnt(k)}</span></button>`).join('')}</div>
    <div class="filters"><input id="oq" type="search" placeholder="Buscar por número, cliente o teléfono" value="${esc(F.oq)}" aria-label="Buscar pedidos"></div>
    <div class="tw">${L.length ? `<table class="tbl"><thead><tr><th>Pedido</th><th>Cliente</th><th>Entrega y pago</th><th class="n">Total</th><th>Estado</th></tr></thead><tbody>${L.map(o => `<tr class="ck" data-a="oview" data-id="${esc(o.id)}" tabindex="0"><td><b>${esc(o.num)}</b><small>${T.fdt(o.at)}</small></td><td>${esc(o.customer.name)}<small>${esc(o.customer.phone)}</small></td><td>${esc(T.SHIP[o.shipMethod] || '')}<small>${esc(T.PAY[o.pay] || '')}</small></td><td class="n"><b>${q(o.total)}</b><small>${o.items.reduce((a, l) => a + l.qty, 0)} art.${o.items.some(l => l.backorder) ? ' · bajo pedido' : ''}</small></td><td>${st(o.status)}</td></tr>`).join('')}</tbody></table>` : `<div class="empty"><b>${T.orders.length ? 'No hay pedidos con este filtro' : 'Todavía no hay pedidos'}</b>${T.orders.length ? '' : 'Comparte tu tienda para recibir los primeros.'}</div>`}</div>`;
};
const FLOW = ['nuevo', 'confirmado', 'pagado', 'enviado', 'entregado'];
const orderView = id => {
  const o = T.orders.find(x => x.id === id); if (!o) return; const c = o.customer, w = waTo(c.phone);
  const nxt = FLOW[FLOW.indexOf(o.status) + 1];
  drawer('Pedido ' + o.num, `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:18px;flex-wrap:wrap">${st(o.status)}<span style="color:var(--mut);font-size:13px">${T.fdt(o.at)}</span></div>
    <div class="two" style="margin-bottom:18px"><div class="card" style="box-shadow:none"><h2>Cliente</h2><dl class="dl"><dt>Nombre</dt><dd>${esc(c.name)}</dd><dt>Teléfono</dt><dd>${esc(c.phone)}</dd>${c.email ? `<dt>Correo</dt><dd>${esc(c.email)}</dd>` : ''}<dt>NIT</dt><dd>${esc(c.nit || 'CF')}${c.billName ? ' · ' + esc(c.billName) : ''}</dd></dl>${w ? `<a class="btn gh sm" style="margin-top:14px" href="${esc(w)}?text=${encodeURIComponent(`Hola ${String(c.name).split(' ')[0]}, te saludamos de ASPEN por tu pedido ${o.num}.`)}" target="_blank" rel="noopener">${ico('wa', 15)}Escribir por WhatsApp</a>` : ''}</div>
      <div class="card" style="box-shadow:none"><h2>Entrega y pago</h2><dl class="dl"><dt>Entrega</dt><dd>${esc(T.SHIP[o.shipMethod] || '')}</dd>${o.shipMethod === 'domicilio' ? `<dt>Dirección</dt><dd>${esc(c.address)}${c.zone ? ', ' + esc(c.zone) : ''}${c.dept ? ', ' + esc(c.dept) : ''}</dd>` : ''}<dt>Pago</dt><dd>${esc(T.PAY[o.pay] || '')}</dd></dl>${o.notes ? `<p class="note" style="margin:14px 0 0"><b>Comentario del cliente:</b> ${esc(o.notes)}</p>` : ''}</div></div>
    <div class="tw" style="margin-bottom:18px"><table class="tbl"><thead><tr><th>Producto</th><th class="n">Cant.</th><th class="n">Precio</th><th class="n">Total</th></tr></thead><tbody>${o.items.map(l => `<tr><td><span style="display:flex;gap:12px;align-items:center">${thumb(l.img)}<span><b>${esc(l.name)}</b><small>${[l.sku, l.color].filter(Boolean).map(esc).join(' · ')}${l.combo ? ' · <span style="color:var(--chd)">Combo</span>' : ''}${l.backorder ? ` · <span style="color:var(--chd)">${l.backorder} bajo pedido</span>` : ''}</small></span></span></td><td class="n">${l.qty}</td><td class="n">${q(l.price)}</td><td class="n">${q(l.price * l.qty)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="3" class="n">Subtotal</td><td class="n">${q(o.sub)}</td></tr>${o.disc ? `<tr><td colspan="3" class="n">Descuento combo (${o.discPct}%)</td><td class="n">− ${q(o.disc)}</td></tr>` : ''}<tr><td colspan="3" class="n">Entrega</td><td class="n">${o.ship ? q(o.ship) : 'Sin costo'}</td></tr><tr><td colspan="3" class="n"><b>Total</b></td><td class="n"><b>${q(o.total)}</b></td></tr></tfoot></table></div>
    ${o.status !== 'cancelado' ? `<div class="card" style="box-shadow:none;margin-bottom:18px"><h2>Cambiar estado</h2><div class="steps">${FLOW.filter(s => s !== o.status).map(s => `<button type="button" class="btn ${s === nxt ? '' : 'gh'} sm" data-a="ostat" data-id="${esc(o.id)}" data-s="${s}">${s === nxt ? 'Marcar como ' : ''}${esc(T.STATUS[s][0])}</button>`).join('')}</div></div>` : `<p class="note" style="margin-bottom:18px">Este pedido está cancelado. El stock de los productos ya se devolvió.</p>`}
    <label class="f" style="margin-bottom:18px">Notas internas <small>(solo las ve tu equipo)</small><textarea id="oNote">${esc(o.internal || '')}</textarea></label>
    <div class="card" style="box-shadow:none"><h2>Historial</h2><div class="hist">${(o.history || []).slice().reverse().map(h => `<div><b>${esc((T.STATUS[h.s] || [h.s])[0])}</b><span>${T.fdt(h.at)} · ${esc(h.by || '')}</span></div>`).join('')}</div></div>`,
    `<button class="btn" type="button" data-a="onote" data-id="${esc(o.id)}">Guardar notas</button>${o.status === 'cancelado' ? `<button class="btn gh" type="button" data-a="oreopen" data-id="${esc(o.id)}">Reabrir pedido</button>` : `<button class="btn del" type="button" data-a="ocancel" data-id="${esc(o.id)}">Cancelar pedido</button>`}${isAdmin() ? `<button class="btn del" type="button" data-a="odel" data-id="${esc(o.id)}" style="margin-left:auto">Borrar</button>` : ''}`, true);
};
const pushHist = (o, s) => [...(o.history || []), {at:new Date().toISOString(), s, by:ME.name}];
/* devolver o volver a apartar el stock de un pedido */
const restock = async (o, sign) => {
  const items = [];
  for (const l of o.items) {
    const p = T.prod(l.pid); let from = l.fromStock || 0;
    if (p) { if (sign > 0) await T.upd('productos', p.id, {stock:T.stock(p) + from}); else { from = Math.min(l.qty, T.stock(p)); await T.upd('productos', p.id, {stock:T.stock(p) - from}) } }
    items.push(sign > 0 ? l : {...l, fromStock:from, backorder:l.qty - from});
  }
  return items;
};

/* ---------- productos ---------- */
const pProductos = () => {
  const s = F.pq.toLowerCase();
  const L = T.prods.filter(p => (!F.pc || p.cat === F.pc) && (!s || [p.name, p.sku].join(' ').toLowerCase().includes(s)) && (F.pst !== 'low' || lowStock(p)) && (F.pst !== 'off' || p.active === false) && (F.pst !== 'on' || p.active !== false)).sort(T.byOrder);
  return head('Productos', `${T.prods.filter(p => p.active !== false).length} publicados de ${T.prods.length}. Cambia el stock con − y +, y publica u oculta con el interruptor.`, `<button class="btn" type="button" data-a="pnew">+ Nuevo producto</button>`)
    + `<div class="filters"><input id="pq" type="search" placeholder="Buscar por nombre o modelo" value="${esc(F.pq)}" aria-label="Buscar productos"><select id="pc" aria-label="Categoría"><option value="">Todas las categorías</option>${T.cats.map(c => `<option value="${esc(c.id)}"${F.pc === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select><select id="pst" aria-label="Estado"><option value="">Todos</option><option value="on"${F.pst === 'on' ? ' selected' : ''}>Publicados</option><option value="off"${F.pst === 'off' ? ' selected' : ''}>Ocultos</option><option value="low"${F.pst === 'low' ? ' selected' : ''}>Por agotarse</option></select></div>
    <div class="tw">${L.length ? `<table class="tbl"><thead><tr><th></th><th>Producto</th><th>Categoría</th><th class="n">Precio</th><th>Stock</th><th>Publicado</th><th>Destacado</th><th></th></tr></thead><tbody>${L.map(p => `<tr><td>${thumb((p.imgs || [])[0])}</td><td><b>${esc(p.name)}</b><small>${esc(p.sku || '')}${(p.imgs || []).length ? ` · ${p.imgs.length} foto(s)` : ' · sin fotos'}</small></td><td>${esc((T.cat(p.cat) || {}).name || '—')}</td><td class="n">${T.onSale(p) ? `<b>${q(p.sale)}</b><small><s>${q(p.price)}</s></small>` : `<b>${q(p.price)}</b>`}</td><td>${stk(p)}${!T.stock(p) ? `<small>${p.backorder ? 'Bajo pedido' : 'Agotado'}</small>` : ''}</td><td><button type="button" class="tg" data-a="pact" data-id="${esc(p.id)}" aria-pressed="${p.active !== false}" aria-label="Publicado en la tienda"></button></td><td><button type="button" class="star" data-a="pfeat" data-id="${esc(p.id)}" aria-pressed="${!!p.featured}" aria-label="Destacado">★</button></td><td><button type="button" class="btn gh sm" data-a="pedit" data-id="${esc(p.id)}">Editar</button></td></tr>`).join('')}</tbody></table>` : `<div class="empty"><b>${T.prods.length ? 'Sin resultados' : 'Todavía no hay productos'}</b>${T.prods.length ? 'Prueba con otro filtro.' : 'Crea tu primer producto con el botón de arriba.'}</div>`}</div>`;
};
let P = null;
const photosHTML = () => `<div class="photos">${P.imgs.map((v, i) => `<div class="pho"><img src="${esc(T.src(v))}" alt="Foto ${i + 1}">${i === 0 ? '<span class="tag">Principal</span>' : ''}<div class="ops"><span style="display:flex;gap:4px">${i > 0 ? `<button type="button" data-a="phl" data-i="${i}" title="Mover a la izquierda" aria-label="Mover a la izquierda">◀</button>` : ''}${i < P.imgs.length - 1 ? `<button type="button" data-a="phr" data-i="${i}" title="Mover a la derecha" aria-label="Mover a la derecha">▶</button>` : ''}</span><button type="button" data-a="phx" data-i="${i}" title="Quitar foto" aria-label="Quitar foto">✕</button></div></div>`).join('')}
  ${T.assets ? `<label class="upl" id="uplL"><input type="file" accept="image/*" multiple data-ch="phup"><span>+ Subir fotos<br><small>Puedes elegir varias</small></span></label>` : '<p class="note">Para subir fotos necesitas permiso de edición en esta página.</p>'}</div>`;
const prodEditor = p => {
  P = p ? JSON.parse(JSON.stringify(p)) : {id:'', name:'', sku:'', cat:(T.cats[0] || {}).id || '', price:'', sale:'', stock:0, backorder:true, featured:false, active:true, dims:'', material:'', colors:[], short:'', desc:'', imgs:[], order:(T.prods.reduce((a, x) => Math.max(a, T.n(x.order)), 0) + 10)};
  P.imgs = P.imgs || [];
  drawer(p ? 'Editar producto' : 'Nuevo producto', `<div class="fg">
    <div class="sec">Información</div>
    <label class="f">Nombre del producto *<input id="eN" value="${esc(P.name)}" placeholder="Ej. Escritorio Ejecutivo LED 1.80 m"></label>
    <div class="two"><label class="f">Categoría *<select id="eC">${T.cats.map(c => `<option value="${esc(c.id)}"${P.cat === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label><label class="f">Modelo o código<input id="eS" value="${esc(P.sku || '')}"></label></div>
    <label class="f">Descripción corta <small>(se ve junto al precio)</small><textarea id="eSh" style="min-height:70px">${esc(P.short || '')}</textarea></label>
    <label class="f">Descripción completa <small>(opcional)</small><textarea id="eD">${esc(P.desc || '')}</textarea></label>
    <div class="sec">Precio y stock</div>
    <div class="three"><label class="f">Precio (Q) *<input id="eP" type="number" min="0" step="0.01" value="${esc(P.price)}"></label><label class="f">Precio de oferta (Q) <small>opcional</small><input id="eO" type="number" min="0" step="0.01" value="${esc(T.n(P.sale) || '')}"></label><label class="f">Stock<input id="eK" type="number" min="0" step="1" value="${esc(T.stock(P))}"></label></div>
    <label class="chk"><input type="checkbox" id="eB"${P.backorder ? ' checked' : ''}><span>Permitir comprarlo sin stock (se vende <b>bajo pedido</b>)</span></label>
    <div class="sec">Detalles</div>
    <div class="two"><label class="f">Medidas<input id="eM" value="${esc(P.dims || '')}" placeholder="Ej. 1800 × 1400 × 750 mm"></label><label class="f">Materiales<input id="eMt" value="${esc(P.material || '')}"></label></div>
    <label class="f">Colores <small>(sepáralos con coma · en el mismo orden que las fotos)</small><input id="eCo" value="${esc((P.colors || []).join(', '))}" placeholder="Ej. Negro, Café, Crema"></label>
    <div class="sec">Fotos</div><p style="margin:-6px 0 0;color:var(--mut);font-size:13px">La primera es la principal. Si el producto tiene colores, pon una foto por color en el mismo orden.</p><div id="phs">${photosHTML()}</div>
    <div class="sec">Publicación</div>
    <label class="chk"><input type="checkbox" id="eA"${P.active !== false ? ' checked' : ''}> Publicado en la tienda</label>
    <label class="chk"><input type="checkbox" id="eF"${P.featured ? ' checked' : ''}> Destacado en la portada</label>
    <label class="f" style="max-width:200px">Orden <small>(menor = primero)</small><input id="eOr" type="number" value="${esc(P.order || 0)}"></label>
    <p class="err" id="eE" role="alert"></p></div>`,
    `<button class="btn" type="button" data-a="psave">Guardar producto</button><button class="btn gh" type="button" data-close>Cancelar</button>${p ? `<a class="btn gh" href="index.html#/p/${esc(P.slug || P.id)}" target="_blank" rel="noopener">${ico('ext', 15)}Ver</a><button class="btn del" type="button" data-a="pdel" style="margin-left:auto">Eliminar</button>` : ''}`, true);
};
const uniqueSlug = (name, id) => { const b = T.slug(name); let s = b, i = 2; while (T.prods.some(p => p.slug === s && p.id !== id)) s = `${b}-${i++}`; return s };

/* ---------- categorías ---------- */
const pCategorias = () => head('Categorías', 'Organiza tus productos. Cada categoría aparece en el menú y en la portada de la tienda.', `<button class="btn" type="button" data-a="cnew">+ Nueva categoría</button>`)
  + (T.cats.length ? `<div class="cgrid">${T.cats.map(c => { const n = T.prods.filter(p => p.cat === c.id).length, cov = T.src(c.img) || T.src(((T.prods.find(p => p.cat === c.id) || {}).imgs || [])[0]); return `<div class="cc"><div class="im">${cov ? `<img src="${esc(cov)}" alt="">` : ''}</div><div class="bd"><b>${esc(c.name)}</b><small>${n} producto(s)${c.blurb ? ' · ' + esc(c.blurb) : ''}</small></div><div class="ft"><button class="btn gh sm" type="button" data-a="cedit" data-id="${esc(c.id)}">Editar</button><a class="btn gh sm" href="#productos" data-pc="${esc(c.id)}">Ver productos</a></div></div>` }).join('')}</div>` : '<div class="card empty"><b>Todavía no hay categorías</b>Crea la primera para empezar a cargar productos.</div>');
let CG = null;
const imgField = (id, v, act) => `<div class="imgf"><div class="pv" id="${id}Pv">${T.src(v) ? `<img src="${esc(T.src(v))}" alt="">` : ''}</div><div style="display:grid;gap:8px">${T.assets ? `<label class="btn gh sm" style="justify-self:start">Subir foto<input type="file" accept="image/*" hidden data-ch="${act}" data-k="${id}"></label>` : ''}<small style="color:var(--soft)">Foto horizontal, de buena calidad.</small></div></div>`;
const catEditor = c => {
  CG = c ? {...c} : {id:'', name:'', blurb:'', img:'', order:(T.cats.reduce((a, x) => Math.max(a, T.n(x.order)), 0) + 10)};
  drawer(c ? 'Editar categoría' : 'Nueva categoría', `<div class="fg"><label class="f">Nombre *<input id="kN" value="${esc(CG.name)}" placeholder="Ej. Escritorios ejecutivos"></label>
    <label class="f">Descripción corta<input id="kB" value="${esc(CG.blurb || '')}"></label>
    <div class="f" style="font-size:12.5px;font-weight:600">Foto de portada <small style="font-weight:400;color:var(--soft)">(si no subes una, se usa la del primer producto)</small>${imgField('kI', CG.img, 'cimg')}</div>
    <label class="f" style="max-width:200px">Orden<input id="kO" type="number" value="${esc(CG.order || 0)}"></label><p class="err" id="kE" role="alert"></p></div>`,
    `<button class="btn" type="button" data-a="csave">Guardar</button><button class="btn gh" type="button" data-close>Cancelar</button>${c ? '<button class="btn del" type="button" data-a="cdel" style="margin-left:auto">Eliminar</button>' : ''}`);
};

/* ---------- portada y textos ---------- */
let SC = null;
const pSitio = () => { SC = T.C(); const v = k => esc(SC[k] == null ? '' : SC[k]);
  return head('Portada y textos', 'Lo que ven tus clientes en la portada, el pie de página y al finalizar su pedido.', `<a class="btn gh" href="index.html" target="_blank" rel="noopener">${ico('ext', 15)}Ver la tienda</a><button class="btn" type="button" data-a="ssave">Guardar cambios</button>`)
  + `<div class="grid2"><div class="fg">
    <div class="card fg"><h2>Portada</h2><label class="f">Barra de anuncio <small>(arriba de todo · déjalo vacío para ocultarla)</small><input id="sAn" value="${v('announce')}"></label>
      <label class="f">Texto pequeño<input id="sK" value="${v('heroKicker')}"></label><label class="f">Título principal<textarea id="sT" style="min-height:64px">${v('heroTitle')}</textarea></label><label class="f">Texto<textarea id="sX" style="min-height:70px">${v('heroText')}</textarea></label>
      <div class="two"><div class="f">Foto grande${imgField('sI1', SC.heroImg, 'simg')}</div><div class="f">Foto pequeña${imgField('sI2', SC.heroImg2, 'simg')}</div></div></div>
    <div class="card fg"><h2>Combos <small>escritorio + silla con descuento</small></h2><label class="chk"><input type="checkbox" id="sCo"${SC.comboOn ? ' checked' : ''}> Mostrar la sección de combos en la tienda</label>
      <div class="three"><label class="f">Descuento (%)<input id="sCp" type="number" min="0" max="90" step="1" value="${v('comboPct')}"></label><label class="f">Escritorios<select id="sCa">${T.cats.map(c => `<option value="${esc(c.id)}"${SC.comboA === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label><label class="f">Sillas<select id="sCb">${T.cats.map(c => `<option value="${esc(c.id)}"${SC.comboB === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label></div>
      <label class="f">Título<input id="sCt" value="${v('comboTitle')}"></label><label class="f">Texto<textarea id="sCx" style="min-height:64px">${v('comboText')}</textarea></label></div>
    <div class="card fg"><h2>Sección de marca</h2><label class="f">Título<input id="sSt" value="${v('storyTitle')}"></label><label class="f">Texto<textarea id="sSx">${v('storyText')}</textarea></label><div class="f">Foto${imgField('sI3', SC.storyImg, 'simg')}</div></div></div>
    <div class="fg"><div class="card fg"><h2>Contacto</h2><label class="f">WhatsApp <small>(con código de país, ej. 50255551234)</small><input id="sW" value="${v('whatsapp')}" inputmode="tel"></label><label class="f">Teléfono<input id="sPh" value="${v('phone')}"></label><label class="f">Correo<input id="sE" type="email" value="${v('email')}"></label><label class="f">Dirección de la tienda física<input id="sAd" value="${v('address')}"></label><label class="f">Nombre en Waze <small>(como aparecen al buscar)</small><input id="sWz" value="${v('waze')}"></label><div class="f">Foto de la tienda física${imgField('sI4', SC.shopImg, 'simg')}</div><label class="f">Horario<input id="sH" value="${v('hours')}"></label></div>
      <div class="card fg"><h2>Marketing <small>anuncios de Facebook e Instagram</small></h2><label class="f">ID del Píxel de Meta <small>(solo números, lo ves en el Administrador de eventos de Meta)</small><input id="sPx" value="${v('metaPixel')}" inputmode="numeric" placeholder="Ej. 123456789012345"></label><p style="margin:0;color:var(--mut);font-size:13px">Con el píxel, Meta registra visitas, productos vistos, carritos, pedidos y clics a WhatsApp para medir y mejorar tus anuncios.</p></div>
      <div class="card fg"><h2>Entrega y pago</h2><label class="f">Texto de entrega <small>(se ve en cada producto)</small><textarea id="sSh">${v('shipText')}</textarea></label><label class="f">Costo de envío a domicilio (Q) <small>(0 = sin costo)</small><input id="sF" type="number" min="0" step="0.01" value="${v('shipFee')}"></label><label class="f">Datos bancarios para transferencia <small>(se muestran al cliente después de comprar)</small><textarea id="sBk" placeholder="Banco, tipo y número de cuenta, a nombre de…">${v('bank')}</textarea></label></div></div></div>`;
};

/* ---------- usuarios ---------- */
const pUsuarios = () => head('Usuarios', 'Las personas que pueden entrar a este panel.', `<button class="btn" type="button" data-a="unew">+ Nuevo usuario</button>`)
  + `<div class="tw"><table class="tbl"><thead><tr><th>Nombre</th><th>Usuario</th><th>Rol</th><th>Último acceso</th><th>Estado</th><th></th></tr></thead><tbody>${T.users.slice().sort((a, b) => String(a.name).localeCompare(String(b.name))).map(u => `<tr><td><b>${esc(u.name)}</b>${u.id === ME.id ? '<small>Tú</small>' : ''}</td><td>${esc(u.user)}</td><td>${u.role === 'admin' ? 'Administrador' : 'Editor'}</td><td>${u.last ? T.fdt(u.last) : '—'}</td><td>${u.active !== false ? '<span class="st ok">Activo</span>' : '<span class="st mute">Desactivado</span>'}</td><td><button class="btn gh sm" type="button" data-a="uedit" data-id="${esc(u.id)}">Editar</button></td></tr>`).join('')}</tbody></table></div>
  <p class="note" style="margin-top:16px"><b>Administrador:</b> puede todo, incluido crear usuarios y borrar pedidos. <b>Editor:</b> maneja pedidos, productos, categorías y textos.</p>`;
let UE = null;
const userEditor = u => { UE = u ? {...u} : {id:'', name:'', user:'', role:'editor', active:true};
  drawer(u ? 'Editar usuario' : 'Nuevo usuario', `<div class="fg"><label class="f">Nombre *<input id="uN" value="${esc(UE.name)}"></label><label class="f">Usuario * <small>(para entrar, sin espacios)</small><input id="uU" value="${esc(UE.user)}" autocapitalize="none" spellcheck="false"></label>
    <label class="f">Rol<select id="uR"><option value="editor"${UE.role !== 'admin' ? ' selected' : ''}>Editor</option><option value="admin"${UE.role === 'admin' ? ' selected' : ''}>Administrador</option></select></label>
    <label class="f">${u ? 'Nueva contraseña <small>(déjala vacía para no cambiarla)</small>' : 'Contraseña * <small>(mínimo 8 caracteres)</small>'}<input id="uP" type="password" autocomplete="new-password"></label>
    <label class="chk"><input type="checkbox" id="uA"${UE.active !== false ? ' checked' : ''}${UE.id === ME.id ? ' disabled' : ''}> Activo (puede entrar al panel)</label><p class="err" id="uE" role="alert"></p></div>`,
    `<button class="btn" type="button" data-a="usave">Guardar</button><button class="btn gh" type="button" data-close>Cancelar</button>${u && u.id !== ME.id ? '<button class="btn del" type="button" data-a="udel" style="margin-left:auto">Eliminar</button>' : ''}`);
};

/* ---------- dibujar ---------- */
const render = () => {
  const root = $('root');
  if (!T.ok) { if (T.failed) root.innerHTML = `<div class="load" style="letter-spacing:0;text-transform:none;font-size:15px;color:var(--mut)">No se pudo conectar con la base de datos de la tienda. Recarga la página.</div>`; return }
  if (T.auth.needsSetup()) { if (!$('authF') || !$('aN')) root.innerHTML = authPage(true); return }
  ME = T.auth.current();
  if (!ME) { if (!$('authF') || $('aN')) root.innerHTML = authPage(false); return }
  route = (location.hash.slice(1) || 'resumen').split('/')[0]; if (!NAV.some(n => n[0] === route) || (route === 'usuarios' && !isAdmin())) route = 'resumen';
  if (route === 'sitio' && $('sAn')) return; /* no borrar lo que se está escribiendo */
  const a = document.activeElement, aid = a && a.id, pos = a && a.selectionStart;
  const y = window.scrollY;
  root.innerHTML = shell(({resumen:pResumen, pedidos:pPedidos, productos:pProductos, categorias:pCategorias, sitio:pSitio, usuarios:pUsuarios})[route]());
  window.scrollTo(0, y);
  if (aid && $(aid) && $(aid).closest('#main')) { $(aid).focus(); try { if (pos != null) $(aid).setSelectionRange(pos, pos) } catch (e) {} }
};
window.addEventListener('hashchange', () => { close(); render(); window.scrollTo(0, 0) });

/* ---------- acciones ---------- */
document.addEventListener('submit', e => { if (e.target.id === 'authF') { e.preventDefault(); doAuth(!!$('aN')) } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); if (e.key === 'Enter' && e.target.matches('tr.ck')) e.target.click() });
$('veil').addEventListener('click', close);
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'oq') { F.oq = t.value; render() }
  if (t.id === 'pq') { F.pq = t.value; render() }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'pc') { F.pc = t.value; render() }
  if (t.id === 'pst') { F.pst = t.value; render() }
  if (t.dataset.ch === 'phup') {
    const files = [...t.files]; if (!files.length) return; const L = $('uplL'); if (L) L.querySelector('span').textContent = 'Subiendo…';
    for (const f of files) { try { P.imgs.push(await uploadImg(f)) } catch (err) { fail(err, 'No se pudo subir una foto.') } }
    $('phs').innerHTML = photosHTML();
  }
  if (t.dataset.ch === 'cimg' || t.dataset.ch === 'simg') {
    const f = t.files[0]; if (!f) return; const pv = $(t.dataset.k + 'Pv'); pv.innerHTML = '<span style="display:grid;place-items:center;height:100%;font-size:12px;color:var(--mut)">Subiendo…</span>';
    try { const id = await uploadImg(f); if (t.dataset.ch === 'cimg') CG.img = id; else SC[{sI1:'heroImg', sI2:'heroImg2', sI3:'storyImg', sI4:'shopImg'}[t.dataset.k]] = id; pv.innerHTML = `<img src="${esc(T.src(id))}" alt="">` } catch (err) { pv.innerHTML = ''; fail(err, 'No se pudo subir la foto.') }
  }
});
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-a],[data-close],[data-ost],[data-pst],[data-pc]'); if (!t) return; const d = t.dataset;
  if ('close' in d) { close(); return }
  if (!d.a && (d.ost != null || d.pst != null || d.pc != null)) { if (d.ost != null) F.ost = d.ost; if (d.pst != null) F.pst = d.pst; if (d.pc != null) F.pc = d.pc; setTimeout(render, 0); return }
  if (t.tagName === 'A' && d.a) e.preventDefault();
  const a = d.a;
  try {
    switch (a) {
      case 'menu': $('side').classList.add('on'); $('veil').classList.add('on'); return;
      case 'logout': await T.auth.signOut(); ME = null; location.hash = ''; render(); return;
      case 'mypw': drawer('Cambiar mi contraseña', `<div class="fg"><label class="f">Contraseña actual<input id="mp0" type="password" autocomplete="current-password"></label><label class="f">Nueva contraseña <small>(mínimo 8 caracteres)</small><input id="mp1" type="password" autocomplete="new-password"></label><label class="f">Repite la nueva<input id="mp2" type="password" autocomplete="new-password"></label><p class="err" id="mpE" role="alert"></p></div>`, `<button class="btn" type="button" data-a="mypwok">Cambiar contraseña</button><button class="btn gh" type="button" data-close>Cancelar</button>`); return;
      case 'mypwok': { const E = m => { $('mpE').textContent = m }; if (!$('mp0').value) return E('Escribe tu contraseña actual.'); if ($('mp1').value.length < 8) return E('La nueva contraseña debe tener al menos 8 caracteres.'); if ($('mp1').value !== $('mp2').value) return E('Las contraseñas no coinciden.'); t.disabled = true; const r = await T.auth.changePw($('mp0').value, $('mp1').value); t.disabled = false; if (r.error) return E(r.error); close(); toast('Contraseña actualizada.'); return }
      /* pedidos */
      case 'ost': F.ost = d.v; render(); return;
      case 'oview': orderView(d.id); return;
      case 'ostat': { const o = T.orders.find(x => x.id === d.id); await T.upd('pedidos', o.id, {status:d.s, history:pushHist(o, d.s)}); toast(`Pedido ${o.num}: ${T.STATUS[d.s][0].toLowerCase()}.`); setTimeout(() => orderView(o.id), 250); return }
      case 'onote': { const o = T.orders.find(x => x.id === d.id); await T.upd('pedidos', o.id, {internal:$('oNote').value}); toast('Notas guardadas.'); return }
      case 'ocancel': sure(t, async () => { const o = T.orders.find(x => x.id === d.id); await restock(o, 1); await T.upd('pedidos', o.id, {status:'cancelado', history:pushHist(o, 'cancelado')}); toast(`Pedido ${o.num} cancelado. El stock se devolvió.`); setTimeout(() => orderView(o.id), 250) }); return;
      case 'oreopen': { const o = T.orders.find(x => x.id === d.id); const items = await restock(o, -1); await T.upd('pedidos', o.id, {status:'nuevo', items, history:pushHist(o, 'nuevo')}); toast(`Pedido ${o.num} reabierto.`); setTimeout(() => orderView(o.id), 250); return }
      case 'odel': sure(t, async () => { const o = T.orders.find(x => x.id === d.id); if (o.status !== 'cancelado') await restock(o, 1); await T.del('pedidos', o.id); close(); toast(`Pedido ${o.num} borrado.`) }); return;
      /* productos */
      case 'stk': { const p = T.prod(d.id); await T.upd('productos', p.id, {stock:Math.max(0, T.stock(p) + Number(d.d))}); return }
      case 'pact': { const p = T.prod(d.id); await T.upd('productos', p.id, {active:p.active === false}); toast(p.active === false ? 'Producto publicado.' : 'Producto oculto de la tienda.'); return }
      case 'pfeat': { const p = T.prod(d.id); await T.upd('productos', p.id, {featured:!p.featured}); return }
      case 'pnew': if (!T.cats.length) { toast('Primero crea una categoría.'); location.hash = '#categorias'; return } prodEditor(null); return;
      case 'pedit': prodEditor(T.prod(d.id)); return;
      case 'phl': case 'phr': { const i = +d.i, j = a === 'phl' ? i - 1 : i + 1; [P.imgs[i], P.imgs[j]] = [P.imgs[j], P.imgs[i]]; $('phs').innerHTML = photosHTML(); return }
      case 'phx': P.imgs.splice(+d.i, 1); $('phs').innerHTML = photosHTML(); return;
      case 'psave': {
        const E = m => { $('eE').textContent = m }, name = val('eN'), price = T.n(val('eP')), sale = T.n(val('eO'));
        if (!name) { $('eN').focus(); return E('Escribe el nombre del producto.') } if (!val('eC')) return E('Elige una categoría.') ; if (!(price > 0)) { $('eP').focus(); return E('Escribe el precio.') }
        if (sale && sale >= price) { $('eO').focus(); return E('El precio de oferta debe ser menor que el precio normal.') }
        const id = P.id || T.uid('p'), doc = {name, slug:uniqueSlug(name, id), cat:val('eC'), sku:val('eS'), short:val('eSh'), desc:$('eD').value.trim(), price:T.r2(price), sale:sale ? T.r2(sale) : 0, stock:Math.max(0, Math.floor(T.n(val('eK')))), backorder:$('eB').checked, dims:val('eM'), material:val('eMt'), colors:val('eCo').split(',').map(s => s.trim()).filter(Boolean), imgs:P.imgs, active:$('eA').checked, featured:$('eF').checked, order:T.n(val('eOr')), created:P.created || new Date().toISOString(), updated:new Date().toISOString()};
        t.disabled = true; await T.set('productos', id, doc); close(); toast(P.id ? 'Producto guardado.' : 'Producto creado.'); return }
      case 'pdel': sure(t, async () => { await T.del('productos', P.id); close(); toast('Producto eliminado.') }); return;
      /* categorías */
      case 'cnew': catEditor(null); return;
      case 'cedit': catEditor(T.cat(d.id)); return;
      case 'csave': { const name = val('kN'); if (!name) { $('kN').focus(); $('kE').textContent = 'Escribe el nombre.'; return } let id = CG.id; if (!id) { id = T.slug(name); let i = 2; while (T.cat(id)) id = T.slug(name) + '-' + i++ } t.disabled = true; await T.set('categorias', id, {name, blurb:val('kB'), img:CG.img || '', order:T.n(val('kO'))}); close(); toast('Categoría guardada.'); return }
      case 'cdel': { const n = T.prods.filter(p => p.cat === CG.id).length; if (n) { $('kE').textContent = `Tiene ${n} producto(s). Muévelos a otra categoría antes de eliminarla.`; return } sure(t, async () => { await T.del('categorias', CG.id); close(); toast('Categoría eliminada.') }); return }
      /* sitio */
      case 'ssave': { t.disabled = true; await T.setCfg({announce:val('sAn'), heroKicker:val('sK'), heroTitle:val('sT'), heroText:val('sX'), heroImg:SC.heroImg, heroImg2:SC.heroImg2, storyTitle:val('sSt'), storyText:val('sSx'), storyImg:SC.storyImg, shopImg:SC.shopImg || '', whatsapp:val('sW').replace(/[^\d]/g, ''), phone:val('sPh'), email:val('sE'), address:val('sAd'), waze:val('sWz'), hours:val('sH'), shipText:val('sSh'), shipFee:Math.max(0, T.n(val('sF'))), bank:$('sBk').value.trim(), comboOn:$('sCo').checked, comboPct:Math.min(90, Math.max(0, T.n(val('sCp')))), comboA:val('sCa'), comboB:val('sCb'), comboTitle:val('sCt'), comboText:val('sCx'), metaPixel:val('sPx').replace(/\D/g, '')}); t.disabled = false; toast('Cambios guardados. Ya se ven en la tienda.'); return }
      /* usuarios */
      case 'unew': userEditor(null); return;
      case 'uedit': userEditor(T.users.find(u => u.id === d.id)); return;
      case 'usave': {
        const E = m => { $('uE').textContent = m }, name = val('uN'), user = val('uU').toLowerCase(), pw = $('uP').value, role = val('uR'), active = UE.id === ME.id ? true : $('uA').checked;
        if (!name) return E('Escribe el nombre.'); if (!/^[a-z0-9._-]{3,30}$/.test(user)) return E('El usuario debe tener de 3 a 30 letras o números, sin espacios.');
        if (T.users.some(u => u.user === user && u.id !== UE.id)) return E('Ese usuario ya existe.');
        if (!UE.id && pw.length < 8) return E('La contraseña debe tener al menos 8 caracteres.'); if (pw && pw.length < 8) return E('La contraseña debe tener al menos 8 caracteres.');
        if (UE.id === ME.id && role !== 'admin' && !T.users.some(u => u.id !== ME.id && u.role === 'admin' && u.active !== false)) return E('Debe quedar al menos un administrador activo.');
        t.disabled = true; const r = await T.auth.saveUser({id:UE.id, name, user, role, active, password:pw}); t.disabled = false; if (r.error) return E(r.error);
        close(); toast('Usuario guardado.'); return }
      case 'udel': sure(t, async () => { const r = await T.auth.deleteUser(UE.id); if (r.error) { $('uE').textContent = r.error; return } close(); toast('Usuario eliminado.') }); return;
    }
  } catch (err) { t.disabled = false; fail(err) }
});

T.on(render);
T.start({admin:true});
})();
