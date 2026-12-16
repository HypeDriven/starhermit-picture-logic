// Adds strings to assets/strings.json in every locale: node tools/add-strings.mjs spec.json
// spec: { "US English key": { "en-US"?: text, de, es, fr, pt, it, ja?, "en-GB"?, "es-419"?, "fr-CA"?, "pt-BR"? ... } }
// A locale takes its exact tag, else its language, else English. (Regional variants share the base language.)
import { readFileSync, writeFileSync } from 'node:fs';
const path = new URL('../assets/strings.json', import.meta.url);
const all = JSON.parse(readFileSync(path, 'utf8'));
const spec = JSON.parse(readFileSync(process.argv[2], 'utf8'));
for (const [key, t] of Object.entries(spec)) {
  for (const loc of Object.keys(all)) {
    const lang = loc.split('-')[0];
    all[loc][key] = t[loc] ?? (loc === 'es-419' || loc === 'es-AR' || loc === 'es-CL' || loc === 'es-CO' || loc === 'es-EC' ? t['es-419'] : null) ?? t[lang] ?? t['en-US'] ?? key;
  }
}
writeFileSync(path, JSON.stringify(all));
console.log('added', Object.keys(spec).length);
