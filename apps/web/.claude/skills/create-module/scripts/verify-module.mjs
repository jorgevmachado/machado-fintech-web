#!/usr/bin/env node
// Verificador do padrão de módulo de apps/web/src/modules.
//
// Confere, para um módulo já gerado, as três coisas que mais quebram na prática:
//   1. a árvore de arquivos + barrels (o módulo existe e exporta o que o app espera);
//   2. o registro fora do módulo (app/layout.tsx, menu.ts, locales raiz);
//   3. o encanamento em runtime (rota BFF /api/<resource> e, opcionalmente, a tela real).
//
// Uso:
//   node .claude/skills/create-module/scripts/verify-module.mjs \
//     --module probe --resource probes --token "$(cat /tmp/token.txt)" \
//     --payload '{"name":"Verifier","kind":"CHECKING"}' --ui
//
// Flags:
//   --module <m>     nome do módulo em kebab-case (obrigatório)      ex. payer
//   --resource <r>   segmento da rota BFF (default: <m>s)            ex. payers
//   --pascal <P>     PascalCase (default: derivado de <m>)           ex. Payer
//   --token <t>      token de sessão para os testes de API/UI
//   --payload <json> body válido para provar POST (sem ele o POST feliz é pulado)
//   --url <u>        base do app (default http://localhost:3001)
//   --ui             roda o driver headless e tira screenshot da página
//   --shot <path>    onde salvar o PNG do --ui (default /tmp/module-<m>.png)
//   --skip-api       não faz chamadas HTTP
//   --skip-static    não confere arquivos/barrels/registro
//   --skip-coverage  não roda o gate de 100% de cobertura do módulo
//
// Exit code != 0 se qualquer check falhar. Falha é explícita.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
// scripts/ -> create-module/ -> skills/ -> .claude/ -> apps/web
const APP_ROOT = resolve(HERE, '../../../..');
const DRIVER = resolve(HERE, '../../create-feature/scripts/driver.mjs');

const argv = process.argv.slice(2);
const opt = (name, def) => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? def : argv[i + 1];
};
const flag = (name) => argv.includes(`--${name}`);

const moduleName = opt('module');
if (!moduleName) {
  console.error('uso: verify-module.mjs --module <nome> [--resource <plural>] [--token <t>] [--payload <json>] [--ui]');
  process.exit(2);
}

// Plural do módulo: -y vira -ies (category -> categories), o resto ganha -s.
// O hook se chama use<Plural> e o arquivo use-<plural>.tsx.
const plural = opt('plural', /[^aeiou]y$/.test(moduleName)
  ? `${moduleName.slice(0, -1)}ies`
  : `${moduleName}s`);
const resource = opt('resource', plural);
const pascal = opt('pascal', moduleName.split('-').map((p) => p[0].toUpperCase() + p.slice(1)).join(''));
const toPascal = (s) => s.split('-').map((p) => p[0].toUpperCase() + p.slice(1)).join('');
const pascalPlural = toPascal(plural);
// Nomes de valor (locales, services) são camelCase: credit-card -> creditCardLocales.
const camel = pascal[0].toLowerCase() + pascal.slice(1);
// Chave de navegação: por padrão o nome do módulo, mas o repo tem exceções (credit-card usa
// `navigation.card`, hardcoded no AppShell).
const navKey = opt('nav-key', moduleName);
// Grupo de i18n do módulo. Em geral é o nome do módulo; `credit-card` usa `card.*` porque a
// regex de chave do @fintech/i18n não aceita hífen no primeiro segmento.
const localeKey = opt('locale-key', moduleName);
const token = opt('token', process.env.AUTH_TOKEN ?? '');
const payload = opt('payload', '');
const baseUrl = opt('url', 'http://localhost:3001');
const shot = opt('shot', `/tmp/module-${moduleName}.png`);

let failures = 0;
let checks = 0;
const pass = (msg) => { checks++; console.log(`PASS ${msg}`); };
const fail = (msg) => { checks++; failures++; console.log(`FAIL ${msg}`); };
const skip = (msg) => console.log(`SKIP ${msg}`);

const rel = (p) => join(APP_ROOT, p);
const read = (p) => readFileSync(rel(p), 'utf8');

// ---------------------------------------------------------------------------
// 1. Árvore de arquivos
// ---------------------------------------------------------------------------

