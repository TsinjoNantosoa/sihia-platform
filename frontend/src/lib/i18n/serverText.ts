// Textes produits par l'API : elle envoie un texte français et, si possible, un code + des paramètres.
// L'interface traduit à partir du code ; sinon elle affiche le texte reçu.
import { DICTIONARIES } from "./dictionaries";

export type TranslateFn = (key: string, vars?: Record<string, string | number>) => string;
export type ServerTextParams = Record<string, string | number>;

export function translateServerText(
  t: TranslateFn,
  key: string,
  fallback: string,
  params?: ServerTextParams,
): string {
  const template = DICTIONARIES.fr[key];
  if (template === undefined) return fallback;
  const required = [...template.matchAll(/{{\s*(\w+)\s*}}/g)].map((match) => match[1]);
  if (required.some((name) => params?.[name] === undefined)) return fallback;
  return t(key, params);
}
