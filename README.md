# GUSTOS — Plataforma de prevención del desperdicio alimentario

Plataforma web de código abierto para cuantificar y reducir el desperdicio alimentario en comedores escolares. Cada centro registra a diario lo que se desperdicia en cocina y en comedor, y la plataforma calcula indicadores, impactos ambientales, sociales y económicos, e informes en PDF y Excel.

Desarrollada en el marco de un proyecto europeo con escuelas del País Vasco y Cataluña.

**Socios:** Fundació Espigoladors · Basque Culinary Center · Ausolan · Elika · Generalitat de Catalunya
**Licencia:** MIT · **Financiación:** Unión Europea

Este repositorio contiene el código y el esquema de la base de datos, sin datos de ninguna escuela. Puedes descargarlo o hacer un fork para montar tu propia instalación.

---

## Qué necesitas

| Para | Herramienta |
| --- | --- |
| Ejecutar la aplicación | [Node.js](https://nodejs.org/) 20 o superior y [pnpm](https://pnpm.io/installation) 10 |
| La base de datos en tu máquina | [Docker](https://docs.docker.com/get-docker/) y la [CLI de Supabase](https://supabase.com/docs/guides/cli/getting-started) |
| Desplegar la aplicación en un servidor propio | Docker (con Docker Compose), o Node y un Chromium del sistema |

La aplicación tiene dos piezas:

- **La aplicación web** (Next.js), que es este código.
- **Un proyecto de Supabase**, que aporta la base de datos PostgreSQL, la autenticación y el almacenamiento de ficheros. Puede ser el Supabase local en Docker (para probar), [Supabase Cloud](https://supabase.com/) o un [Supabase autoalojado](https://supabase.com/docs/guides/self-hosting/docker).

---

## Instalación en tu máquina (para probar o desarrollar)

### 1. Descargar el código e instalar dependencias

```bash
git clone https://github.com/espigoladors/gustos-tool.git
cd gustos-tool
pnpm install
```

### 2. Levantar Supabase en Docker

Con Docker en marcha:

```bash
supabase start
```

La primera vez descarga las imágenes y tarda unos minutos. Al terminar, la base de datos ya tiene el esquema completo y los catálogos (ingredientes y tipos de intervención), porque aplica las migraciones de `supabase/migrations/`.

El comando muestra las direcciones y claves locales. Puedes volver a verlas con:

```bash
supabase status
```

### 3. Configurar las variables de entorno

```bash
cp .env.local.example .env.local
```

Edita `.env.local` con los valores que ha mostrado `supabase status`:

| Variable | Valor en local |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `Project URL` (normalmente `http://127.0.0.1:54321`) |
| `NEXT_PUBLIC_PUBLISHABLE_KEY` | `Publishable`, dentro de *Authentication Keys* |
| `SUPABASE_SECRET_KEY` | `Secret`, dentro de *Authentication Keys* |
| `NEXT_PUBLIC_APP_URL` y `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` |

> `SUPABASE_SECRET_KEY` da acceso total a la base de datos. No la publiques ni la subas a ningún repositorio.

### 4. Crear el primer superadministrador

Los usuarios se dan de alta por invitación desde el panel, así que hace falta crear a mano el primero:

```bash
node scripts/create-superadmin.mjs tu@email.com "Tu nombre"
```

Pide la contraseña por teclado (mínimo 10 caracteres, con al menos una letra, un número y un símbolo).

### 5. Arrancar la aplicación

```bash
pnpm dev
```

Abre [http://localhost:3000/es/admin-login](http://localhost:3000/es/admin-login) y entra con el superadministrador que acabas de crear. Las escuelas entran por `/es/login`.

Para parar Supabase cuando termines (los datos se conservan):

```bash
supabase stop
```

> Si al descargar un informe PDF aparece un error de Chromium, instálalo a mano con `pnpm exec puppeteer browsers install chrome`. Normalmente lo descarga `pnpm install`.

---

## Primeros pasos dentro de la plataforma

Con el superadministrador, en este orden:

1. **Configurar el envío de emails** — `/admin/settings`, pestaña *Emails*. Sin esto no se pueden enviar invitaciones ni restablecer contraseñas. Admite SMTP, Resend o SendGrid, y tiene un botón de envío de prueba. En local, Supabase incluye un buzón de pruebas: usa el servidor SMTP `127.0.0.1`, puerto `54325`, sin conexión segura y con cualquier contraseña (el formulario la exige, pero el buzón no la comprueba). Los mensajes no se envían de verdad: se leen en `http://127.0.0.1:54324`.
2. **Indicar la URL pública** — `/admin/settings`, pestaña *General*. Es la dirección que llevarán los enlaces de los emails.
3. **Definir los periodos de cuantificación** — `/admin/periods`. Cada curso tiene tres periodos (antes, durante y después de la intervención).
4. **Crear las escuelas** — `/admin/schools`.
5. **Invitar a los usuarios de cada escuela** — desde la ficha de la escuela o desde `/admin/users`.
6. **Opcional:** subir la guía de uso en PDF (`/admin/help`) y los documentos de la biblioteca (`/admin/library`).

---

## Antes de abrirla al público: textos legales

La política de privacidad, los términos de uso y la política de cookies que trae el código son los del proyecto GUSTOS original. Nombran como responsable del tratamiento de datos al consorcio del proyecto, coordinado por Espigoladors, y dan como contacto `hola@espigoladors.cat`.

**Si montas tu propia instalación, tienes que sustituirlos por los tuyos.** Quien responde de los datos personales de tus usuarios es tu organización, no el proyecto original, y las personas invitadas aceptan expresamente esos textos al crear su cuenta.

Qué revisar:

- **Los textos**, en los cuatro ficheros de `src/messages/` (`es.json`, `ca.json`, `eu.json`, `en.json`), dentro de los apartados `legal` y `cookies`: responsable del tratamiento, finalidad, base jurídica, plazos de conservación, encargados del tratamiento y dirección de contacto para ejercer derechos.
- **Las páginas** que los muestran: `/privacy-policy`, `/terms` y `/cookies`.
- **El pie de página y la portada**, que muestran los logotipos y nombres de los socios del proyecto original.

Estos textos no constituyen asesoramiento jurídico. Adáptalos con quien lleve la protección de datos en tu organización, sobre todo si vas a tratar datos de centros escolares.

---

## Puesta en producción

Montar GUSTOS en un servidor son cinco pasos, en este orden:

1. **Tener un Supabase** propio: en Supabase Cloud o instalado en tu servidor.
2. **Crear en él la base de datos** con `supabase db push`. Ese comando ejecuta los dos ficheros de `supabase/migrations/`: crea todas las tablas, las reglas de seguridad y los espacios de almacenamiento, y carga los catálogos. La base de datos queda completa y vacía de escuelas y usuarios.
3. **Rellenar `.env.local`** con la dirección y las claves de ese Supabase y con la dirección pública de tu instalación.
4. **Crear el primer superadministrador** con el script.
5. **Levantar la aplicación web**: con Docker, con Node directamente o en Vercel.

Los pasos 2 y 4 se hacen con la CLI de Supabase y con Node, que no tienen por qué estar en el servidor: puedes ejecutarlos desde tu propio ordenador, con el repositorio descargado, apuntando al Supabase del servidor.

### Base de datos

**Opción A — Supabase Cloud**

1. Crea un proyecto en [supabase.com](https://supabase.com/).
2. Aplica el esquema desde la carpeta del repositorio:

   ```bash
   supabase login
   supabase link --project-ref <referencia-de-tu-proyecto>
   supabase db push
   ```

3. Copia la URL y las claves (*Project Settings → API Keys*) a las variables de entorno.
4. En *Authentication → Sign In / Providers*, desactiva **Allow new users to sign up**. En GUSTOS los usuarios solo se crean por invitación.

**Opción B — Supabase autoalojado en Docker**

Sigue la [guía oficial de autoalojamiento](https://supabase.com/docs/guides/self-hosting/docker) para levantar Supabase en tu servidor y aplica el esquema indicando la cadena de conexión de tu base de datos:

```bash
supabase db push --db-url "postgresql://postgres:<contraseña>@<servidor>:5432/postgres"
```

(En versiones recientes de la CLI, `--db-url` se sustituye por `--remote="<cadena de conexión>"`.)

En su fichero `.env`, pon `DISABLE_SIGNUP=true`. Como claves de la aplicación sirven las de ese mismo fichero: `ANON_KEY` va en `NEXT_PUBLIC_PUBLISHABLE_KEY` y `SERVICE_ROLE_KEY` en `SUPABASE_SECRET_KEY`.

La cadena de conexión es la de la base de datos PostgreSQL de tu Supabase. El comando tiene que poder llegar a ese puerto: ejecútalo en el propio servidor o a través de una conexión segura (por ejemplo, un túnel SSH).

**Comprobar que ha funcionado**

En el panel de Supabase (*Table Editor*) deben aparecer las tablas (`schools`, `profiles`, `daily_records`…), y `ingredients_main` debe tener 23 filas. En *Storage* deben existir los espacios `schools`, `library` y `help`.

Si algo sale mal en una base de datos recién creada y quieres repetirlo, lo más limpio es partir de un proyecto o una base de datos nuevos y volver a ejecutar `supabase db push`.

### Primer superadministrador

Con `.env.local` apuntando al Supabase de producción (paso 3), ejecuta en un ordenador que tenga Node y el repositorio con las dependencias instaladas (`pnpm install`):

```bash
node scripts/create-superadmin.mjs tu@email.com "Tu nombre"
```

No hace falta que sea el servidor: el script solo se conecta a Supabase para crear el usuario. Se ejecuta una única vez.

### Aplicación web

**Opción A — Docker en un servidor propio**

En el servidor solo hacen falta Git y Docker. Descarga el repositorio, crea `.env.local` con la URL pública de tu Supabase, sus claves y la URL de tu dominio, y construye y arranca la aplicación:

```bash
git clone https://github.com/espigoladors/gustos-tool.git
cd gustos-tool
cp .env.local.example .env.local   # y edítalo
docker compose --env-file .env.local up -d --build
```

Docker construye la imagen a partir del código: no descarga nada ya hecho ni trae datos de ninguna otra instalación.

La aplicación queda en el puerto 3000 (se cambia con la variable `GUSTOS_PORT`). Delante debe ir un proxy inverso con HTTPS (Caddy, nginx, Traefik…).

Ten en cuenta que:

- Las variables `NEXT_PUBLIC_*` se incrustan al construir la imagen. Si cambias alguna, hay que reconstruir con `--build`.
- La imagen incluye Chromium para generar los informes PDF.
- La construcción necesita conexión a internet para descargar las dependencias.
- La URL de Supabase tiene que ser accesible tanto desde el navegador de los usuarios como desde el contenedor. Con un dominio público no hay que hacer nada. Para probar la imagen contra el Supabase local de tu máquina, usa `http://host.docker.internal:54321` como `NEXT_PUBLIC_SUPABASE_URL` (y asegúrate de que tu sistema resuelve ese nombre).

**Opción B — Servidor propio con Node, sin Docker**

Si prefieres no usar Docker, la aplicación se ejecuta directamente con Node. En el servidor hacen falta Node 20 o superior, pnpm y un Chromium instalado con el gestor de paquetes del sistema (lo usa el informe PDF).

1. Descarga el código, crea `.env.local` y compila:

   ```bash
   git clone https://github.com/espigoladors/gustos-tool.git
   cd gustos-tool
   cp .env.local.example .env.local   # y edítalo
   pnpm install
   pnpm build
   ```

2. Copia los ficheros estáticos junto al servidor compilado. Hay que repetirlo después de cada `pnpm build`:

   ```bash
   cp -R .next/static .next/standalone/.next/static
   cp -R public/. .next/standalone/public/
   ```

3. Arranca el servidor, cargando las variables de `.env.local` e indicando dónde está Chromium:

   ```bash
   set -a; . ./.env.local; set +a
   PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium PORT=3000 node .next/standalone/server.js
   ```

Ten en cuenta que:

- La ruta de Chromium depende del sistema (`/usr/bin/chromium`, `/usr/bin/chromium-browser`…). Sin esa variable, la descarga de informes PDF falla.
- Para que los PDF muestren bien todos los caracteres, instala también fuentes básicas del sistema (en Debian o Ubuntu, `fonts-liberation` y `fonts-dejavu-core`).
- El servidor se arranca con `node .next/standalone/server.js`, no con `pnpm start`.
- Ese comando se queda en primer plano. Para que siga en marcha y arranque con el servidor, gestiónalo con systemd, pm2 o similar.
- Igual que con Docker, delante debe ir un proxy inverso con HTTPS, y si cambias una variable `NEXT_PUBLIC_*` hay que volver a compilar.

**Opción C — Vercel**

1. Importa tu fork en [vercel.com/new](https://vercel.com/new); detecta Next.js automáticamente.
2. Añade las variables de entorno de `.env.local.example` y, además, `PUPPETEER_SKIP_DOWNLOAD=true`.
3. Despliega. En Vercel los PDF se generan con `@sparticuz/chromium`, ya incluido.

### Actualizar a una versión nueva

```bash
git pull
supabase db push                                    # aplica las migraciones nuevas, si las hay
docker compose --env-file .env.local up -d --build  # si usas Docker
```

Si la ejecutas con Node sin Docker, tras `git pull` repite `pnpm install`, `pnpm build` y la copia de ficheros estáticos, y reinicia el servidor.

Haz antes una copia de seguridad de la base de datos.

---

## Variables de entorno

| Variable | Dónde se usa | Descripción |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | navegador y servidor | URL del proyecto de Supabase |
| `NEXT_PUBLIC_PUBLISHABLE_KEY` | navegador y servidor | Clave pública; respeta la seguridad por filas (RLS) |
| `SUPABASE_SECRET_KEY` | solo servidor | Clave secreta; se salta la RLS. Nunca debe llegar al navegador |
| `NEXT_PUBLIC_APP_URL` | servidor | URL de la aplicación, usada si no se ha indicado otra en `/admin/settings` |
| `NEXT_PUBLIC_SITE_URL` | servidor | Alternativa a la anterior |
| `PUPPETEER_SKIP_DOWNLOAD` | instalación (solo Vercel) | `true` evita descargar el Chromium de Puppeteer, que allí no se usa |
| `PUPPETEER_EXECUTABLE_PATH` | servidor | Ruta a un Chromium del sistema para los PDF. La imagen de Docker ya la define |

La configuración del correo no va en variables de entorno: se guarda en la base de datos desde `/admin/settings`.

---

## Base de datos

El repositorio no contiene una copia de ninguna base de datos, sino las instrucciones para construirla. Son dos ficheros SQL en `supabase/migrations/` que cualquier instalación ejecuta sobre una base de datos vacía:

| Fichero | Contenido |
| --- | --- |
| `20260101000000_initial_schema.sql` | Tablas, funciones, triggers, seguridad por filas, buckets de almacenamiento y sus políticas |
| `20260101000100_catalog_data.sql` | Catálogo de ingredientes (en español, catalán, euskera e inglés) y tipos de intervención |

Cómo se ejecutan, según el caso:

| Situación | Comando |
| --- | --- |
| Supabase local en tu máquina, primera vez | `supabase start` |
| Supabase local, volver a empezar desde cero (borra lo que hayas metido) | `supabase db reset` |
| Supabase Cloud o autoalojado | `supabase db push` |

El resultado es siempre el mismo: la estructura completa, los catálogos cargados y todo lo demás vacío. Las escuelas, los usuarios y los registros los crea después cada instalación desde la propia aplicación.

Todas las tablas tienen Row Level Security: una escuela no puede ver los datos de otra. Hay dos roles: `superadmin` (gestiona toda la plataforma) y `school` (usuario de un centro).

El almacenamiento usa tres buckets: `schools` (fotos, logo y documentos de cada centro), `library` (biblioteca de PDF) y `help` (guía de uso, de lectura pública).

Si cambias el esquema, añade una migración nueva con `supabase migration new <nombre>`.

Algunos comentarios del código citan una «migración» con número (por ejemplo, «migración 039»). Se refieren al historial de desarrollo anterior a esta publicación, que está consolidado en la migración inicial: no son ficheros que falten.

---

## Servicios externos

- **Código postal:** el formulario de escuelas consulta `api.zippopotam.us` para proponer la ciudad. Si no responde, se escribe a mano.

---

## Desarrollo

```bash
pnpm dev      # servidor de desarrollo
pnpm build    # compilación de producción (incluye comprobación de tipos)
pnpm lint     # análisis estático
```

Tecnologías: Next.js 16 (App Router), React 19, Tailwind CSS 4, shadcn/ui, Supabase, next-intl, Recharts, Puppeteer (PDF) y ExcelJS.

```text
src/
├── app/
│   ├── [locale]/      Páginas por idioma: administración, acceso, panel de la escuela
│   ├── actions/       Server Actions
│   └── api/           Exportación (PDF, Excel) y versión
├── components/        Componentes de interfaz
├── constants/         Causas del desperdicio, impactos, periodos, destinos
├── i18n/              Configuración de idiomas
├── lib/               Cálculos, informes, exportación, emails, clientes de Supabase
├── messages/          Traducciones: es, ca, eu, en
└── types/
supabase/              Configuración y migraciones de la base de datos
scripts/               Alta del primer superadministrador
```

La interfaz está en español, catalán, euskera e inglés.

---

## Licencia y créditos

Código publicado bajo licencia [MIT](LICENSE).

Desarrollado en el marco del proyecto europeo GUSTOS con el apoyo de:

- [Fundació Espigoladors](https://espigoladors.cat/)
- [Basque Culinary Center](https://www.bculinary.com/)
- Ausolan
- [Elika](https://www.elika.eus/)
- [Generalitat de Catalunya](https://agricultura.gencat.cat/)

Financiado por la Unión Europea.