const expectedFiles = [
  `src/modules/${moduleName}/index.ts`,
  `src/modules/${moduleName}/schemas/index.ts`,
  `src/modules/${moduleName}/schemas/types.ts`,
  `src/modules/${moduleName}/schemas/${pascal}.ts`,
  `src/modules/${moduleName}/services/api/index.ts`,
  `src/modules/${moduleName}/services/api/types.ts`,
  `src/modules/${moduleName}/services/api/${moduleName}.api.service.ts`,
  `src/modules/${moduleName}/services/bff/index.ts`,
  `src/modules/${moduleName}/services/bff/types.ts`,
  `src/modules/${moduleName}/services/bff/${moduleName}.bff.service.ts`,
  `src/modules/${moduleName}/hooks/index.ts`,
  `src/modules/${moduleName}/hooks/use-${plural}.tsx`,
  `src/modules/${moduleName}/components/index.ts`,
  `src/modules/${moduleName}/components/form/index.ts`,
  `src/modules/${moduleName}/components/form/${pascal}Form.tsx`,
  `src/modules/${moduleName}/components/list/index.ts`,
  `src/modules/${moduleName}/components/list/${pascal}List.tsx`,
  `src/modules/${moduleName}/pages/index.ts`,
  `src/modules/${moduleName}/pages/${pascal}Page.tsx`,
  `src/modules/${moduleName}/locales/index.ts`,
  `src/modules/${moduleName}/locales/pt-BR.json`,
  `src/modules/${moduleName}/locales/en-US.json`,
  `src/modules/${moduleName}/locales/es-UE.json`,
  `app/api/${resource}/route.ts`,
  `app/api/${resource}/[identifier]/route.ts`,
  `app/(protected)/${moduleName}/page.tsx`,
];

