# ASPEN · Tienda en línea — guía para ponerla en línea

La tienda y su panel van **totalmente separados del ERP**: otro proyecto de Supabase, otro repositorio de GitHub y otro sitio de Netlify. Nada de esto toca el ERP.

## Qué hay en esta carpeta

| Carpeta / archivo | Para qué sirve |
|---|---|
| `public/` | La tienda (`index.html`) y el panel (`panel.html`) |
| `supabase/PASO 2 - pegar en SQL Editor.sql` | Crea la base de datos de la tienda, con su seguridad y el catálogo inicial |
| `supabase/PASO 3 - funcion usuarios-tienda.ts` | Función del servidor que crea los usuarios del panel |
| `scripts/build.mjs`, `package.json`, `netlify.toml` | Instrucciones para que Netlify arme y publique la página |

## Paso 1 · Crear el proyecto NUEVO en Supabase
1. Entra a supabase.com → **New project**.
2. Nombre: `aspen-tienda`. Escribe una contraseña para la base de datos y guárdala. Elige la región más cercana (por ejemplo, East US).
3. Espera a que termine de crearse (1 o 2 minutos).

> ⚠️ Desde aquí, revisa siempre arriba a la izquierda que estés en **aspen-tienda** y no en el proyecto del ERP.

## Paso 2 · Crear la base de datos
1. Menú izquierdo → **SQL Editor** → **New query**.
2. Abre `supabase/PASO 2 - pegar en SQL Editor.sql`, copia **todo** y pégalo.
3. Presiona **Run**. Debe decir **Success. No rows returned**.

## Paso 3 · Función de usuarios
1. Menú izquierdo → **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Nombre exacto: `usuarios-tienda`.
3. Borra el ejemplo, pega todo `supabase/PASO 3 - funcion usuarios-tienda.ts` y presiona **Deploy function**.
4. Entra a la función → **Settings** (o Details) → apaga **Verify JWT** / **Enforce JWT verification** → **Save**. La función revisa por su cuenta quién la llama.

## Paso 4 · Ajustes de acceso
1. **Authentication** → **Sign In / Providers**.
2. **Email** debe estar activado.
3. Apaga **Allow new users to sign up** → **Save**. Los usuarios del panel se crean solo desde el panel.

## Paso 5 · Copiar las claves públicas
**Project Settings** → **API Keys** (y **Data API** para la URL). Copia:
- **Project URL**: `https://xxxx.supabase.co`
- **Publishable key**: empieza con `sb_publishable_…` (o la clave **anon public**)

> Nunca uses la clave **secret** / **service_role** en Netlify ni en GitHub.

## Paso 6 · Subir a GitHub (repositorio nuevo)
1. github.com → **New repository** → nombre `aspen-tienda` → **Create**.
2. **uploading an existing file** → arrastra las carpetas `public`, `scripts` y `supabase`, y los archivos `package.json`, `netlify.toml` y `README.md`.
3. **Commit changes**. Revisa que en GitHub se vean las carpetas.

## Paso 7 · Publicar en Netlify (sitio nuevo)
1. app.netlify.com → **Add new project** → **Import an existing project** → **GitHub** → `aspen-tienda`.
2. Antes de publicar, en **Environment variables**, agrega:
   - `SUPABASE_URL` = tu Project URL
   - `SUPABASE_ANON_KEY` = tu Publishable key
3. **Deploy**. Espera a que diga **Published**.
4. **Project configuration** → **Change project name** → `aspen-tienda` (o el que esté libre). Tu tienda queda en `https://aspen-tienda.netlify.app`.

## Paso 8 · Primer ingreso al panel
1. Abre `https://aspen-tienda.netlify.app/panel`.
2. Crea tu **usuario administrador**. Esta pantalla solo aparece la primera vez.
3. En **Portada y textos**, llena WhatsApp, teléfono, correo, horario y datos bancarios.
4. Haz un pedido de prueba en la tienda, revísalo en **Pedidos** y luego cancélalo o bórralo.

## Tu propio dominio (después)
En Netlify: **Domain management** → **Add a domain** → sigue las instrucciones para apuntar tu dominio. El candado (https) se activa solo. No cambia nada de la tienda ni de los datos.

## Actualizaciones futuras
- **Cambios de diseño o funciones:** se suben los archivos nuevos a GitHub y Netlify publica solo. Tus productos y pedidos no se tocan.
- **Si un cambio necesita base de datos:** vendrá un SQL nuevo para pegar en el SQL Editor del proyecto **aspen-tienda**.
- **Para volver atrás:** Netlify → **Deploys** → elige una versión anterior → **Publish deploy**.
