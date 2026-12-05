# Guía de la web pública (despliegue)

La web pública es la misma app compilada **sin servidor**: el motor de Showdown, el bot y la API se ejecutan en un Web Worker del navegador de cada visitante, y lo que guarda se queda en **su navegador** (IndexedDB). Se sirve como ficheros estáticos desde Cloudflare Pages. Decisión en [ADR-0030](../adr/0030-web-estatica-con-motor-en-el-navegador.md); fase [27](../fases/fase-27.md).

## Dónde está

- **https://pokecolleja.com** (y `www.pokecolleja.com`): dominios propios del proyecto de Cloudflare Pages `colleja`, con el DNS en la misma cuenta de Cloudflare (dos `CNAME` a `colleja.pages.dev`, con proxy).
- **https://colleja.pages.dev**: la dirección de Pages; cada despliegue tiene además la suya (`https://<id>.colleja.pages.dev`), útil para comparar.
- Lo publica el job `deploy` de la CI (ver abajo) con el token «pokecolleja GitHub deploy (Pages)» (solo *Cloudflare Pages: Edit* en esa cuenta). Si caduca o se revoca, crea otro igual y cambia el secreto `CLOUDFLARE_API_TOKEN`.

## Los dos modos

| | Local (`npm run dev`, `npm start`) | Web pública (`npm run build:static`) |
|---|---|---|
| API y combates | Servidor Node (Fastify) con `@colleja/service` | Worker de la página con `@colleja/service` |
| Lo guardado | `storage/` (ficheros JSON) | IndexedDB del navegador (base `colleja`) |
| Meta | Instantáneas de `storage/metagame/` y «Actualizar meta» | La instantánea publicada con la web (`apps/web/public/data/metagame.json`) |
| Banco de pruebas | Sí | No (no está en el menú) |
| Copia de seguridad | Sí (botón de la cabecera) | Sí: es la única copia fuera del navegador |

La web elige el modo **al compilar** (`VITE_BACKEND=browser` con `--mode static`): `lib/api.ts` y `lib/battle-socket.ts` hablan con el servidor o con el worker (`src/backend/`). La lógica es la misma en los dos.

## Compilar y probar en tu PC

```bash
npm run data:sprites    # los sprites se copian a la web (sin ellos, se ve texto)
npm run build:static    # apps/web/dist/static/
npm run preview:static  # http://127.0.0.1:4173
```

`build:static` copia `assets/sprites/` a `dist/static/sprites/` y escribe `_redirects` (`/* /index.html 200`) para que Cloudflare Pages sirva la app en todas las rutas. Cualquier servidor de ficheros vale si redirige las rutas desconocidas a `index.html`.

`npm run e2e` compila las dos versiones y prueba la estática como proyecto propio de Playwright (`static`): los flujos, la calculadora, las animaciones y `static.spec.ts` (sin banco, lo guardado sobrevive a recargar y la copia se restaura en otro navegador).

## El meta publicado

La web estática lee `data/metagame.json`, que es la instantánea activa copiada a `apps/web/public/data/` (versionada en git):

- `npm run meta:update` actualiza la instantánea y **la publica** a la vez.
- `npm run meta:publish` publica la instantánea activa sin actualizarla (p. ej. si la cambiaste desde la web local).

Después, commit y push: el despliegue la sube con la web.

## Despliegue automático (CI)

El job `deploy` de `.github/workflows/ci.yml` publica en Cloudflare Pages en cada push a `main`, **después** de que pasen `check` y `e2e`: descarga los sprites (en caché por versión de los datos), compila con `build:static` y sube `apps/web/dist/static` con `wrangler pages deploy`. La primera vez crea el proyecto de Pages.

### Configurarlo (una vez)

1. Crea una cuenta de Cloudflare (gratis) y apunta tu **Account ID** (panel de Cloudflare, columna derecha de «Workers y Pages»).
2. Crea un **API token** con el permiso *Account → Cloudflare Pages → Edit* (Mi perfil → API Tokens → Create token → Custom token).
3. En GitHub, *Settings → Secrets and variables → Actions*:
   - Secretos `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`.
   - Opcional: la variable `CLOUDFLARE_PAGES_PROJECT` (nombre del proyecto; por defecto `colleja`, que da `colleja.pages.dev`).
4. Haz push a `main` (o vuelve a lanzar la CI). Sin los secretos, el job deja un aviso y no despliega nada.
5. **Dominio propio**: en Cloudflare, *Workers y Pages → tu proyecto → Custom domains → Set up a domain*. Si el dominio está en Cloudflare, el DNS se configura solo; si no, Cloudflare te dice el `CNAME` que hay que añadir en tu registrador.

## Lo que hay que saber

- **Los datos son del navegador del visitante**: si borra los datos del sitio o cambia de navegador, los pierde. La copia de seguridad (cabecera → «Copia de seguridad») los descarga en un fichero y los restaura (mismos ids y fechas; lo que tenga el mismo id se reemplaza).
- **Llevar tus equipos de `storage/` a la web**: en la web local, «Copia de seguridad» → «Descargar»; en la web pública, «Restaurar» con ese fichero.
- **Peso**: la primera visita descarga ≈ 1 MB comprimido de motor y datos (después, de la caché). El worker arranca en ≈ 1 s.
- **El equipo del bot** está en el navegador: quien abra las herramientas de desarrollador puede verlo. Aceptado para una herramienta de práctica.
- **Sprites e imágenes**: son © Nintendo / The Pokémon Company. En local no se redistribuyen; la web pública sí los sirve (ver riesgos en el [PLAN](../PLAN.md#11-riesgos)).