if (!flag('skip-static')) {
  const missing = expectedFiles.filter((p) => !existsSync(rel(p)));
  if (missing.length === 0) pass(`árvore completa (${expectedFiles.length} arquivos)`);
  else fail(`arquivos ausentes:\n  - ${missing.join('\n  - ')}`);

  // Barrels: o que cada index.ts precisa reexportar. Nomes de valor em camelCase
  // (credit-card -> creditCardLocales / creditCardApiService / creditCardBffService).
  const barrels = [
    [`src/modules/${moduleName}/index.ts`, [`use${pascalPlural}`, `${camel}Locales`, `${pascal}Page`, pascal, `${camel}ApiService`]],
    [`src/modules/${moduleName}/schemas/index.ts`, [pascal]],
    [`src/modules/${moduleName}/services/api/index.ts`, [`${camel}ApiService`]],
    [`src/modules/${moduleName}/services/bff/index.ts`, [`${camel}BffService`, `T${pascal}Persist`]],
    [`src/modules/${moduleName}/hooks/index.ts`, [`use${pascalPlural}`]],
    [`src/modules/${moduleName}/components/index.ts`, [`${pascal}Form`, `${pascal}List`]],
    [`src/modules/${moduleName}/pages/index.ts`, [`${pascal}Page`]],
    [`src/modules/${moduleName}/locales/index.ts`, [`${camel}Locales`]],
  ];
  for (const [file, names] of barrels) {
    if (!existsSync(rel(file))) continue; // já reportado acima
    const body = read(file);
    const absent = names.filter((n) => !body.includes(n));
    if (absent.length === 0) pass(`${file} exporta ${names.join(', ')}`);
    else fail(`${file} não exporta: ${absent.join(', ')}`);
  }

  // Registro em app/layout.tsx: import + entrada no array locales.
  const layout = read('app/layout.tsx');
  const layoutImport = new RegExp(`import\\s*\\{[^}]*\\b${camel}Locales\\b[^}]*\\}\\s*from\\s*'@/src/modules/${moduleName}'`);
  if (layoutImport.test(layout)) pass(`app/layout.tsx importa ${camel}Locales`);
  else fail(`app/layout.tsx não importa ${camel}Locales de '@/src/modules/${moduleName}'`);

  const localesArray = layout.slice(layout.indexOf('const locales'));
  if (new RegExp(`\\b${camel}Locales\\b`).test(localesArray.slice(0, 600))) {
    pass(`app/layout.tsx inclui ${camel}Locales no array locales`);
  } else {
    fail(`app/layout.tsx importa ${camel}Locales mas não o coloca no array locales`);
  }

  // Menu lateral.
  const menu = read('src/app-shell/menu.ts');
  if (new RegExp(`href:\\s*'/${moduleName}'`).test(menu)) pass(`menu.ts tem a entrada /${moduleName}`);
  else fail(`menu.ts não tem { href: '/${moduleName}', ... }`);

  // Locales do módulo: cada arquivo traz o grupo <m> com title/list/form/create/edit/delete.
  for (const lang of ['pt-BR', 'en-US', 'es-UE']) {
    const file = `src/modules/${moduleName}/locales/${lang}.json`;
    if (!existsSync(rel(file))) continue; // já reportado na árvore
    let json;
    try {
      json = JSON.parse(read(file));
    } catch (e) {
      fail(`${file} não é JSON válido: ${e.message}`);
      continue;
    }
    const group = json[localeKey];
    const required = ['title', 'list', 'form', 'create', 'edit', 'delete', 'errors'];
    const absent = required.filter((k) => group?.[k] === undefined);
    if (absent.length === 0) pass(`${file} tem ${localeKey}.{${required.join(',')}}`);
    else fail(`${file} sem as chaves: ${absent.map((k) => `${localeKey}.${k}`).join(', ')}`);
  }

  // Locales raiz: só a chave de navegação (menu + breadcrumb).
  for (const lang of ['pt-BR', 'en-US', 'es-UE']) {
    const file = `src/locales/${lang}.json`;
    let json;
    try {
      json = JSON.parse(read(file));
    } catch (e) {
      fail(`${file} não é JSON válido: ${e.message}`);
      continue;
    }
    if (json.navigation?.[navKey]) pass(`${file} tem "navigation.${navKey}"`);
    else fail(`${file} não tem "navigation.${navKey}" (menu/breadcrumb renderizam a chave crua)`);
  }

  // Proibido: pasta mappers/ dentro do módulo. A conversão vive no api.service.
  const mapperDir = `src/modules/${moduleName}/mappers`;
  if (!existsSync(rel(mapperDir))) pass('sem pasta mappers/ no módulo (conversão no api.service)');
  else fail(`${mapperDir} existe — a conversão ApiData↔domínio vai no services/api/<m>.api.service.ts`);

  // Colisão de tipo entre o locale do módulo e o raiz: deepMerge quebra o app inteiro.
  for (const lang of ['pt-BR', 'en-US', 'es-UE']) {
    const rootFile = `src/locales/${lang}.json`;
    const modFile = `src/modules/${moduleName}/locales/${lang}.json`;
    if (!existsSync(rel(rootFile)) || !existsSync(rel(modFile))) continue;
    let rootJson, modJson;
    try {
      rootJson = JSON.parse(read(rootFile));
      modJson = JSON.parse(read(modFile));
    } catch {
      continue; // já reportado acima
    }
    const flat = (obj, prefix = '') => Object.entries(obj).flatMap(([k, v]) => {
      const key = prefix ? `${prefix}.${k}` : k;
      return v !== null && typeof v === 'object' && !Array.isArray(v)
        ? flat(v, key)
        : [[key, typeof v]];
    });
    const rootLeaves = new Map(flat(rootJson));
    const modLeaves = new Map(flat(modJson));
    const clashes = [];
    for (const [key, type] of rootLeaves) {
      for (const [modKey, modType] of modLeaves) {
        if (key === modKey && type !== modType) clashes.push(`${key} (raiz ${type} × módulo ${modType})`);
        else if (type === 'string' && modKey.startsWith(`${key}.`)) clashes.push(`${key} (raiz string × módulo objeto)`);
        else if (modType === 'string' && key.startsWith(`${modKey}.`)) clashes.push(`${modKey} (módulo string × raiz objeto)`);
      }
    }
    if (clashes.length === 0) pass(`${lang}: locale do módulo não colide em tipo com o raiz`);
    else fail(`${lang}: colisão string×objeto derruba o app — ${[...new Set(clashes)].join(', ')}`);
  }

  // Testes unitários: existência + 100% de cobertura do módulo (statements/branches/functions/lines).
  // O gate é por módulo, não do repo: um módulo novo não herda cobertura de ninguém.
  // Duas formas válidas: testes próprios em `src/modules/<m>/test/`, ou coberto por uma
  // suíte parametrizada em `src/modules/test/` (payer/beneficiary/institution usam essa).
  const testDir = `src/modules/${moduleName}/test`;
  const ownTests = existsSync(rel(testDir))
    ? readdirSync(rel(testDir)).filter((f) => /\.test\.tsx?$/.test(f))
    : [];
  const sharedTestDir = 'src/modules/test';
  const sharedHits = ownTests.length === 0 && existsSync(rel(sharedTestDir))
    ? readdirSync(rel(sharedTestDir))
      .filter((f) => /\.test\.tsx?$/.test(f))
      .filter((f) => read(`src/modules/test/${f}`).includes(`../${moduleName}/`))
    : [];

  if (ownTests.length > 0) {
    pass(`${testDir} tem ${ownTests.length} arquivo(s) de teste`);
  } else if (sharedHits.length > 0) {
    pass(`${moduleName} é coberto pela suíte parametrizada (${sharedHits.join(', ')})`);
  } else {
    fail(`${testDir} sem testes: um módulo só está pronto com os testes unitários (ver §1.1)`);
  }

  // Gotcha do repo: módulo copiado de payer sem renomear (beneficiary é o caso real).
  const leak = ['Payer', 'payer'].filter((needle) =>
    expectedFiles.some((p) => existsSync(rel(p)) && p.includes(`/${moduleName}/`) &&
      read(p).includes(needle)) && moduleName !== 'payer');
  if (leak.length === 0) pass('nenhum resquício de "payer" copiado no módulo');
  else fail(`o módulo referencia "payer" (cópia não renomeada): ${leak.join(', ')}`);
}

