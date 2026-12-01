/* ================= ASPEN Tienda · tienda en línea ================= */
(() => {
const T = window.TD, $ = T.$, esc = T.esc, q = T.q;
const ico = (n, s = 20) => `<svg width="${s}" height="${s}" aria-hidden="true"><use href="#i-${n}"/></svg>`;

/* ---------- carrito (se guarda en este navegador) ---------- */
let CART = [];
try { CART = JSON.parse(localStorage.getItem('aspen-carrito') || '[]') } catch (e) { CART = [] }
const keyOf = (id, color, combo) => id + '|' + (color || '') + '|' + (combo || '');
const lk = x => keyOf(x.id, x.color, x.combo);
const saveCart = () => { try { localStorage.setItem('aspen-carrito', JSON.stringify(CART)) } catch (e) {} drawCount() };
const cartLive = () => CART.filter(l => { const p = T.prod(l.id); return p && p.active !== false });
const cartCount = () => cartLive().reduce((a, l) => a + T.n(l.qty), 0);
const cartSub = () => T.cartTotals(cartLive()).sub;
const cartTot = () => T.cartTotals(cartLive());
const maxQty = p => p.backorder ? 99 : T.stock(p);
const drawCount = () => { const n = cartCount(); $('cn').textContent = n ? n : '' };
/* ---------- Píxel de Meta (Facebook / Instagram) ----------
   Se activa solo si en el panel se escribe el ID del píxel (Portada y textos → Marketing). */
let PX = '';
const pixelOn = () => !!(PX && window.fbq);
const track = (ev, p) => { try { if (pixelOn()) window.fbq('track', ev, p || {}) } catch (e) {} };
const loadPixel = () => {
  const id = String(T.C().metaPixel || '').replace(/\D/g, ''); if (!id || PX) return; PX = id;
  /* código base de Meta (el mismo de su página), cargado desde este archivo */
  !function(f, b, e, v, n, t, s){ if (f.fbq) return; n = f.fbq = function(){ n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s) }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
  window.fbq('init', id); window.fbq('track', 'PageView');
};
const pxItem = (p, qty) => ({id:p.sku || p.id, quantity:qty || 1, item_price:T.price(p)});
const addCart = (id, qty, color) => {
  const p = T.prod(id); if (!p) return;
  if (T.avail(p) === 'agotado') { toast('Este producto está agotado por el momento.'); return }
  const k = keyOf(id, color), l = CART.find(x => lk(x) === k), now = l ? T.n(l.qty) : 0, mx = maxQty(p);
  const n = Math.min(mx, now + Math.max(1, qty || 1));
  if (n <= now) { toast(`Solo hay ${mx} unidades disponibles de este producto.`); return }
  if (l) l.qty = n; else CART.push({id, qty:n, color:color || ''});
  saveCart(); toast(`${p.name} se agregó a tu carrito.`, 'Ver carrito', openCart);
  track('AddToCart', {content_ids:[p.sku || p.id], content_name:p.name, content_type:'product', contents:[pxItem(p, n - now)], value:T.r2(T.price(p) * (n - now)), currency:'GTQ'});
};
const addCombo = () => {
  const d = T.prod(CB.desk), c = T.prod(CB.chair); if (!d || !c) return;
  const n = Math.max(1, T.n(CB.qty)); if (n > maxQty(c)) { toast(`Solo hay ${maxQty(c)} unidades disponibles de ${c.name}.`); return }
  const id = T.uid('cb'); CART.push({id:d.id, qty:1, color:CB.dColor || (d.colors || [])[0] || '', combo:id}, {id:c.id, qty:n, color:CB.cColor || (c.colors || [])[0] || '', combo:id});
  saveCart(); toast(`Combo agregado con ${T.comboPct()}% de descuento.`, 'Ver carrito', openCart);
  track('AddToCart', {content_ids:[d.sku || d.id, c.sku || c.id], content_name:'Combo ' + d.name + ' + ' + c.name, content_type:'product', contents:[pxItem(d, 1), pxItem(c, n)], value:T.r2((T.price(d) + T.price(c) * n) * (1 - T.comboPct() / 100)), currency:'GTQ'});
};

/* ---------- utilidades de vista ---------- */
let tt; const toast = (m, act, fn) => { const t = $('toast'); t.innerHTML = `<span>${esc(m)}</span>${act ? `<button type="button" id="tAct">${esc(act)}</button>` : ''}`; if (act) $('tAct').onclick = () => { t.classList.remove('on'); fn() }; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3600) };
const img = (p, i = 0) => T.src((p.imgs || [])[i]) || '';
const imgFor = (p, color) => { const ci = (p.colors || []).indexOf(color); return ci > 0 && (p.imgs || []).length >= p.colors.length ? img(p, ci) : img(p) };
const catName = p => (T.cat(p.cat) || {}).name || '';
const avTxt = p => ({stock:'En stock · entrega inmediata', pedido:'Bajo pedido', agotado:'Agotado'})[T.avail(p)];
const waLink = msg => { const n = String(T.C().whatsapp || '').replace(/\D/g, ''); return n ? `https://wa.me/${n.length === 8 ? '502' + n : n}?text=${encodeURIComponent(msg)}` : '' };
const mapLink = () => { const a = T.C().address; return a && a !== 'Ciudad de Guatemala' ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(a) : '' };
const wazeLink = () => { const w = String(T.C().waze || '').trim(); return w ? 'https://waze.com/ul?q=' + encodeURIComponent(w) + '&navigate=yes' : '' };
const priceHTML = p => T.onSale(p) ? `<span>${q(T.price(p))}</span><s>${q(p.price)}</s>` : `<span>${q(p.price)}</span>`;
const card = p => `<article class="pc">
  <a class="ph" href="#/p/${esc(p.slug || p.id)}" aria-label="${esc(p.name)}">${img(p) ? `<img class="a" src="${esc(img(p))}" alt="${esc(p.name)}" loading="lazy">` : ''}${img(p, 1) ? `<img class="b" src="${esc(img(p, 1))}" alt="" loading="lazy">` : ''}
    ${T.onSale(p) ? '<span class="lbl sale">Oferta</span>' : T.avail(p) === 'agotado' ? '<span class="lbl">Agotado</span>' : p.isNew ? '<span class="lbl">Nuevo</span>' : ''}</a>
  ${T.avail(p) !== 'agotado' ? `<button class="qa" type="button" data-quick="${esc(p.id)}">Añadir al carrito</button>` : ''}
  <div class="bd"><span class="ct">${esc(catName(p))}</span><h3><a href="#/p/${esc(p.slug || p.id)}">${esc(p.name)}</a></h3><div class="pr">${priceHTML(p)}</div><span class="av ${T.avail(p)}"><i></i>${avTxt(p)}</span></div>
</article>`;

/* ---------- encabezado, menú y pie ---------- */
const chrome = () => {
  const C = T.C(), cats = T.cats.filter(c => T.live().some(p => p.cat === c.id));
  $('ann').textContent = C.announce || ''; $('ann').hidden = !C.announce;
  const cur = location.hash;
  $('nav').innerHTML = `<a href="#/tienda"${cur === '#/tienda' ? ' aria-current="page"' : ''}>Tienda</a>` + cats.slice(0, 4).map(c => `<a href="#/c/${esc(c.id)}"${cur === '#/c/' + c.id ? ' aria-current="page"' : ''}>${esc(c.name)}</a>`).join('') + (comboOn() ? `<a href="#/combo"${cur.startsWith('#/combo') ? ' aria-current="page"' : ''}>Combos</a>` : '');
  $('mnav').innerHTML = `<div class="top"><img src="logo-black.png" alt="ASPEN" style="height:22px"><button class="ib" data-closeall aria-label="Cerrar menú">${ico('x')}</button></div>
    <a class="big" href="#/">Inicio</a><a class="big" href="#/tienda">Toda la tienda</a>${cats.map(c => `<a class="big" href="#/c/${esc(c.id)}">${esc(c.name)}</a>`).join('')}${comboOn() ? '<a class="big" href="#/combo">Combos</a>' : ''}
    <div class="sm">${C.phone ? `<span>${esc(C.phone)}</span>` : ''}${C.email ? `<span>${esc(C.email)}</span>` : ''}${mapLink() ? `<a href="${esc(mapLink())}" target="_blank" rel="noopener" style="text-decoration:underline">${esc(C.address)}</a>` : `<span>${esc(C.address || '')}</span>`}</div>`;
  const w = waLink('Hola ASPEN, quisiera información sobre su mobiliario.'); $('wa').hidden = !w; if (w) { $('wa').href = w; $('wa').target = '_blank'; $('wa').rel = 'noopener' }
  $('ft').innerHTML = `<div class="wrap">
    <div><span class="brand"><img src="logo-white.png" alt="ASPEN"><small style="color:var(--ch)">Guatemala</small></span><p style="margin-top:22px;max-width:300px">Mobiliario de oficina de alta gama para empresas y profesionales.</p></div>
    <div><h4>Tienda</h4><a href="#/tienda">Todos los productos</a>${cats.map(c => `<a href="#/c/${esc(c.id)}">${esc(c.name)}</a>`).join('')}</div>
    <div><h4>Ayuda</h4><a href="#/tienda">Cómo comprar</a><a href="#" data-cart>Mi carrito</a>${w ? `<a href="${esc(w)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</div>
    <div><h4>Contacto</h4>${C.phone ? `<p>${esc(C.phone)}</p>` : ''}${C.email ? `<p>${esc(C.email)}</p>` : ''}${mapLink() ? `<a href="${esc(mapLink())}" target="_blank" rel="noopener">${esc(C.address)}</a>` : `<p>${esc(C.address || '')}</p>`}${wazeLink() ? `<a href="${esc(wazeLink())}" target="_blank" rel="noopener">Waze: ${esc(C.waze)}</a>` : ''}<p>${esc(C.hours || '')}</p></div>
  </div><div class="wrap bot"><span>© ${new Date().getFullYear()} ASPEN Guatemala</span><span>Precios en quetzales · sujetos a disponibilidad · <a href="panel.html" style="display:inline;color:inherit">Acceso del equipo</a></span></div>`;
};

/* ---------- páginas ---------- */
const home = () => {
  const C = T.C(), L = T.live(), cats = T.cats.filter(c => L.some(p => p.cat === c.id));
  const feat = L.filter(p => p.featured).slice(0, 4), news = L.filter(p => !p.featured).slice(0, 8);
  const coverOf = c => T.src(c.img) || img(L.find(p => p.cat === c.id) || {});
  return `<div class="hero"><div class="wrap">
      <div class="tx"><div class="kick">${esc(C.heroKicker)}</div><h1 class="h1">${esc(C.heroTitle)}</h1><p class="lead">${esc(C.heroText)}</p>
        <div class="ctas"><a class="btn dark" href="#/tienda">Explorar la colección</a>${waLink('Hola ASPEN, quisiera asesoría para mi oficina.') ? `<a class="btn out" href="${esc(waLink('Hola ASPEN, quisiera asesoría para mi oficina.'))}" target="_blank" rel="noopener">Asesoría personal</a>` : `<a class="btn out" href="#contacto" data-scroll="ft">Contáctanos</a>`}</div></div>
      <div class="hcomp" aria-hidden="true"><div class="a"><img src="${esc(T.src(C.heroImg))}" alt=""></div><div class="b"><img src="${esc(T.src(C.heroImg2))}" alt=""></div>${feat[0] ? `<a class="tag" href="#/p/${esc(feat[0].slug || feat[0].id)}"><span class="kick" style="font-size:10px">Destacado</span><b>${esc(feat[0].name)}</b>${q(T.price(feat[0]))}</a>` : ''}</div>
    </div></div>
    ${cats.length ? `<section class="sec"><div class="wrap"><div class="shd"><div><div class="kick">Colecciones</div><h2 class="h2">Encuentra la pieza <b>que tu oficina merece</b></h2></div><a class="lnk" href="#/tienda">Ver toda la tienda ${ico('arrow', 16)}</a></div>
      <div class="cgrid">${cats.map(c => `<a class="ccard" href="#/c/${esc(c.id)}"><div class="ph">${coverOf(c) ? `<img src="${esc(coverOf(c))}" alt="" loading="lazy">` : ''}</div><div class="ft"><div><h3>${esc(c.name)}</h3>${c.blurb ? `<p>${esc(c.blurb)}</p>` : ''}</div><span class="cnt">${L.filter(p => p.cat === c.id).length} piezas</span></div></a>`).join('')}</div></div></section>` : ''}
    ${feat.length ? `<section class="sec" style="padding-top:0"><div class="wrap"><div class="shd"><div><div class="kick">Selección ASPEN</div><h2 class="h2">Piezas <b>destacadas</b></h2></div></div><div class="pgrid">${feat.map(card).join('')}</div></div></section>` : ''}
    ${comboOn() ? (() => { const d0 = comboOpts(C.comboA).find(p => p.featured) || comboOpts(C.comboA)[0], c0 = comboOpts(C.comboB).find(p => p.featured) || comboOpts(C.comboB)[0]; return d0 && c0 ? `<section class="cband"><div class="wrap"><div class="cbin"><div class="im2"><img src="${esc(img(d0))}" alt="" loading="lazy"><img src="${esc(img(c0))}" alt="" loading="lazy"><span class="pct">−${T.comboPct()}%</span></div><div class="tx"><div class="kick">Combos ASPEN</div><h2 class="h2">Escritorio + silla, <b>${T.comboPct()}% menos</b> en el total</h2><p class="lead">${esc(C.comboText)}</p><a class="btn dark" href="#/combo">Armar mi combo</a></div></div></div></section>` : '' })() : ''}
    <section class="story"><div class="wrap"><div class="im"><img src="${esc(T.src(C.storyImg))}" alt="" loading="lazy"></div>
      <div class="tx"><div class="kick">La experiencia ASPEN</div><h2 class="h2">${esc(C.storyTitle)}</h2><p>${esc(C.storyText)}</p>
        <div class="feats"><div><b>Envío incluido</b><span>En la Ciudad de Guatemala</span></div><div><b>Materiales nobles</b><span>Madera, cuero y acero</span></div><div><b>Asesoría</b><span>Medidas y acabados</span></div></div>
        <a class="btn light" href="#/tienda">Comprar ahora</a></div></div></section>
    ${news.length ? `<section class="sec"><div class="wrap"><div class="shd"><div><div class="kick">Catálogo</div><h2 class="h2">Más para <b>tu espacio</b></h2></div><a class="lnk" href="#/tienda">Ver todo ${ico('arrow', 16)}</a></div><div class="pgrid">${news.map(card).join('')}</div></div></section>` : ''}
    ${mapLink() ? `<section class="shop"><div class="wrap"><div class="shin"><div class="tx"><div class="kick">Tienda física</div><h2 class="h2">Visita nuestro <b>showroom</b></h2><p class="lead">Ven a ver, tocar y probar cada pieza antes de decidir. Te asesoramos en persona.</p>
      <dl><dt>Dirección</dt><dd>${esc(C.address)}</dd>${C.hours ? `<dt>Horario</dt><dd>${esc(C.hours)}</dd>` : ''}${C.phone ? `<dt>Teléfono</dt><dd>${esc(C.phone)}</dd>` : ''}</dl>
      <div class="ctas" style="display:flex;gap:12px;flex-wrap:wrap">${wazeLink() ? `<a class="btn dark" href="${esc(wazeLink())}" target="_blank" rel="noopener">Abrir en Waze ${ico('arrow', 16)}</a>` : ''}<a class="btn ${wazeLink() ? 'out' : 'dark'}" href="${esc(mapLink())}" target="_blank" rel="noopener">Google Maps</a></div>${wazeLink() ? `<p class="fine" style="margin-top:14px">En Waze búscanos como <b>${esc(C.waze)}</b>.</p>` : ''}</div><div class="im"><img src="${esc(T.src(C.shopImg) || 'img/ydl366d16-ue.jpg')}" alt="" loading="lazy"></div></div></div></section>` : ''}
    <div class="wrap" style="padding-bottom:110px"><div class="serv">
      <div>${ico('truck', 26)}<b>Entrega a domicilio</b><span>${esc(C.shipText ? C.shipText.split('.')[0] + '.' : 'Coordinamos día y hora contigo.')}</span></div>
      <div>${ico('user', 26)}<b>Showroom</b><span>Ven a ver y probar cada pieza.</span></div>
      <div>${ico('shield', 26)}<b>Compra segura</b><span>Confirmamos cada pedido contigo.</span></div>
      <div>${ico('chat', 26)}<b>Atención personal</b><span>${esc(C.hours || 'Te asesoramos antes y después de tu compra.')}</span></div>
    </div></div>`;
};

let F = {sort:'rel', stock:false};
const listing = catId => {
  const c = catId ? T.cat(catId) : null; if (catId && !c) return notFound();
  let L = T.live().filter(p => !c || p.cat === c.id);
  if (F.stock) L = L.filter(p => T.avail(p) === 'stock');
  L = L.slice().sort(F.sort === 'asc' ? (a, b) => T.price(a) - T.price(b) : F.sort === 'desc' ? (a, b) => T.price(b) - T.price(a) : F.sort === 'new' ? (a, b) => String(b.created || '').localeCompare(String(a.created || '')) : (a, b) => (T.avail(a) === 'agotado') - (T.avail(b) === 'agotado') || (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || T.byOrder(a, b));
  const cats = T.cats.filter(x => T.live().some(p => p.cat === x.id));
  return `<div class="phead"><div class="wrap"><nav class="crumb" aria-label="Ruta"><a href="#/">Inicio</a><span>/</span><span>${c ? esc(c.name) : 'Tienda'}</span></nav><h1 class="h1" style="font-size:clamp(34px,4vw,56px)">${c ? esc(c.name) : 'Toda la <b>colección</b>'}</h1><p>${esc(c ? c.blurb || '' : 'Escritorios, estaciones y sillas ejecutivas con envío incluido en la ciudad.')}</p></div></div>
    <div class="wrap"><div class="tbar"><div class="tabs"><a href="#/tienda"${!c ? ' aria-current="page"' : ''}>Todo</a>${cats.map(x => `<a href="#/c/${esc(x.id)}"${c && c.id === x.id ? ' aria-current="page"' : ''}>${esc(x.name)}</a>`).join('')}</div><span class="sp"></span>
      <label class="chk"><input type="checkbox" data-f="stock"${F.stock ? ' checked' : ''}> Entrega inmediata</label>
      <label>Ordenar<select data-f="sort"><option value="rel">Recomendados</option><option value="asc"${F.sort === 'asc' ? ' selected' : ''}>Precio: menor a mayor</option><option value="desc"${F.sort === 'desc' ? ' selected' : ''}>Precio: mayor a menor</option></select></label>
      <span class="count">${L.length} ${L.length === 1 ? 'pieza' : 'piezas'}</span></div>
      <div class="pgrid" style="padding-bottom:110px">${L.length ? L.map(card).join('') : `<div class="empty"><h2 class="h2">Sin resultados</h2><p>No hay productos con estos filtros por ahora.</p></div>`}</div></div>`;
};

let G = {i:0, color:'', qty:1, pid:''};
const product = slug => {
  const p = T.bySlug(slug); if (!p || p.active === false) return notFound();
  if (G.pid !== p.id) G = {i:0, color:(p.colors || [])[0] || '', qty:1, pid:p.id};
  const im = (p.imgs || []).map(T.src).filter(Boolean), av = T.avail(p), C = T.C();
  const rel = T.live().filter(x => x.cat === p.cat && x.id !== p.id).slice(0, 4);
  const w = waLink(`Hola ASPEN, me interesa ${p.name}${p.sku ? ' (' + p.sku + ')' : ''}. ¿Me pueden dar más información?`);
  return `<div class="wrap"><nav class="crumb" aria-label="Ruta" style="padding-top:34px"><a href="#/">Inicio</a><span>/</span><a href="#/c/${esc(p.cat)}">${esc(catName(p))}</a><span>/</span><span>${esc(p.name)}</span></nav>
    <div class="pdp">
      <div class="gal${im.length < 2 ? ' one' : ''}"><div class="th">${im.map((u, i) => `<button type="button" data-g="${i}" aria-label="Foto ${i + 1}" aria-current="${i === G.i}"><img src="${esc(u)}" alt=""></button>`).join('')}</div><div class="main">${im[G.i] || im[0] ? `<img id="gMain" src="${esc(im[G.i] || im[0])}" alt="${esc(p.name)}">` : ''}</div></div>
      <div class="info">
        <div class="kick">${esc(catName(p))}${p.sku ? ` · ${esc(p.sku)}` : ''}</div>
        <h1 class="h2">${esc(p.name)}</h1>
        <div class="pr">${priceHTML(p)}${T.onSale(p) ? `<span class="off">−${Math.round((1 - T.price(p) / T.n(p.price)) * 100)}%</span>` : ''}</div>
        <span class="av ${av}"><i></i>${av === 'stock' ? (T.stock(p) <= 3 ? `En stock · quedan ${T.stock(p)}` : 'En stock · entrega inmediata') : av === 'pedido' ? 'Bajo pedido · te confirmamos la fecha de entrega' : 'Agotado por el momento'}</span>
        ${p.short ? `<p class="ds">${esc(p.short)}</p>` : ''}
        ${(p.colors || []).length ? `<div class="opt"><b>Color<span id="cSel">${esc(G.color)}</span></b><div class="sw">${p.colors.map(c => `<button type="button" data-color="${esc(c)}" aria-pressed="${c === G.color}">${esc(c)}</button>`).join('')}</div></div>` : ''}
        ${av !== 'agotado' ? `<div class="buy"><div class="qty"><button type="button" data-qd="-1" aria-label="Menos">−</button><input id="pQ" type="number" min="1" value="${G.qty}" aria-label="Cantidad"><button type="button" data-qd="1" aria-label="Más">+</button></div><button class="btn dark" type="button" data-add="${esc(p.id)}">Añadir al carrito</button></div>` : `<button class="btn dark wide" disabled>Agotado</button>`}
        ${w ? `<a class="btn out wide" href="${esc(w)}" target="_blank" rel="noopener">${ico('wa', 18)} Consultar por WhatsApp</a>` : ''}
        ${comboOn() && [C.comboA, C.comboB].includes(p.cat) ? `<a class="cbtip" href="#/combo/${esc(p.id)}"><span class="pct">−${T.comboPct()}%</span><span><b>Combínalo y ahorra</b>Agrega ${p.cat === C.comboA ? 'una silla' : 'un escritorio'} y obtén ${T.comboPct()}% de descuento en el total.</span>${ico('arrow', 18)}</a>` : ''}
        <p class="note">${ico('truck', 18)}<span>${esc(C.shipText)}</span></p>
        <div class="acc">
          ${p.desc ? `<details open><summary>Descripción</summary><div class="in">${esc(p.desc)}</div></details>` : ''}
          <details${p.desc ? '' : ' open'}><summary>Detalles</summary><div class="in"><dl>${p.sku ? `<dt>Modelo</dt><dd>${esc(p.sku)}</dd>` : ''}${p.dims ? `<dt>Medidas</dt><dd>${esc(p.dims)}</dd>` : ''}${p.material ? `<dt>Materiales</dt><dd>${esc(p.material)}</dd>` : ''}${(p.colors || []).length ? `<dt>Colores</dt><dd>${esc(p.colors.join(', '))}</dd>` : ''}<dt>Categoría</dt><dd>${esc(catName(p))}</dd></dl></div></details>
          <details><summary>Entrega y pago</summary><div class="in">${esc(C.shipText)}\n\nFormas de pago: transferencia o depósito bancario, pago contra entrega o pago en tienda.</div></details>
        </div>
      </div>
    </div>
    ${rel.length ? `<section style="padding:0 0 110px"><div class="shd"><div><div class="kick">También te puede gustar</div><h2 class="h2">Completa <b>tu espacio</b></h2></div></div><div class="pgrid">${rel.map(card).join('')}</div></section>` : ''}
  </div>`;
};

let CB = {desk:'', chair:'', qty:1, dColor:'', cColor:''};
const comboOn = () => { const C = T.C(); return !!C.comboOn && T.comboPct() > 0 && T.cat(C.comboA) && T.cat(C.comboB) };
const comboOpts = cat => T.live().filter(p => p.cat === cat && T.avail(p) !== 'agotado');
const optCard = (p, kind, on) => `<button type="button" class="ocard" data-${kind}="${esc(p.id)}" aria-pressed="${on}"><span class="ph">${img(p) ? `<img src="${esc(img(p))}" alt="" loading="lazy">` : ''}<span class="ck">${ico('check', 16)}</span></span><span class="bd"><b>${esc(p.name)}</b><span class="pr">${priceHTML(p)}</span><span class="av ${T.avail(p)}"><i></i>${avTxt(p)}</span></span></button>`;
const comboPage = pre => {
  if (!comboOn()) return notFound();
  const C = T.C(), D = comboOpts(C.comboA), S = comboOpts(C.comboB), pct = T.comboPct();
  if (pre) { const p = T.prod(pre); if (p && p.cat === C.comboA && !CB.desk) CB.desk = p.id; if (p && p.cat === C.comboB && !CB.chair) CB.chair = p.id }
  const d = T.prod(CB.desk), c = T.prod(CB.chair), qn = Math.max(1, T.n(CB.qty));
  const sub = (d ? T.price(d) : 0) + (c ? T.price(c) * qn : 0), disc = d && c ? T.r2(sub * pct / 100) : 0;
  const colorSel = (p, k, v) => (p.colors || []).length > 1 ? `<div class="sw" style="margin-top:8px">${p.colors.map(x => `<button type="button" data-${k}="${esc(x)}" aria-pressed="${(v || p.colors[0]) === x}">${esc(x)}</button>`).join('')}</div>` : '';
  return `<div class="phead"><div class="wrap"><nav class="crumb" aria-label="Ruta"><a href="#/">Inicio</a><span>/</span><span>Combos</span></nav><div class="kick" style="margin-bottom:14px">Combos ASPEN · ${pct}% de descuento</div><h1 class="h1" style="font-size:clamp(34px,4vw,56px)">${esc(C.comboTitle)}</h1><p>${esc(C.comboText)}</p></div></div>
    <div class="wrap co cbwrap"><div>
      <section class="cbstep"><h2 class="st"><i>1</i>Elige tu ${esc(((T.cat(C.comboA) || {}).name || 'escritorio').toLowerCase())}</h2><div class="ogrid">${D.map(p => optCard(p, 'cbd', p.id === CB.desk)).join('') || '<p class="fine">No hay opciones disponibles por ahora.</p>'}</div></section>
      <section class="cbstep"><h2 class="st"><i>2</i>Elige tu ${esc(((T.cat(C.comboB) || {}).name || 'silla').toLowerCase())}</h2><div class="ogrid">${S.map(p => optCard(p, 'cbc', p.id === CB.chair)).join('') || '<p class="fine">No hay opciones disponibles por ahora.</p>'}</div></section></div>
      <aside class="sum cbsum"><h3>Tu combo</h3>
        <div class="ln" style="grid-template-columns:64px 1fr auto">${d ? `<div class="ph">${img(d) ? `<img src="${esc(imgFor(d, CB.dColor))}" alt="">` : ''}</div><div><b>${esc(d.name)}</b>${colorSel(d, 'cbdc', CB.dColor)}</div><span class="p">${q(T.price(d))}</span>` : `<div class="ph"></div><div><b style="color:var(--soft)">1. Elige tu escritorio</b></div><span></span>`}</div>
        <div class="ln" style="grid-template-columns:64px 1fr auto">${c ? `<div class="ph">${img(c) ? `<img src="${esc(imgFor(c, CB.cColor))}" alt="">` : ''}</div><div><b>${esc(c.name)}</b>${colorSel(c, 'cbcc', CB.cColor)}<div class="qty" style="height:36px;margin-top:10px;border-color:var(--line)"><button type="button" data-cbq="-1" aria-label="Menos sillas" style="width:32px">−</button><input value="${qn}" type="number" min="1" id="cbQ" aria-label="Cantidad de sillas" style="width:34px"><button type="button" data-cbq="1" aria-label="Más sillas" style="width:32px">+</button></div></div><span class="p">${q(T.price(c) * qn)}</span>` : `<div class="ph"></div><div><b style="color:var(--soft)">2. Elige tu silla</b></div><span></span>`}</div>
        <div class="rows"><div><span>Subtotal</span><span>${q(sub)}</span></div><div style="color:var(--chd)"><span>Descuento combo (${pct}%)</span><span>${disc ? '− ' + q(disc) : '—'}</span></div></div>
        <div class="tot"><span>Total</span><b>${q(sub - disc)}</b></div>
        <button class="btn dark wide" type="button" data-cbadd${d && c ? '' : ' disabled'}>${d && c ? 'Añadir combo al carrito' : 'Elige escritorio y silla'}</button>
        <p class="fine" style="margin-top:14px">El descuento se aplica al total del combo. Puedes agregar más sillas al mismo escritorio.</p></aside></div>`;
};
let CO = {ship:'domicilio', pay:'transferencia', busy:false, err:''};
const checkout = () => {
  const L = cartLive(); if (!L.length) return `<div class="wrap done"><h1 class="h2">Tu carrito está vacío</h1><p class="lead" style="margin:16px auto 30px">Agrega productos para hacer tu pedido.</p><a class="btn dark" href="#/tienda">Ir a la tienda</a></div>`;
  const C = T.C(), tt = cartTot(), sub = tt.sub, fee = CO.ship === 'domicilio' ? T.n(C.shipFee) : 0, v = id => esc((CO.f || {})[id] || '');
  return `<div class="wrap"><nav class="crumb" style="padding-top:34px"><a href="#/">Inicio</a><span>/</span><a href="#" data-cart>Carrito</a><span>/</span><span>Finalizar pedido</span></nav><h1 class="h2" style="margin-top:8px">Finalizar <b>pedido</b></h1>
    <div class="co"><form id="coF" novalidate>
      <fieldset><h2 class="st"><i>1</i>Tus datos</h2><div class="fl">
        <div class="two"><label class="f">Nombre completo *<input id="cN" autocomplete="name" value="${v('cN')}"></label><label class="f">Teléfono *<input id="cT" type="tel" autocomplete="tel" placeholder="5555 5555" value="${v('cT')}"></label></div>
        <label class="f">Correo electrónico<input id="cE" type="email" autocomplete="email" value="${v('cE')}"></label>
        <div class="two"><label class="f">NIT para factura<input id="cNit" placeholder="CF" value="${v('cNit')}"></label><label class="f">Nombre en la factura<input id="cFn" placeholder="Si es distinto" value="${v('cFn')}"></label></div></div></fieldset>
      <fieldset><h2 class="st"><i>2</i>Entrega</h2><div class="radio">
        <label><input type="radio" name="ship" value="domicilio"${CO.ship === 'domicilio' ? ' checked' : ''}><span><b>Envío a domicilio</b><small>Te lo llevamos a tu oficina o casa</small></span><em>${fee || CO.ship !== 'domicilio' ? (T.n(C.shipFee) ? q(C.shipFee) : 'Sin costo') : 'Sin costo'}</em></label>
        <label><input type="radio" name="ship" value="recoger"${CO.ship === 'recoger' ? ' checked' : ''}><span><b>Recoger en tienda</b><small>${esc(C.address || 'Te confirmamos la dirección')}</small></span><em>Sin costo</em></label></div>
        ${CO.ship === 'domicilio' ? `<div class="fl" style="margin-top:18px"><label class="f">Dirección *<input id="cA" autocomplete="street-address" placeholder="Calle, número, edificio, oficina" value="${v('cA')}"></label><div class="two"><label class="f">Zona o municipio *<input id="cZ" placeholder="Ej. Zona 10" value="${v('cZ')}"></label><label class="f">Departamento<input id="cD" value="${v('cD') || 'Guatemala'}"></label></div></div>` : ''}</fieldset>
      <fieldset style="border:0;margin:0"><h2 class="st"><i>3</i>Pago</h2><div class="radio">
        <label><input type="radio" name="pay" value="transferencia"${CO.pay === 'transferencia' ? ' checked' : ''}><span><b>Transferencia o depósito</b><small>Te enviamos los datos bancarios al confirmar</small></span></label>
        <label><input type="radio" name="pay" value="contraentrega"${CO.pay === 'contraentrega' ? ' checked' : ''}><span><b>Pago contra entrega</b><small>Pagas al recibir tu pedido</small></span></label>
        ${CO.ship === 'recoger' ? `<label><input type="radio" name="pay" value="tienda"${CO.pay === 'tienda' ? ' checked' : ''}><span><b>Pago en tienda</b><small>Pagas al recoger</small></span></label>` : ''}</div>
        <label class="f" style="margin-top:20px">Comentarios del pedido<textarea id="cO" placeholder="Horario de entrega, nivel o acceso del edificio, color preferido…">${v('cO')}</textarea></label></fieldset>
    </form>
    <aside class="sum"><h3>Resumen</h3>${L.map(l => { const p = T.prod(l.id); return `<div class="ln"><div class="ph">${imgFor(p, l.color) ? `<img src="${esc(imgFor(p, l.color))}" alt="">` : ''}</div><div><b>${esc(p.name)}</b><small>${l.combo && tt.groups[l.combo] ? 'Combo · ' : ''}${l.color ? esc(l.color) + ' · ' : ''}Cant. ${l.qty}${T.stock(p) < l.qty ? ' · ' + (T.stock(p) ? `${l.qty - T.stock(p)} bajo pedido` : 'bajo pedido') : ''}</small></div><span class="p">${q(T.price(p) * l.qty)}</span></div>` }).join('')}
      <div class="rows"><div><span>Subtotal</span><span>${q(sub)}</span></div>${tt.disc ? `<div style="color:var(--chd)"><span>Descuento combo (${tt.pct}%)</span><span>− ${q(tt.disc)}</span></div>` : ''}<div><span>Entrega</span><span>${fee ? q(fee) : 'Sin costo'}</span></div></div>
      <div class="tot"><span>Total</span><b>${q(sub - tt.disc + fee)}</b></div>
      <p class="err" id="coErr" role="alert">${esc(CO.err)}</p>
      <button class="btn dark wide" type="button" id="placeO"${CO.busy ? ' disabled' : ''}>${CO.busy ? 'Enviando pedido…' : 'Confirmar pedido'}</button>
      <p class="fine" style="margin-top:14px">${waLink('x') ? 'Al confirmar, te llevamos a WhatsApp para enviarnos tu pedido y coordinar la entrega' : 'Al confirmar, te contactamos para coordinar la entrega'}${CO.pay === 'transferencia' ? ' y el pago' : ''}.</p></aside></div></div>`;
};
/* mensaje de WhatsApp con todo el pedido */
const orderMsg = o => {
  const c = o.customer || {}, L = [`Hola ASPEN, acabo de hacer el pedido *${o.num}* en la tienda en línea.`, ''];
  o.items.forEach(l => L.push(`• ${l.name}${l.color ? ' (' + l.color + ')' : ''} × ${l.qty} — ${q(l.price * l.qty)}${l.backorder ? ' · ' + l.backorder + ' bajo pedido' : ''}`));
  L.push(''); if (o.disc) L.push(`Descuento combo: −${q(o.disc)}`); if (o.ship) L.push(`Envío: ${q(o.ship)}`); L.push(`*Total: ${q(o.total)}*`, '');
  L.push(`Nombre: ${c.name}`, `Teléfono: ${c.phone}`); if (c.nit && c.nit !== 'CF') L.push(`NIT: ${c.nit}`);
  L.push(`Entrega: ${T.SHIP[o.shipMethod] || ''}${o.shipMethod === 'domicilio' ? ' — ' + [c.address, c.zone, c.dept].filter(Boolean).join(', ') : ''}`, `Pago: ${T.PAY[o.pay] || ''}`);
  if (o.notes) L.push(`Comentarios: ${o.notes}`);
  return L.join('\n');
};
let waTimer = 0, waPending = false;
const thanks = () => {
  let o = null; try { o = JSON.parse(sessionStorage.getItem('aspen-ultimo') || 'null') } catch (e) {}
  if (!o) return `<div class="wrap done"><h1 class="h2">Gracias por tu compra</h1><p class="lead" style="margin:16px auto 30px">Tu pedido fue recibido.</p><a class="btn dark" href="#/">Volver al inicio</a></div>`;
  const C = T.C(), w = waLink(orderMsg(o));
  /* lleva al cliente a WhatsApp con su pedido (una sola vez por pedido; en la vista previa de Claude solo queda el botón) */
  const auto = (w && !o.waSent && window.self === window.top) || waPending;
  if (auto && !waPending) { waPending = true; o.waSent = true; try { sessionStorage.setItem('aspen-ultimo', JSON.stringify(o)) } catch (e) {} clearTimeout(waTimer); waTimer = setTimeout(() => { waPending = false; location.href = w }, 2500) }
  return `<div class="wrap done"><div class="ck">${ico('check', 34)}</div><div class="kick">Pedido recibido</div><h1 class="h2" style="margin-top:14px">Gracias, <b>${esc(String(o.customer.name).split(' ')[0])}</b></h1>
    <p class="lead" style="margin:18px auto 0">${auto ? 'Te estamos llevando a <b>WhatsApp</b> para enviarnos tu pedido y confirmarlo de inmediato…' : w ? 'Envíanos tu pedido por <b>WhatsApp</b> para confirmarlo de inmediato. También te contactaremos al ' + esc(o.customer.phone) + '.' : 'Recibimos tu pedido. Un asesor te contactará al ' + esc(o.customer.phone) + ' para confirmar los detalles y coordinar la entrega.'}</p>
    <div class="num">Pedido<b>${esc(o.num)}</b></div>${w ? `<div style="margin-top:22px"><a class="btn dark" href="${esc(w)}" target="_blank" rel="noopener">${ico('wa', 18)} Abrir WhatsApp con mi pedido</a></div>` : ''}
    <div class="box"><h3>Resumen</h3>${o.items.map(l => `<p style="display:flex;justify-content:space-between;gap:12px;color:var(--ink2)"><span>${esc(l.name)}${l.color ? ' · ' + esc(l.color) : ''} × ${l.qty}</span><span>${q(l.price * l.qty)}</span></p>`).join('')}${o.disc ? `<p style="display:flex;justify-content:space-between;color:var(--chd)"><span>Descuento combo (${o.discPct}%)</span><span>− ${q(o.disc)}</span></p>` : ''}<p style="display:flex;justify-content:space-between;border-top:1px solid var(--line);padding-top:12px;color:var(--ink);font-weight:600"><span>Total</span><span>${q(o.total)}</span></p><p>${esc(T.SHIP[o.shipMethod])} · ${esc(T.PAY[o.pay])}</p>${o.shipMethod === 'recoger' && C.address ? `<p>Recógelo en: <b>${esc(C.address)}</b>${wazeLink() ? ` · <a href="${esc(wazeLink())}" target="_blank" rel="noopener" style="text-decoration:underline">Abrir en Waze</a>` : ''}${mapLink() ? ` · <a href="${esc(mapLink())}" target="_blank" rel="noopener" style="text-decoration:underline">Google Maps</a>` : ''}</p>` : ''}</div>
    ${o.pay === 'transferencia' ? `<div class="box"><h3>Datos para tu pago</h3><p>${esc(C.bank || 'Te enviaremos los datos bancarios por WhatsApp o correo al confirmar tu pedido.')}</p><p>Indica tu número de pedido <b>${esc(o.num)}</b> en la boleta o transferencia.</p></div>` : ''}
    <div class="ctas">${w ? `<a class="btn dark" href="${esc(w)}" target="_blank" rel="noopener">${ico('wa', 18)} Enviar pedido por WhatsApp</a>` : ''}<a class="btn out" href="#/tienda">Seguir comprando</a></div></div>`;
};
const notFound = () => `<div class="wrap done"><h1 class="h2">No encontramos esta página</h1><p class="lead" style="margin:16px auto 30px">Puede que el producto ya no esté disponible.</p><a class="btn dark" href="#/tienda">Ir a la tienda</a></div>`;

/* ---------- carrito (panel lateral) ---------- */
const lineHTML = l => { const p = T.prod(l.id), k = lk(l); return `<div class="ln"><a class="ph" href="#/p/${esc(p.slug || p.id)}" data-closeall>${imgFor(p, l.color) ? `<img src="${esc(imgFor(p, l.color))}" alt="">` : ''}</a><div><b>${esc(p.name)}</b><small>${l.color ? esc(l.color) + ' · ' : ''}${q(T.price(p))} c/u</small>${T.stock(p) < l.qty ? `<small style="color:var(--chd)">${T.stock(p) ? `${l.qty - T.stock(p)} de ${l.qty} bajo pedido` : 'Bajo pedido'}</small>` : ''}
    <div class="rw"><div class="qty"><button type="button" data-cq="-1" data-k="${esc(k)}" aria-label="Menos">−</button><input value="${l.qty}" type="number" min="1" data-ci="${esc(k)}" aria-label="Cantidad"><button type="button" data-cq="1" data-k="${esc(k)}" aria-label="Más">+</button></div><b>${q(T.price(p) * l.qty)}</b></div>${l.combo ? '' : `<button class="rm" type="button" data-crm="${esc(k)}">Quitar</button>`}</div></div>` };
const drawCart = () => {
  const L = cartLive();
  if (!L.length) { $('cBody').innerHTML = `<div class="cempty">${ico('bag', 40)}<p>Tu carrito está vacío.</p></div>`; $('cFoot').innerHTML = `<a class="btn dark wide" href="#/tienda" data-closeall>Ir a la tienda</a>`; return }
  const t = cartTot(), seen = {};
  $('cBody').innerHTML = L.map(l => { if (!l.combo) return lineHTML(l); if (seen[l.combo]) return ''; seen[l.combo] = 1; const G = L.filter(x => x.combo === l.combo), ok = !!t.groups[l.combo], st = G.reduce((a, x) => a + T.price(T.prod(x.id)) * x.qty, 0);
    return `<div class="cbx"><div class="cbh"><span>Combo${ok ? ` · −${t.pct}%` : ''}</span>${ok ? `<em>Ahorras ${q(st * t.pct / 100)}</em>` : ''}</div>${G.map(lineHTML).join('')}<button class="rm" type="button" data-crmc="${esc(l.combo)}">Quitar combo</button></div>` }).join('');
  $('cFoot').innerHTML = `${t.disc ? `<div class="tot" style="font-size:14px"><span style="letter-spacing:.06em;text-transform:none;font-weight:500">Subtotal</span><span>${q(t.sub)}</span></div><div class="tot" style="font-size:14px;color:var(--chd)"><span style="letter-spacing:.06em;text-transform:none;font-weight:500">Descuento combo</span><span>− ${q(t.disc)}</span></div>` : ''}<div class="tot"><span>${t.disc ? 'Total' : 'Subtotal'}</span><b>${q(t.sub - t.disc)}</b></div><p class="fine">La entrega se calcula al finalizar el pedido.</p><a class="btn dark wide" href="#/pedido" data-closeall>Finalizar pedido</a>`;
};
let lastFocus = null;
const openLayer = el => { lastFocus = document.activeElement; closeAll(true); el.classList.add('on'); el.setAttribute('aria-hidden', 'false'); $('veil').classList.add('on'); document.body.style.overflow = 'hidden' };
const openCart = () => { drawCart(); openLayer($('cart')); setTimeout(() => $('cart').querySelector('[data-closeall]').focus(), 50) };
const closeAll = keep => { ['cart', 'srch', 'mnav'].forEach(i => { $(i).classList.remove('on'); $(i).setAttribute('aria-hidden', 'true') }); $('veil').classList.remove('on'); document.body.style.overflow = ''; if (!keep && lastFocus && lastFocus.focus) lastFocus.focus() };
const drawSearch = () => {
  const s = $('sq').value.trim().toLowerCase(); const L = s ? T.live().filter(p => [p.name, p.sku, catName(p), p.short, p.dims].join(' ').toLowerCase().includes(s)).slice(0, 12) : T.live().filter(p => p.featured).slice(0, 6);
  $('sres').innerHTML = (L.length ? L.map(p => `<a href="#/p/${esc(p.slug || p.id)}" data-closeall>${img(p) ? `<img src="${esc(img(p))}" alt="">` : '<span></span>'}<span><b>${esc(p.name)}</b><small>${q(T.price(p))} · ${esc(catName(p))}</small></span></a>`).join('') : `<p style="color:var(--mut)">No encontramos productos con “${esc(s)}”.</p>`);
};

/* ---------- enrutador ---------- */
const render = () => {
  if (T.failed && !T.ok) { $('app').innerHTML = `<div class="wrap done"><h1 class="h2">No pudimos cargar la tienda</h1><p class="lead" style="margin:16px auto 0">Revisa tu conexión y vuelve a intentarlo en unos minutos.</p></div>`; return }
  if (!T.ok) return;
  chrome(); drawCount();
  const h = location.hash.replace(/^#\/?/, ''), [a, b] = h.split('/').map(decodeURIComponent);
  const html = !a ? home() : a === 'tienda' ? listing('') : a === 'c' ? listing(b) : a === 'p' ? product(b) : a === 'combo' ? comboPage(b) : a === 'pedido' ? checkout() : a === 'gracias' ? thanks() : notFound();
  const y = window.scrollY, fresh = rendered !== location.hash; $('app').innerHTML = html; if (!fresh) window.scrollTo({top:y, behavior:'instant'});
  rendered = location.hash;
  loadPixel();
  if (fresh && pixelOn()) {
    if (pxFirst) pxFirst = false; else track('PageView');
    const p = a === 'p' ? T.bySlug(b) : null;
    if (p) track('ViewContent', {content_ids:[p.sku || p.id], content_name:p.name, content_category:catName(p), content_type:'product', value:T.price(p), currency:'GTQ'});
    if (a === 'pedido' && cartLive().length) { const t = cartTot(); track('InitiateCheckout', {content_ids:cartLive().map(l => (T.prod(l.id).sku || l.id)), num_items:cartCount(), value:T.r2(t.sub - t.disc), currency:'GTQ'}) }
    if (a === 'c' && T.cat(b)) track('ViewContent', {content_name:T.cat(b).name, content_type:'product_group'});
  }
  document.title = a === 'p' && T.bySlug(b) ? `${T.bySlug(b).name} · ASPEN` : a === 'c' && T.cat(b) ? `${T.cat(b).name} · ASPEN` : 'ASPEN · Mobiliario de oficina de alta gama';
  if ($('cart').classList.contains('on')) drawCart();
};
let rendered = null, pxFirst = true;
window.addEventListener('hashchange', () => { clearTimeout(waTimer); waPending = false; if (/^#\/?panel$/.test(location.hash)) { location.href = 'panel.html'; return } if (/^#(contacto)?$/.test(location.hash)) return; CO.err = ''; closeAll(true); render(); window.scrollTo({top:0, behavior:'instant'}) });
window.addEventListener('scroll', () => $('hd').classList.toggle('sc', window.scrollY > 10), {passive:true});

/* ---------- eventos ---------- */
const readCO = () => { CO.f = CO.f || {}; ['cN', 'cT', 'cE', 'cNit', 'cFn', 'cA', 'cZ', 'cD', 'cO'].forEach(i => { if ($(i)) CO.f[i] = $(i).value }) };
document.addEventListener('click', async e => {
  const t = e.target.closest('button, a'); if (!t) return; const d = t.dataset;
  if ('closeall' in d) { if (t.tagName === 'BUTTON') { closeAll(); return } closeAll(true); return }
  if ('cart' in d) { e.preventDefault(); openCart(); return }
  if (d.scroll) { e.preventDefault(); $(d.scroll).scrollIntoView({behavior:'smooth'}); return }
  if (t.id === 'openC') return openCart();
  if (t.id === 'openS') { openLayer($('srch')); drawSearch(); setTimeout(() => $('sq').focus(), 60); return }
  if (t.id === 'burger') { openLayer($('mnav')); return }
  if (d.quick) { const p = T.prod(d.quick); if ((p.colors || []).length > 1) { location.hash = '#/p/' + (p.slug || p.id); return } addCart(d.quick, 1, (p.colors || [])[0]); return }
  if (d.add) { addCart(d.add, Math.max(1, parseInt($('pQ').value) || 1), G.color); return }
  if (d.g != null) { G.i = +d.g; const p = T.prod(G.pid), u = T.src((p.imgs || [])[G.i]); if ($('gMain')) $('gMain').src = u; document.querySelectorAll('[data-g]').forEach(b => b.setAttribute('aria-current', b.dataset.g === d.g)); return }
  if (d.color) { G.color = d.color; document.querySelectorAll('[data-color]').forEach(b => b.setAttribute('aria-pressed', b.dataset.color === d.color)); $('cSel').textContent = d.color; const p = T.prod(G.pid), ci = (p.colors || []).indexOf(d.color); if (ci >= 0 && (p.imgs || []).length >= p.colors.length) { const g = document.querySelector(`[data-g="${ci}"]`); if (g) g.click() } return }
  if (d.qd) { const p = T.prod(G.pid), i = $('pQ'); G.qty = Math.min(maxQty(p) || 1, Math.max(1, (parseInt(i.value) || 1) + Number(d.qd))); i.value = G.qty; return }
  if (d.cq) { const l = CART.find(x => lk(x) === d.k), p = T.prod(l.id), n = Math.max(1, T.n(l.qty) + Number(d.cq)); if (n > maxQty(p)) { toast(`Solo hay ${maxQty(p)} unidades disponibles.`); return } l.qty = n; saveCart(); drawCart(); if (location.hash === '#/pedido') { readCO(); render() } return }
  if (d.cbd) { CB.desk = d.cbd; CB.dColor = ''; render(); return }
  if (d.cbc) { CB.chair = d.cbc; CB.cColor = ''; render(); return }
  if (d.cbdc) { CB.dColor = d.cbdc; render(); return }
  if (d.cbcc) { CB.cColor = d.cbcc; render(); return }
  if (d.cbq) { const c = T.prod(CB.chair); CB.qty = Math.min(maxQty(c) || 1, Math.max(1, T.n(CB.qty) + Number(d.cbq))); render(); return }
  if ('cbadd' in d) { addCombo(); return }
  if (d.crmc) { CART = CART.filter(x => x.combo !== d.crmc); saveCart(); drawCart(); if (location.hash === '#/pedido') { readCO(); render() } return }
  if (d.crm) { CART = CART.filter(x => lk(x) !== d.crm); saveCart(); drawCart(); if (location.hash === '#/pedido') { readCO(); render() } return }
  if (t.id === 'placeO') {
    readCO(); const f = CO.f, need = [['cN', 'Escribe tu nombre.'], ['cT', 'Escribe tu teléfono.']].concat(CO.ship === 'domicilio' ? [['cA', 'Escribe la dirección de entrega.'], ['cZ', 'Escribe la zona o municipio.']] : []);
    for (const [id, m] of need) if (!String(f[id] || '').trim()) { CO.err = m; $('coErr').textContent = m; $(id).focus(); $(id).closest('.f').classList.add('bad'); return }
    if (String(f.cT).replace(/\D/g, '').length < 8) { CO.err = 'Escribe un teléfono válido de 8 dígitos.'; $('coErr').textContent = CO.err; $('cT').focus(); return }
    if (f.cE && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.cE)) { CO.err = 'Revisa el correo electrónico.'; $('coErr').textContent = CO.err; $('cE').focus(); return }
    CO.busy = true; CO.err = ''; t.disabled = true; t.textContent = 'Enviando pedido…';
    try {
      const o = await T.placeOrder(cartLive(), {name:f.cN.trim(), phone:f.cT.trim(), email:(f.cE || '').trim(), nit:(f.cNit || '').trim() || 'CF', billName:(f.cFn || '').trim(), address:CO.ship === 'domicilio' ? (f.cA || '').trim() : '', zone:CO.ship === 'domicilio' ? (f.cZ || '').trim() : '', dept:CO.ship === 'domicilio' ? (f.cD || '').trim() : ''}, {ship:CO.ship, pay:CO.pay, notes:(f.cO || '').trim()});
      try { sessionStorage.setItem('aspen-ultimo', JSON.stringify(o)) } catch (e) {}
      track('Purchase', {content_ids:o.items.map(l => l.sku || l.pid), contents:o.items.map(l => ({id:l.sku || l.pid, quantity:l.qty, item_price:l.price})), content_type:'product', num_items:o.items.reduce((a, l) => a + l.qty, 0), value:T.n(o.total), currency:'GTQ', order_id:o.num});
      CART = []; saveCart(); CO = {ship:'domicilio', pay:'transferencia', busy:false, err:''}; location.hash = '#/gracias';
    } catch (err) { CO.busy = false; CO.err = err && err.user ? err.message : 'No pudimos enviar tu pedido. Intenta de nuevo o escríbenos por WhatsApp.'; console.error(err); readCO(); render() }
    return;
  }
});
document.addEventListener('click', e => { const a = e.target.closest('a[href^="https://wa.me"]'); if (a) track('Contact', {content_name:'WhatsApp'}); const z = e.target.closest('a[href^="https://waze.com"], a[href^="https://www.google.com/maps"]'); if (z) track('FindLocation') }, true);
document.addEventListener('change', e => {
  const t = e.target;
  if (t.name === 'ship') { readCO(); CO.ship = t.value; if (CO.ship !== 'recoger' && CO.pay === 'tienda') CO.pay = 'transferencia'; render() }
  if (t.name === 'pay') { readCO(); CO.pay = t.value; render() }
  if (t.dataset.f === 'sort') { F.sort = t.value; render() }
  if (t.dataset.f === 'stock') { F.stock = t.checked; render() }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'sq') drawSearch();
  if (t.id === 'cbQ') { const c = T.prod(CB.chair); CB.qty = Math.min(maxQty(c) || 1, Math.max(1, parseInt(t.value) || 1)) }
  if (t.dataset.ci) { const l = CART.find(x => lk(x) === t.dataset.ci), p = T.prod(l.id); l.qty = Math.min(maxQty(p) || 1, Math.max(1, parseInt(t.value) || 1)); saveCart() }
  if (t.closest && t.closest('.f.bad')) t.closest('.f').classList.remove('bad');
  if (t.closest && t.closest('#coF') && $('coErr') && CO.err) { CO.err = ''; $('coErr').textContent = '' }
});
document.addEventListener('focusout', e => { if (e.target.dataset && e.target.dataset.ci) drawCart(); if (e.target.id === 'cbQ') render() });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll() });
$('veil').addEventListener('click', () => closeAll());

/* acceso rápido al panel (si la dirección termina en #panel) */
if (/^#\/?panel$/.test(location.hash)) location.replace('panel.html');
drawCount();
T.on(() => { if ($('coF')) readCO(); render() });
T.start();
})();
