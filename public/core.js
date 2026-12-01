/* ================= ASPEN Tienda · utilidades comunes =================
   Lo comparten la tienda (index.html) y el panel (panel.html).
   La conexión con la base de datos está en data.js.                      */
(() => {
const T = window.TD = {cats:[], prods:[], cfg:{}, orders:[], users:[], db:null, assets:null, ok:false, failed:false, hooks:[]};
T.$ = id => document.getElementById(id);
T.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
T.n = v => { const x = Number(v); return isFinite(x) ? x : 0 };
T.r2 = v => Math.round(T.n(v) * 100) / 100;
T.q = v => 'Q ' + T.n(v).toLocaleString('es-GT', {minimumFractionDigits:0, maximumFractionDigits:2});
T.uid = p => (p || '') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
T.slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'producto';
T.today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) };
T.MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
T.fd = iso => { if (!iso) return '—'; const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return `${d} ${T.MES[m - 1].slice(0, 3)} ${y}` };
T.fdt = iso => { if (!iso) return '—'; const d = new Date(iso); if (isNaN(d)) return T.fd(iso); const loc = new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); return `${T.fd(loc)} · ${d.toLocaleTimeString('es-GT', {hour:'2-digit', minute:'2-digit'})}` };
/* imagen: archivo de la tienda (img/…), foto subida desde el panel (id) o enlace https */
T.src = v => !v ? '' : /^img\/[\w.-]+\.(jpg|png|webp)$/.test(v) ? v : /^[\w-]+$/.test(v) ? '/_blob/' + v : /^https:\/\/[^\s"'<>]+$/.test(v) ? v : '';
T.byOrder = (a, b) => (T.n(a.order) - T.n(b.order)) || String(a.name).localeCompare(String(b.name));
T.cat = id => T.cats.find(c => c.id === id);
T.prod = id => T.prods.find(p => p.id === id);
T.bySlug = s => T.prods.find(p => p.slug === s) || T.prod(s);
T.live = () => T.prods.filter(p => p.active !== false && T.cat(p.cat)).sort(T.byOrder);
T.price = p => T.n(p.sale) > 0 && T.n(p.sale) < T.n(p.price) ? T.n(p.sale) : T.n(p.price);
T.onSale = p => T.n(p.sale) > 0 && T.n(p.sale) < T.n(p.price);
T.stock = p => Math.max(0, Math.floor(T.n(p.stock)));
/* disponibilidad: en stock · bajo pedido (si se permite) · agotado */
T.avail = p => T.stock(p) > 0 ? 'stock' : p.backorder ? 'pedido' : 'agotado';
T.STATUS = {nuevo:['Nuevo', 'blue'], confirmado:['Confirmado', 'gold'], pagado:['Pagado', 'ok'], enviado:['En camino', 'gold'], entregado:['Entregado', 'ok'], cancelado:['Cancelado', 'bad']};
T.PAY = {transferencia:'Transferencia o depósito', contraentrega:'Pago contra entrega', tienda:'Pago en tienda'};
T.SHIP = {domicilio:'Envío a domicilio', recoger:'Recoger en tienda'};
T.DEFCFG = {
  announce:'Envío incluido en la Ciudad de Guatemala',
  heroKicker:'Colección ejecutiva', heroTitle:'El escritorio donde se toman las grandes decisiones.',
  heroText:'Mobiliario de oficina de alta gama, con acabados en madera, cuero e iluminación integrada.',
  heroImg:'img/ydr375d20e.jpg', heroImg2:'img/yfa398-9c.jpg',
  storyTitle:'Diseñado para liderar', storyText:'Cada pieza ASPEN combina líneas limpias, materiales nobles y detalles pensados para jornadas largas. Te acompañamos desde la elección hasta la entrega en tu oficina.', storyImg:'img/h508.jpg',
  whatsapp:'50240452053', email:'', phone:'+502 4045 2053', address:'Ciudad de Guatemala', waze:'ASPEN GT', hours:'Lunes a viernes · 8:00 a 17:00',
  shipText:'Envío incluido en la Ciudad de Guatemala. Para el interior te cotizamos el envío.',
  bank:'', shipFee:0, metaPixel:'',
  comboOn:true, comboPct:10, comboA:'escritorios', comboB:'sillas', comboTitle:'Arma tu combo', comboText:'Elige un escritorio y tu silla ejecutiva, y llévatelos con descuento sobre el total.'
};
T.C = () => ({...T.DEFCFG, ...T.cfg});
T.on = f => T.hooks.push(f);
let tm = 0; T.emit = () => { clearTimeout(tm); tm = setTimeout(() => T.hooks.forEach(f => { try { f() } catch (e) { console.error(e) } }), 16) };


/* combos: escritorio + silla con descuento sobre el total del combo */
T.comboPct = () => { const C = T.C(); return C.comboOn ? Math.min(90, Math.max(0, T.n(C.comboPct))) : 0 };
T.comboGroups = cart => { const C = T.C(), g = {}; cart.forEach(l => { if (l.combo) (g[l.combo] = g[l.combo] || []).push(l) }); const ok = {}; Object.entries(g).forEach(([k, L]) => { const cats = L.map(l => (T.prod(l.id || l.pid) || {}).cat || l.cat); if (cats.includes(C.comboA) && cats.includes(C.comboB)) ok[k] = L }); return ok };
T.cartTotals = cart => { const sub = T.r2(cart.reduce((a, l) => a + T.price(T.prod(l.id)) * T.n(l.qty), 0)), pct = T.comboPct(), G = T.comboGroups(cart);
  const disc = pct ? T.r2(Object.values(G).reduce((a, L) => a + L.reduce((b, l) => b + T.price(T.prod(l.id)) * T.n(l.qty), 0), 0) * pct / 100) : 0; return {sub, disc, pct, groups:G} };
})();
