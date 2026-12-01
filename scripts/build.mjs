// Construye la carpeta dist/ que publica Netlify.
// Lee SUPABASE_URL y SUPABASE_ANON_KEY de las variables de Netlify y genera dist/config.js.
// Nunca pongas aquí la clave secreta (service_role / sb_secret_…).
import {cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
if (existsSync(join(root, '.env'))) {
  for (const line of readFileSync(join(root, '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}
const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
const key = (process.env.SUPABASE_ANON_KEY || '').trim();
const fail = msg => { console.error('\n✖ ' + msg + '\n'); process.exit(1) };
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) fail('SUPABASE_URL falta o no tiene el formato https://xxxx.supabase.co');
if (!key) fail('Falta SUPABASE_ANON_KEY');
if (key.startsWith('sb_secret_')) fail('Pusiste una clave SECRETA. Usa la clave pública (publishable / anon).');
if (!key.startsWith('sb_publishable_')) {
  try {
    const payload = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString());
    if (payload.role !== 'anon') fail(`La clave tiene rol "${payload.role}". Usa la clave "anon public", nunca la service_role.`);
  } catch (e) { fail('SUPABASE_ANON_KEY no parece una clave válida de Supabase.') }
}
rmSync(dist, {recursive:true, force:true});
cpSync(join(root, 'public'), dist, {recursive:true});
mkdirSync(join(dist, 'vendor'), {recursive:true});
const lib = join(root, 'node_modules', '@supabase/supabase-js/dist/umd/supabase.js');
if (!existsSync(lib)) fail('No se encontró la librería de Supabase. Ejecuta "npm install" primero.');
cpSync(lib, join(dist, 'vendor', 'supabase.js'));
const userDomain = (process.env.TIENDA_USER_DOMAIN || 'panel.aspen.com.gt').trim().toLowerCase();
writeFileSync(join(dist, 'config.js'), `window.ASPEN_CONFIG = ${JSON.stringify({supabaseUrl:url, supabaseAnonKey:key, userDomain, builtAt:new Date().toISOString()})};\n`);
console.log('✔ Listo: dist/ generado para', url);