// ---------------------------------------------------------------------------
// 1.1 Testes unitários: 100% de cobertura do módulo
// ---------------------------------------------------------------------------

/**
 * Roda o gate de cobertura escopado ao módulo. Cobertura de um módulo novo não
 * pode vir de carona do resto do repo, então o threshold é 100 nos quatro eixos
 * e o `collectCoverageFrom` olha só para `src/modules/<m>/**`.
 */
function coverageChecks() {
  if (flag('skip-coverage')) {
    skip('cobertura: --skip-coverage, pulando o gate de 100%');
    return;
  }

  const jest = join(APP_ROOT, 'node_modules/.bin/jest');
  if (!existsSync(jest)) {
    fail('cobertura: node_modules/.bin/jest ausente — rode `pnpm install` em apps/web');
    return;
  }

  if (!existsSync(rel(`src/modules/${moduleName}`))) {
    fail(`cobertura: src/modules/${moduleName} não existe`);
    return;
  }

  // Onde os testes do módulo vivem: pasta própria, ou a suíte parametrizada de src/modules/test.
  const hasOwn = existsSync(rel(`src/modules/${moduleName}/test`));
  const testTarget = hasOwn ? `src/modules/${moduleName}` : 'src/modules/test';

  const threshold = '{"global":{"branches":100,"functions":100,"lines":100,"statements":100}}';
  const result = spawnSync(
    jest,
    [
      '--config', 'jest.config.ts',
      testTarget,
      '--coverage',
      `--collectCoverageFrom=src/modules/${moduleName}/**/*.{ts,tsx}`,
      '--collectCoverageFrom=!**/test/**',
      '--collectCoverageFrom=!**/index.ts',
      '--collectCoverageFrom=!**/types.ts',
      '--collectCoverageFrom=!**/locales/**',
      `--coverageThreshold=${threshold}`,
    ],
    { cwd: APP_ROOT, encoding: 'utf8', timeout: 300000 },
  );

  const out = `${result.stdout ?? ''}${result.stderr ?? ''}`;
  const allFiles = out.split('\n').find((l) => l.startsWith('All files')) ?? '';
  const axes = allFiles.split('|').slice(1, 5).map((c) => c.trim());
  const below = axes.filter((pct) => pct !== '100').length;

  if (result.status === 0 && axes.length === 4 && below === 0) {
    pass(`testes unitários: ${moduleName} 100% em statements/branches/functions/lines`);
  } else if (axes.length === 4) {
    fail(`testes unitários: ${moduleName} abaixo de 100% (${allFiles.trim()})`);
  } else {
    // Sem linha "All files": o jest nem chegou a medir (suíte quebrada, sem teste, etc.).
    const reason = out.split('\n').find((l) => /error|FAIL|Cannot find/i.test(l)) ?? out.slice(0, 300);
    fail(`testes unitários: ${moduleName} não rodaram — ${reason.trim()}`);
  }
}

