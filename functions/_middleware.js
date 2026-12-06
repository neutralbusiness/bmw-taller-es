/**
 * Cloudflare Pages middleware.
 *
 * El repo construye:
 *   - /        → master directorio (todas las ciudades agrupadas por CCAA)
 *   - /<slug>/ → one-page de la ciudad <slug>
 *
 * El dominio sirve:
 *   - bmw-taller.es / www.bmw-taller.es  → master directorio
 *   - <slug>.bmw-taller.es                → 301 a la página de su delegación en www
 *
 * Importante: usamos `env.ASSETS.fetch()` (binding inyectado por CF Pages) en
 * lugar de `fetch()` global. El fetch global mantiene el hostname público y
 * CF detecta loop → 403. ASSETS sirve directamente los archivos estáticos
 * construidos por el build.
 */
/**
 * Páginas de ciudad retiradas (Martín, 7-dic-2026): tras la Spam Update de
 * septiembre el noindex del 8-nov no bastó para recuperar el dominio. Cada
 * subdominio de ciudad redirige con 301 a la página de su delegación, o a la
 * portada (mapa generado en el build: /ciudades-destino.json).
 */
let destinos = null;
async function destinoDe(slug, env, request) {
  if (!destinos) {
    try {
      const r = await env.ASSETS.fetch(new Request(new URL("/ciudades-destino.json", request.url).toString(), request));
      destinos = r.ok ? await r.json() : {};
    } catch {
      destinos = {};
    }
  }
  return destinos[slug] || "/";
}

export async function onRequest(context) {
  const { request, next, env } = context;
  const url = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  const hostname = (forwardedHost || url.hostname).toLowerCase();

  // Dominio principal sin subdominio relevante → master directorio
  const isApex = hostname === "bmw-taller.es";
  const isWww = hostname === "www.bmw-taller.es";

  if (isApex) {
    // Redirige apex a www para consolidar señales SEO
    const target = new URL(url);
    target.hostname = "www.bmw-taller.es";
    return Response.redirect(target.toString(), 301);
  }

  if (isWww) {
    return next();
  }

  // Subdominio de ciudad: <slug>.bmw-taller.es → su delegación en www
  if (hostname.endsWith(".bmw-taller.es")) {
    const subdomain = hostname.replace(/\.bmw-taller\.es$/, "");
    if (subdomain && !subdomain.includes(".") && subdomain !== "www") {
      // Las secciones de la raíz pedidas en un subdominio conservan su página en www.
      if (/^\/(aviso-legal|privacidad|contacto|cookies|glosario-bmw|mapa-del-sitio|modelos|motores-bmw|preguntas-frecuentes|servicios|sobre-nosotros|taller-bmw-[a-z0-9-]+|talleres)(\/|$)/.test(url.pathname)) {
        return Response.redirect(`https://www.bmw-taller.es${url.pathname}${url.search}`, 301);
      }
      return Response.redirect(`https://www.bmw-taller.es${await destinoDe(subdomain, env, request)}`, 301);
    }
  }

  // Dominio técnico *.pages.dev accedido en directo (sin X-Forwarded-Host del
  // Worker): duplica todo el contenido del build → marcar noindex. El tráfico
  // real llega siempre vía Worker con X-Forwarded-Host y no pasa por aquí.
  if (!forwardedHost && url.hostname.toLowerCase().endsWith(".pages.dev")) {
    const res = await next();
    const marked = new Response(res.body, res);
    marked.headers.set("X-Robots-Tag", "noindex");
    return marked;
  }

  // Otros casos → continuar
  return next();
}