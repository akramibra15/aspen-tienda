// =====================================================================
// ASPEN · TIENDA EN LÍNEA · función "usuarios-tienda"
// Crea el primer administrador y administra los usuarios del panel.
// Corre en el servidor de Supabase: aquí se usa la clave secreta del proyecto,
// que Supabase le entrega a la función solita y que nunca llega al navegador.
// =====================================================================
import { createClient } from "npm:@supabase/supabase-js@2";

const DOMAIN = Deno.env.get("TIENDA_USER_DOMAIN") ?? "panel.aspen.com.gt";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const fail = (error: string, status = 400) => json({ error }, status);
// Lee la clave del entorno: formato nuevo (JSON con varias claves) o antiguo (texto).
const pickKey = (jsonName: string, legacyName: string): string => {
  const raw = Deno.env.get(jsonName);
  if (raw) {
    try { const o = JSON.parse(raw); const v = o.default ?? Object.values(o)[0]; if (typeof v === "string" && v) return v; } catch { if (raw.startsWith("sb_")) return raw; }
  }
  return Deno.env.get(legacyName) ?? "";
};
const USER_RE = /^[a-z0-9._-]{3,30}$/;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return fail("Método no permitido", 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const service = pickKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
  if (!service) return fail("La función no encontró la clave secreta del proyecto.", 500);
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

  let body: any;
  try { body = await req.json(); } catch { return fail("Solicitud inválida"); }

  // ---------- Primer administrador (solo funciona si todavía no hay nadie) ----------
  if (body?.action === "setup") {
    const { count, error: cErr } = await admin.from("perfiles").select("id", { count: "exact", head: true });
    if (cErr) return fail("No se pudo revisar la base de datos: " + cErr.message, 500);
    if (count) return fail("Ya existe un administrador. Inicia sesión.", 409);
    const username = String(body.user ?? "").trim().toLowerCase(), name = String(body.name ?? "").trim().slice(0, 80), password = String(body.password ?? "");
    if (!name) return fail("Escribe tu nombre.");
    if (!USER_RE.test(username)) return fail("El usuario debe tener de 3 a 30 letras o números, sin espacios.");
    if (password.length < 8) return fail("La contraseña debe tener al menos 8 caracteres.");
    const { data, error } = await admin.auth.admin.createUser({ email: `${username}@${DOMAIN}`, password, email_confirm: true, user_metadata: { name, username } });
    if (error) return fail("No se pudo crear: " + error.message);
    const { error: pErr } = await admin.from("perfiles").insert({ id: data.user.id, username, name, role: "admin", active: true });
    if (pErr) { await admin.auth.admin.deleteUser(data.user.id); return fail("No se pudo crear el perfil: " + pErr.message, 500); }
    return json({ ok: true, id: data.user.id });
  }

  // ---------- A partir de aquí: solo un administrador activo ----------
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: who, error: whoErr } = await admin.auth.getUser(token);
  if (whoErr || !who?.user) return fail("Tu sesión venció. Vuelve a iniciar sesión.", 401);
  const { data: me } = await admin.from("perfiles").select("role, active").eq("id", who.user.id).maybeSingle();
  if (!me?.active || me.role !== "admin") return fail("Solo un administrador puede administrar usuarios.", 403);
  const otherAdmins = async (id: string) => (await admin.from("perfiles").select("id", { count: "exact", head: true }).eq("role", "admin").eq("active", true).neq("id", id)).count ?? 0;

  if (body?.action === "delete") {
    const id = String(body.id ?? "");
    if (!id) return fail("Falta el usuario.");
    if (id === who.user.id) return fail("No puedes eliminar tu propio usuario.");
    const { data: t } = await admin.from("perfiles").select("role, active").eq("id", id).maybeSingle();
    if (t?.role === "admin" && t.active && !(await otherAdmins(id))) return fail("Debe quedar al menos un administrador activo.");
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error && !/not.?found/i.test(error.message)) return fail("No se pudo eliminar: " + error.message);
    await admin.from("perfiles").delete().eq("id", id);
    return json({ ok: true });
  }

  if (body?.action !== "save" || !body.user) return fail("Acción no reconocida");
  const u = body.user;
  const username = String(u.user ?? "").trim().toLowerCase(), name = String(u.name ?? "").trim().slice(0, 80), password = String(u.password ?? "");
  const role = u.role === "admin" ? "admin" : "editor", active = u.active !== false;
  if (!name) return fail("Escribe el nombre.");
  if (!USER_RE.test(username)) return fail("El usuario debe tener de 3 a 30 letras o números, sin espacios.");
  if (!u.id && password.length < 8) return fail("La contraseña debe tener al menos 8 caracteres.");
  if (password && password.length < 8) return fail("La contraseña debe tener al menos 8 caracteres.");
  const { data: dup } = await admin.from("perfiles").select("id").eq("username", username).maybeSingle();
  if (dup && dup.id !== u.id) return fail("Ese usuario ya existe.");

  let id: string = u.id;
  if (id) {
    const { data: cur } = await admin.from("perfiles").select("role, active").eq("id", id).maybeSingle();
    if (!cur) return fail("Usuario no encontrado.", 404);
    if (id === who.user.id && !active) return fail("No puedes desactivar tu propio usuario.");
    if (cur.role === "admin" && cur.active && (role !== "admin" || !active) && !(await otherAdmins(id))) return fail("Debe quedar al menos un administrador activo.");
    const changes: Record<string, unknown> = { email: `${username}@${DOMAIN}`, email_confirm: true, user_metadata: { name, username }, ban_duration: active ? "none" : "876000h" };
    if (password) changes.password = password;
    const { error } = await admin.auth.admin.updateUserById(id, changes);
    if (error) return fail("No se pudo actualizar: " + error.message);
  } else {
    const { data, error } = await admin.auth.admin.createUser({ email: `${username}@${DOMAIN}`, password, email_confirm: true, user_metadata: { name, username } });
    if (error) return fail(/already|registered|exists/i.test(error.message) ? "Ese usuario ya existe." : "No se pudo crear: " + error.message);
    id = data.user.id;
  }
  const { error: pErr } = await admin.from("perfiles").upsert({ id, username, name, role, active });
  if (pErr) return fail("No se pudo guardar el perfil: " + pErr.message, 500);
  return json({ ok: true, id });
});