// ---------------------------------------------------------------------------
// 2. Runtime: rota BFF
// ---------------------------------------------------------------------------

async function http(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Cookie = `auth-token=${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body }),
  });
  const text = await res.text();
  return { status: res.status, text };
}

async function apiChecks() {
  if (!token) {
    skip('API: sem --token, pulando GET/POST/PUT/DELETE');
    return;
  }

  const list = await http('GET', `/api/${resource}`);
  if (list.status === 200) pass(`GET /api/${resource} -> 200`);
  else fail(`GET /api/${resource} -> ${list.status} ${list.text.slice(0, 160)}`);

  const unauth = await fetch(`${baseUrl}/api/${resource}`);
  if (unauth.status === 401) pass(`GET /api/${resource} sem cookie -> 401`);
  else fail(`GET /api/${resource} sem cookie -> ${unauth.status} (esperado 401)`);

  const badParam = await http('GET', `/api/${resource}?bogus=1`);
  if (badParam.status >= 400) pass(`GET ?bogus=1 -> ${badParam.status} (validação barrou)`);
  else fail(`GET ?bogus=1 -> ${badParam.status} (query param inválido passou)`);

  const badBody = await http('POST', `/api/${resource}`, '{}');
  if (badBody.status >= 400) pass(`POST {} -> ${badBody.status} (validação barrou)`);
  else fail(`POST {} -> ${badBody.status} (body inválido passou)`);

  const notJson = await http('POST', `/api/${resource}`, 'not json');
  if (notJson.status === 400) pass('POST com body não-JSON -> 400');
  else fail(`POST com body não-JSON -> ${notJson.status} (esperado 400)`);

  if (!payload) {
    skip('API: sem --payload, POST feliz + PUT + DELETE pulados');
    return;
  }

  const created = await http('POST', `/api/${resource}`, payload);
  let id;
  try {
    id = JSON.parse(created.text)?.id;
  } catch {}
  if (created.status < 300 && id) pass(`POST ${payload} -> ${created.status} (id ${id.slice(0, 8)}…)`);
  else {
    fail(`POST ${payload} -> ${created.status} ${created.text.slice(0, 160)}`);
    return;
  }

  const updated = await http('PUT', `/api/${resource}/${id}`, payload);
  if (updated.status < 300) pass(`PUT /api/${resource}/<id> -> ${updated.status}`);
  else fail(`PUT /api/${resource}/<id> -> ${updated.status} ${updated.text.slice(0, 160)}`);

  const removed = await http('DELETE', `/api/${resource}/${id}`);
  if (removed.status < 300) pass(`DELETE /api/${resource}/<id> -> ${removed.status}`);
  else fail(`DELETE /api/${resource}/<id> -> ${removed.status} ${removed.text.slice(0, 160)}`);
}

// ---------------------------------------------------------------------------
// 3. Runtime: tela real (driver CDP do create-feature)
// ---------------------------------------------------------------------------

function uiChecks() {
  if (!flag('ui')) {
    skip('UI: sem --ui, pulando screenshot da tela real');
    return;
  }
  if (!existsSync(DRIVER)) {
    fail(`driver não encontrado em ${DRIVER}`);
    return;
  }
  const url = `${baseUrl}/${moduleName}`;
  const result = spawnSync(
    process.execPath,
    [DRIVER, '--token', token, '--url', url, '--do', 'wait=3000', '--do', 'text', '--shot', shot],
    { encoding: 'utf8', timeout: 120000 },
  );
  const out = `${result.stdout ?? ''}${result.stderr ?? ''}`;
  const body = out.split('TEXT>>')[1]?.split('SHOT')[0]?.trim() ?? '';
  if (result.status === 0 && body.length > 0) pass(`UI ${url} renderizou texto; screenshot em ${shot}`);
  else fail(`UI ${url} não renderizou (status ${result.status}): ${out.slice(0, 300)}`);
}

// ---------------------------------------------------------------------------

coverageChecks();
if (!flag('skip-api')) await apiChecks();
uiChecks();

console.log(`\n${checks - failures}/${checks} checks passaram${failures ? ` — ${failures} FALHA(S)` : ''}`);
process.exit(failures === 0 ? 0 : 1);