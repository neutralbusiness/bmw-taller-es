/**
 * Destino de cada antiguo subdominio de ciudad (Martín, 7-dic-2026): las 575
 * páginas de ciudad hundieron todo el dominio en Google por contenido a
 * escala, así que se retiran y cada una redirige con 301 a la página de la
 * delegación que atiende su zona, o a la portada si no hay ninguna. Lo lee
 * functions/_middleware.js.
 */
import type { APIRoute } from "astro";
import { delegacionPara, type CiudadZona } from "../lib/network.ts";

export const GET: APIRoute = () => {
  const mods = import.meta.glob<{ default: CiudadZona & { slug: string } }>("../content/cities/*.json", { eager: true });
  const destino: Record<string, string> = {};
  for (const { default: c } of Object.values(mods)) {
    destino[c.slug] = (delegacionPara(c)?.pagina ?? "/").split("#")[0];
  }
  return new Response(JSON.stringify(destino), { headers: { "Content-Type": "application/json; charset=utf-8" } });
};
