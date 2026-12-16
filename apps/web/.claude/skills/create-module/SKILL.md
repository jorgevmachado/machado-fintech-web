---
name: create-module
description: Cria e valida um módulo completo (CRUD) em apps/web/src/modules seguindo o padrão real de account/payer/beneficiary — enum, schemas, services/api, services/bff, hooks, components, pages, locales — mais as rotas BFF em app/api e a página em app/(protected), e o registro em app/layout.tsx, menu.ts e src/locales. Use quando o pedido citar "módulo" ou "src/modules" (ex. "cria o módulo de fornecedor em src/modules", "adiciona um módulo novo seguindo o padrão do payer"), para auditar se um módulo segue o padrão, ou quando um módulo estiver com tela em branco, chave i18n crua, barrel quebrado ou resquício de cópia sem renomear. Para features em src/features use a skill create-feature.
---

# create-module

Gera e valida um módulo vertical em `apps/web/src/modules/<m>`, do schema até a tela, mais as
duas peças que ficam **fora** do módulo (`app/api/<resource>/**`, `app/(protected)/<m>/page.tsx`)
e o registro em `app/layout.tsx`, `src/app-shell/menu.ts` e `src/locales/*.json`.

Caminhos neste documento são relativos a `apps/web/` (a unidade).

Referência canônica do padrão: `../../prompts/create-module.md` (na raiz do repo). Onde o
prompt divergir do código que roda, **o código vence** — as divergências estão em Gotchas.

```
src/modules/<m>/                        ← o módulo: tudo que é do domínio
  enum.ts                               (opcional) <M>sMap + <M>sEnum + <M>sList
  schemas/                              <M>.ts (classe), types.ts, index.ts
  services/api/                         <m>.api.service.ts (fala com o backend real)
  services/bff/                         <m>.bff.service.ts (fala com /api, no browser)
  hooks/                                use-<plural>.tsx
  components/{form,list}/               <M>Form.tsx, <M>List.tsx + barrels
  pages/                                <M>Page.tsx
  locales/                              pt-BR.json, en-US.json, es-UE.json, index.ts
  test/                                 os testes unitários (obrigatório, ver §1.1)
  index.ts                              barrel público do módulo

app/api/<resource>/route.ts             GET + POST          (fora do módulo)
app/api/<resource>/[identifier]/route.ts PUT + DELETE       (fora do módulo)
app/(protected)/<m>/page.tsx            1 linha, importa <M>Page
```

`<m>` = kebab-case (`credit-card`), `<M>` = PascalCase (`CreditCard`),
`<plural>` = plural do módulo (`payers`, `beneficiaries`, `categories`).

---

## 0. Antes de escrever: confirme o contrato

**Nome do recurso em inglês.** Pedido em português → traduza antes de criar qualquer coisa
(`fornecedor` → `supplier`, `receita` → `revenue`). Conteúdo traduzível dos locales continua em
cada idioma; identificadores ficam em inglês.

**O endpoint precisa existir no backend.** A camada `services/api` aponta para `API_BASE_URL`
(default `http://localhost:8000`). Confira:

```bash
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8000/openapi.json
```

E liste os paths disponíveis:

```bash
curl -s http://127.0.0.1:8000/openapi.json \
  | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{const j=JSON.parse(d);console.log(Object.keys(j.paths).sort().join("\n"))})'
```

Se o recurso não existir, **pare e pergunte**. Para provar o encanamento sem endpoint novo,
aponte temporariamente o `super(...)` dos dois services para um recurso existente (`accounts`,
`payers`) e valide na UI; depois reverta.

Copie o padrão do módulo irmão mais próximo (leia antes de escrever):

```bash
find src/modules/payer -type f | sort      # CRUD mínimo: 1 campo (name)
find src/modules/account -type f | sort    # CRUD com enum, select, ícone, cor
```

---

## 1. Contrato de cada arquivo

### `enum.ts` (opcional — só se houver campo enumerado)

```ts
export const PayerKindsMap = {
  CHECKING: 'CHECKING',
  SAVINGS: 'SAVINGS',
} as const;

export type PayerKindsEnum = typeof PayerKindsMap[keyof typeof PayerKindsMap];
export const PayerKindsList: Array<PayerKindsEnum> = ['CHECKING', 'SAVINGS'];
```

Valores em **MAIÚSCULAS** — é o `value` das `<option>` e o que o `fill=` do driver usa.

### `schemas/types.ts` — a entidade de domínio

```ts
import { PayerKindsEnum } from '@/src/modules/payer/enum';

export type TPayer = {
  id: string;
  name: string;
  kind: PayerKindsEnum;
  createdAt: Date;
  updatedAt?: Date;
  deletedAt?: Date;
}
```

### `schemas/<M>.ts` — classe `readonly` + validação de datas

`constructor` privado, `static tryCreate` chamando `Schema.validateDefaultSchemaDate({ alias,
data })`, `static toInterface`. Datas são `Date` no domínio (nunca string).

### `services/api/types.ts` — o contrato cru do backend

Três tipos: `<M>ApiData` (snake_case, datas em string), `<M>FilterApiData`
(`TBaseFilter & { ... }` de `@fintech/ui`), `<M>PersistApiData` (o que o backend aceita no
body).

### `services/api/<m>.api.service.ts` — `extends BaseApiService<TApiData, TSchema, TPersist>`

Só três overrides: `toData` (ApiData → schema, com `DateVO.format.dateTimeStringToDate`),
`toFilterApiData` (query string → filtros do backend), `toPersistApiData` (body cru → body do
backend, validando com `requiredString`/`optionalString` e lançando `ServiceValidationError`).
O construtor recebe o **path do backend** (`super('payers')`).

> **Não crie a pasta `mappers/` no módulo.** Nenhum módulo do repo tem uma
> (`payer`, `account`, `institution` não têm) e o `verify-module` falha se ela existir.
> A conversão ApiData → domínio mora no `toData` **deste arquivo**; a conversão
> domínio → ApiData mora no `toPersist`/`toFilter` do `services/bff` e, quando a rota
> precisa devolver o payload cru, no próprio `toData` do caminho de leitura.
> O `schemas/<M>.ts` **não conhece `<M>ApiData`**: ele só recebe campos de domínio.
> Se outro feature precisar converter um recurso aninhado, monte o objeto na mão no mapper
> daquele feature (como `transaction.mapper.ts` faz com `account`).

### `services/bff/types.ts` — o contrato da rota `/api`

`T<M>Filter` (`TBaseFilter & { ... }`) e `T<M>Persist` (`{ id?: string; ... }`). É o tipo que o
hook, o form e a página usam.

### `services/bff/<m>.bff.service.ts` — `extends BaseBffService<TSchema, Omit<TPersist,'id'>, TFilter>`

`super('<resource>')` — o **segmento da rota `/api/<resource>`**, igual ao da pasta em
`app/api`. Overrides: `toFilter` (camelCase → snake_case) e `toPersist` (idem no body).

### `hooks/use-<plural>.tsx` — `'use client'`

Espelhe `src/modules/payer/hooks/use-payers.tsx` (é o arquivo mais completo do repo). Deve
retornar `{ meta, items, remove, refresh, persist, goToPage, fetchList, fetchItem, isLoading }`,
usar `useLoading`/`useAlert` e `executeServiceAlert({ messagePrefix: '<m>', ... })` em todas as
operações. `fetchList` injeta `limit: '10'` quando há `page` e não há `limit`.

### `components/form/<M>Form.tsx` — `'use client'`

`Form` de `@fintech/ui` com `fields`, `actions` (`form.action.save` / `form.action.cancel`),
`initialValues`, `onSuccess` convertendo `Record<string, string>` → `T<M>Persist`, `onError`
chamando `showAlert({ variant: 'error', ... })`. Use `key={item?.id ?? 'new'}` na página para
resetar o form ao trocar de item.

### `components/list/<M>List.tsx`

`Text` com a chave `<m>.list.empty` quando vazio; `<ul>` com avatar (1ª letra), nome e dois
`Icon` (`edit`/`trash`) chamando `onEdit`/`onDelete`.

### `pages/<M>Page.tsx` — `'use client'`

`useModal`; `openModalForm(item?)` e `openModalDelete(item)`; `useEffect` chamando
`fetchList({ page: '1' })`; `Pagination` quando `meta && items.length > 0`; renderiza `{modal}`.

### Barrels

Cada pasta tem seu `index.ts`. O do módulo exporta **só o que é consumido de fora**:

```ts
export { usePayers } from './hooks';
export { payerLocales } from './locales';
export { PayerPage } from './pages';
export { Payer } from './schemas';
export { payerApiService } from './services/api';
```

### `test/` — testes unitários com 100% de cobertura (obrigatório)

> [!IMPORTANT]
> **Um módulo não está pronto sem os testes unitários batendo 100%.** Não é "cobertura do repo",
> é cobertura **do módulo**: statements, branches, functions e lines em 100%, medidas só sobre
> `src/modules/<m>/**`. O gate falha com exit code `!= 0` abaixo de 100% em qualquer um dos
> quatro eixos — não entregue o módulo antes de vê-lo verde.

Um arquivo de teste por unidade, dentro de `src/modules/<m>/test/` (o `testMatch` do
`jest.config.ts` cobre `**/test/**/*.test.ts(x)`):

| Arquivo | Cobre |
|---|---|
| `<m>.test.ts` | `schemas/<M>.ts` — `tryCreate` feliz, datas inválidas, `toInterface`; `enum.ts` (map/lista) |
| `<m>.api-service.test.ts` | `services/api/**` — `toData` (snake→camel, datas), `toFilterApiData`, `toPersistApiData` (campo obrigatório ausente → `ServiceValidationError`) |
| `<m>.bff-service.test.ts` | `services/bff/**` — `toFilter`/`toPersist` em todos os campos, e `undefined` |
| `use-<plural>.test.tsx` | `hooks/use-<plural>.tsx` — `fetchList` (paginado / array / falha), `create`, `update`, `remove`, `persist` (id → update, sem id → create), `goToPage` (clamp, página atual, `isLoading`), `refresh`, `fetchItem` |
| `<m>-ui.test.tsx` | `components/form`, `components/list`, `pages` — validação, payload de submit, estado vazio, editar/excluir, loading, paginação |

Como escrever (padrões já usados no repo):

- **Hook:** `renderHook` de `@testing-library/react`, com `useLoading`/`useAlert` mockados e
  `execute` em passthrough:
  `execute.mockImplementation(async (cb) => cb())`. Veja
  `src/modules/test/simple-crud-hook.test.tsx`.
- **Form:** capture as props via `jest.mocked(Form).mock.calls.at(-1)?.[0]` e chame
  `onSuccess`/`onError` diretamente — não dirija o form real por `fireEvent` (mais lento e
  frágil). Veja `src/modules/test/simple-crud-ui.test.tsx`.
- **Mock de `@fintech/ui`:** sempre com spread do `jest.requireActual` quando o componente
  precisar de outros exports (`Icon` expõe `aria-label={icon}`, use `getByLabelText('edit')`).
- **Nome do teste = a regra de negócio**, não o método:
  `should return 400 when email is missing`, nunca `test_error`.

**Cuidado com branch inalcançável.** Se um `if` é defesa de tipo (`noUncheckedIndexedAccess`)
ou guarda que a API pública nunca aciona, **não** invente um teste artificial: marque com
`/* istanbul ignore next */` **e um comentário dizendo por que é inalcançável**. Ignorar sem
justificativa é proibido; refatorar para "ficar testável" fora do escopo do módulo também.
Exemplos reais: guarda `if (!identifier)` em `update` (o `persist` só chama com id truthy) e o
`useMemo` de `fields` nos forms.

**Módulos quase idênticos** (`payer`/`beneficiary`/`institution`): não triplique os arquivos de
teste. Descreva o módulo num array (ver `src/modules/test/simple-crud-modules.ts`) e rode o mesmo
contrato com `describe.each`. A cobertura continua sendo medida **por arquivo**, então os três
chegam a 100% com um único conjunto de testes.

Gate (rode antes de declarar o módulo pronto):

```bash
node_modules/.bin/jest --config jest.config.ts src/modules/<m> --coverage \
  --collectCoverageFrom='src/modules/<m>/**/*.{ts,tsx}' \
  --collectCoverageFrom='!**/test/**' --collectCoverageFrom='!**/index.ts' \
  --collectCoverageFrom='!**/types.ts' --collectCoverageFrom='!**/locales/**' \
  --coverageThreshold='{"global":{"branches":100,"functions":100,"lines":100,"statements":100}}'
```

`All files` tem de sair `100 | 100 | 100 | 100` e o exit code tem de ser `0`. Se o módulo
consumir um arquivo de `src/shared`, inclua-o em `--collectCoverageFrom` — um glob de
**diretório** não pega um arquivo solto (`src/shared/temp-colors/**` nunca casaria com
`src/shared/temp-colors.ts`; esse ponto cego já existiu no repo).

### Rotas BFF (fora do módulo)

`app/api/<resource>/route.ts` — `GET` (fetchList) + `POST` (create), ambos via
`requestService.execute(cb, 'Could not ...')`; o body entra por
`await requestService.readJsonObject(request)`.

`app/api/<resource>/[identifier]/route.ts` — `PUT` + `DELETE`, com
`type XRouteContext = { params: Promise<{ identifier: string }> }` e
`const { identifier } = await context.params`.

`requestService` já resolve sessão (401), traduz `Result`→HTTP e mapeia `RequestError`→400.
**Não** reimplemente isso na rota — sem `getServerSession()` manual, sem `try/catch` com
`NextResponse.json({ message }, { status: 500 })`, sem `getApiErrorStatusCode`. O
`requestService.execute` cobre os quatro casos.

**Sempre use o `requestService`.** As duas rotas são exatamente este shape (copiado de
`app/api/payers/route.ts` e `app/api/accounts/route.ts`):

```ts
import { NextRequest ,NextResponse } from 'next/server';

import { payerApiService } from '@/src/modules/payer';

import { requestService } from '@/src/shared/request';

export async function GET(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await payerApiService.fetchList(token, request.nextUrl.searchParams)
  }, 'Could not fetch payers.');
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return await requestService.execute(async (token: string) => {
    return await payerApiService.create(token, await requestService.readJsonObject(request))
  }, 'Could not create payer.');
}
```

`[identifier]/route.ts` segue o mesmo shape, com `type XRouteContext = { params: Promise<{
identifier: string }> }` e `const { identifier } = await context.params` dentro do callback.

### Página (fora do módulo)

```tsx
import { PayerPage } from '@/src/modules/payer';

export default function PayerRouterPage() {
  return <PayerPage />
}
```

### Registro (três lugares, todos obrigatórios)

1. `app/layout.tsx` — importar `<m>Locales` e adicionar ao array `locales`.
2. `src/app-shell/menu.ts` — `{ href: '/<m>', icon: '<ícone>', label: 'navigation.<m>' }`.
3. `src/locales/{pt-BR,en-US,es-UE}.json` — a chave `"<m>"` dentro de `navigation`.

O grupo de textos do módulo (`<m>.title`, `.list.*`, `.form.*`, `.create.*`, `.edit.*`,
`.delete.*`, `.errors.*`) vive **no `src/modules/<m>/locales/*.json`**, não no locale raiz.

> Exceção conhecida: `credit-card` usa `navigation.card` (o `AppShell` deriva a chave do
> segmento da URL, e a página é `/credit-card` mas o menu já existia como "Cartão"). Nesse
> caso o verificador precisa de `--nav-key card`.

---

## 2. Verificação (o caminho do agente)

O verificador confere árvore, barrels, registro, locales, rota BFF e a tela real:

```bash
# 1. token descartável no backend (não use credencial real)
BASE=http://127.0.0.1:8000
TS="$(date +%s)"
EMAIL="module-probe-$TS@example.com"
curl -s -o /dev/null -X POST $BASE/auth/register -H 'Content-Type: application/json' \
  -d "{\"name\":\"Module Probe\",\"email\":\"$EMAIL\",\"username\":\"moduleprobe$TS\",\"date_of_birth\":\"1990-01-01T00:00:00\",\"password\":\"Probe123!\"}"
curl -s -X POST $BASE/auth/login -H 'Content-Type: application/json' \
  -d "{\"credential\":\"$EMAIL\",\"password\":\"Probe123!\"}" \
  | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>process.stdout.write(JSON.parse(d).access_token))' > /tmp/token.txt

# 2. verifica o módulo inteiro
node .claude/skills/create-module/scripts/verify-module.mjs \
  --module payer --resource payers --token "$(cat /tmp/token.txt)" \
  --payload '{"name":"Verifier"}' --ui
```

Saída: uma linha `PASS`/`FAIL` por check e o resumo `N/N checks passaram`. Exit code `!= 0`
se algo falhar.

> O verificador assume a **forma CRUD canônica** (form + list + page + 4 rotas). Módulos que
> não são CRUD — `receipts`, `transactions` — falham por desenho: `verify-module --module
> receipts` acusa árvore/menu/rotas ausentes porque eles não seguem esse formato. Use-o em
> módulos gerados por esta skill.

| Flag | Efeito |
|---|---|
| `--module <m>` | módulo alvo (obrigatório) |
| `--resource <r>` | segmento da rota `/api/<r>` (default: plural do módulo) |
| `--plural <p>` | força o plural (o default já trata `-y` → `-ies`) |
| `--pascal <P>` | força o PascalCase |
| `--nav-key <k>` | chave em `navigation.<k>` do locale raiz (default: nome do módulo) |
| `--locale-key <k>` | grupo de i18n dentro de `src/modules/<m>/locales` (default: nome do módulo) |
| `--token <t>` | habilita os checks de API e UI |
| `--payload <json>` | body válido; habilita POST feliz + PUT + DELETE |
| `--url <u>` | base do app (default `http://localhost:3001`) |
| `--ui` | abre o driver headless e tira screenshot em `/tmp/module-<m>.png` |
| `--shot <path>` | onde salvar o PNG |
| `--skip-api` / `--skip-static` | pula a metade de runtime / a metade estática |

**Sempre abra o PNG** (`/tmp/module-<m>.png`). Tela em branco ou chave crua = módulo não está
pronto, mesmo com os checks estáticos verdes.

### CRUD completo na UI real

O verificador cobre leitura. Para criar/editar/excluir, use o driver do `create-feature`
(o `verify-module` reaproveita ele):

```bash
D=.claude/skills/create-feature/scripts/driver.mjs
T="$(cat /tmp/token.txt)"

# CRIAR — e recarregar para provar que persistiu (a lista não se atualiza sozinha)
node $D --token "$T" --url http://localhost:3001/payer \
  --do "wait=3000" --do "click=Novo Pagador" --do "wait=1200" \
  --do "fill=payer.form.name.label:Pagador Skill" --do "click=Salvar" --do "wait=2500" \
  --do "goto=http://localhost:3001/payer" --do "wait=2500" \
  --do "text" --shot /tmp/module-create.png

# EDITAR — o 1º span.cursor-pointer da lista é o lápis
node $D --token "$T" --url http://localhost:3001/payer \
  --do "wait=3000" --do "click=css:span.cursor-pointer" --do "wait=1500" \
  --do "fill=payer.form.name.label:Pagador Editado" --do "click=Salvar" --do "wait=2500" \
  --do "goto=http://localhost:3001/payer" --do "wait=2500" --do "text" --shot /tmp/module-edit.png

# EXCLUIR — o 2º span.cursor-pointer é a lixeira; o modal confirma em "Excluir"
node $D --token "$T" --url http://localhost:3001/payer \
  --do "wait=3000" \
  --do "eval=(()=>{const s=[...document.querySelectorAll('span.cursor-pointer')];s[1].click();return 'opened'})()" \
  --do "wait=1500" --do "click=Excluir" --do "wait=2500" \
  --do "goto=http://localhost:3001/payer" --do "wait=2500" --do "text" --shot /tmp/module-delete.png
```

Esperado: `module-create.png` mostra o item novo; `module-edit.png` mostra o nome editado;
`module-delete.png` não mostra mais o item. Os rótulos são do locale **pt-BR** (o app abre em
pt-BR) e `click=` casa com o **texto renderizado**, não com a chave i18n.

### Estático

```bash
node_modules/.bin/eslint src/modules/<m> app/api/<resource> "app/(protected)/<m>" \
  app/layout.tsx src/app-shell/menu.ts --max-warnings 0
node_modules/.bin/tsc --noEmit   # compare com o baseline (ver Gotchas)
```

### Testes unitários — 100% obrigatório

O `verify-module` roda o gate de cobertura do módulo e reporta `PASS`/`FAIL`:

```bash
node .claude/skills/create-module/scripts/verify-module.mjs --module <m> --resource <resource>
```

O check `testes unitários: <m> 100% ...` executa o mesmo comando da §1.1 e falha se qualquer
eixo ficar abaixo de 100% ou se não existir nenhum `*.test.ts(x)` em `src/modules/<m>/test/`.
Rode-o também isolado, durante o desenvolvimento, para ver o relatório por arquivo:

---

## 3. Gotchas (medidos neste repo em 2026-11-27)

- **`GET /api/<r>?name=...` devolve 500 `Unsupported query parameter: name.`** —
  `BaseApiService.fetchList` (`src/shared/services/api/service.ts:155`) chama
  `parseResourceFilterQuery(searchParams, [])` com allowlist **vazia**. `toFilterApiData` lê
  `name`, mas o parser já rejeitou. O filtro por nome simplesmente não funciona por query
  string hoje; se precisar dele, passe a allowlist no `fetchList` — não invente o parâmetro no
  service e deixe o parser recusar. (`page`, `limit`, `order_by`, `clean_cache`,
  `with_deleted` passam; `?page=1&limit=5` responde 200 com `{ items, meta }`.)
- **Query param inválido (`?page=abc`, `?bogus=1`) devolve 500, não 400.**
  `requestService.requestValidationResponse` compara `error instanceof RequestError` duas
  vezes e nunca vê `ServiceValidationError`; o fallback é 500. Não é bug do seu módulo.
- **`POST` com campo obrigatório vazio devolve 500**, não 400 — mesma causa
  (`ServiceValidationError` não vira 400). Body não-JSON é a exceção: dá 400, porque lança
  `RequestError`.
- **`console.log('# => PAYERS API ROUTE => GET => response', ...)` está no
  `BaseApiService.fetchList`** — loga a resposta inteira no servidor em todo GET de qualquer
  módulo. Não remova no seu módulo (fora de escopo), mas saiba que o ruído não é seu.
- **`src/shared/schema/index.ts` exporta só `Schema`**, e `src/shared/request/index.ts` só
  `requestService`. O prompt antigo mostra `import { requestService } from '@/src/shared/request'`
  — funciona. Mas `readJsonObject` **só existe em `requestService`**, não como helper solto.
- **O plural do hook não é `<m>s` cego:** `category` → `useCategories`, arquivo
  `use-categories.tsx`. O `verify-module` já aplica `-y` → `-ies`; se o seu módulo tiver plural
  irregular, passe `--plural`.
- **Grupo de i18n do módulo fica em `src/modules/<m>/locales/*.json`**, exportado como
  `<m>Locales` e registrado no array `locales` de `app/layout.tsx`. No raiz
  (`src/locales/*.json`) só entra `navigation.<m>`. Essa separação é o padrão de todos os
  módulos (`account`, `payer`, `institution`); siga-a mesmo que o raiz também seja carregado —
  chave duplicada nos dois lugares gera manutenção divergente.
- **Chave do módulo que colide com o locale raiz derruba o app inteiro.** `mergeLocaleFiles`
  faz `deepMerge` e explode com `Cannot create property 'value' on string '...'` quando a
  mesma chave é **string** num arquivo e **objeto** no outro. Aconteceu com `card.summary`
  (string no `src/locales/*.json`, objeto no módulo): tela branca em **todas** as rotas, não
  só na do módulo. Se precisar de duas variantes do mesmo texto, use chaves irmãs
  (`card.summary` + `card.summary_no_limit`), nunca aninhe sob uma chave que já existe no raiz.
- **Dinheiro sempre pelo `Money` de `@fintech/shared`, com o locale da UI.** Não use
  `Intl.NumberFormat` nem template `R$ ${valor}`: o valor não troca de moeda quando o usuário
  muda o idioma. Padrão (`src/features/receipts/payment/components/summary/PaymentSummary.tsx`):

  ```tsx
  const { locale } = useUI();
  const result = Money.tryCreate(value, { locale });
  return result.isFailure ? fallback : result.instance.formatted;
  ```

  Em campo opcional, trate o `undefined` **antes** de formatar e devolva um texto próprio —
  `Limite: ${undefined}` vaza `undefined` na tela.
- **`navigation.<m>` sem valor = menu e breadcrumb crus.** O `AppShell` deriva a chave do
  breadcrumb do segmento da URL (`navigation.${value}`), então a rota `/payer` precisa de
  `navigation.payer`.
- **Form e Modal traduzem chaves por texto**, não por prop: `children: 'form.action.save'` e
  `title: '<m>.create.title'` são resolvidos pelo i18n. Não troque por string literal.
- **`useModal` desmonta o modal ao fechar** (`modalOptions` vira `undefined`), por isso o
  `key={item?.id ?? 'new'}` no form é o que garante estado limpo ao abrir "novo" depois de
  editar.
- **A lista não se atualiza depois de criar**: `create` chama `refresh()`, mas ele sai na
  primeira linha porque `isLoading` ainda é `true` dentro do mesmo `execute`. Convenção de
  todos os hooks do repo. Para provar criação, recarregue a página (`--do "goto=<mesma url>"`).
- **`Beneficiary` já foi copiado de `payer` sem renomear** — o `tsc` acusou
  `Cannot find module './PayerList'`, `has no exported member 'payerBffService'` e
  `'payerApiService'` em `src/modules/beneficiary/**`. O `verify-module` tem um check que acusa
  resquício de `payer` em qualquer módulo que não seja `payer`.
- **Jest funciona desde 2026-11-28** (antes falhava em 45/45 suítes com `does not expose the
  JavaScript compiler API`). A correção foi aliar a devDependency `typescript` para
  `npm:@typescript/typescript6@6.0.2` — o `compiler` no transform do ts-jest **não basta**,
  porque o transpiler faz `require("typescript")` hardcoded — e fixar
  `tsconfig: { rootDir: '.', declaration: false, declarationMap: false }` no transform (sem o
  `rootDir`, o TS6 falha com `TS5011`). Não desfaça nenhum dos dois. As 13 suítes que ainda
  falham estão todas **fora** de `src/modules` (drift de refactor); não são suas.
- **`tsc --noEmit` tem baseline sujo** (59 erros em 2026-11-27, a maioria em
  `src/features/**` por um refactor `features → modules` em andamento, incluindo
  `Cannot find module '@/src/contracts/finance-api/resources.contracts'`). Compare a contagem
  antes/depois: `node_modules/.bin/tsc --noEmit 2>&1 | grep -c "error TS"`.
- **O dev server pode estar globalmente em 500 por trabalho em andamento.** Em 2026-11-27
  `src/features/account|auth|payer|beneficiary` foram apagados e `src/features/receipts/**`
  ainda os importa — **toda** página devolve 500 e o driver imprime `TEXT>>` vazio, mesmo com o
  seu módulo correto. Verifique antes de culpar seu código:
  `curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3001/account` com cookie deve dar
  200; se der 500, olhe `tail -c 4000 .next/dev/logs/next-development.log | grep "Module not found"`.
- **Use `http://localhost:3001`, nunca `127.0.0.1`, no driver.** O Next 16 bloqueia
  `/_next/*` cross-origin: o HTML sai, mas o React não hidrata e nenhum clique funciona.

---

## Troubleshooting

| Sintoma | Causa / correção |
|---|---|
| Tela mostra `payer.title` / `<m>.form.name.label` cru | grupo i18n fora de `src/modules/<m>/locales` ou ausente no `index.ts` de locales; confira o barrel e o `app/layout.tsx` |
| Menu mostra "Pagadores" mas breadcrumb mostra `navigation.payer` | falta `navigation.<m>` em `src/locales/*.json` |
| Menu não mostra o módulo | falta a entrada em `src/app-shell/menu.ts` |
| Página dá 404 / cai no `/join` | falta `app/(protected)/<m>/page.tsx`, ou o token expirou |
| **Todas** as páginas 500 | refactor em andamento em `src/features/**`; ver Gotchas |
| `verify-module` acusa `não exporta: useXxx` | plural errado no hook/arquivo; use `--plural` ou renomeie para `use-<plural>` |
| `verify-module` acusa resquício de `payer` | módulo copiado sem renomear (caso real: `beneficiary`) |
| `fill=` responde `no field for:` | label diferente do usado no `Form`; rode `--do "text"` e veja o rótulo renderizado (CAIXA ALTA) |
| `click=Novo Pagador` não acha nada | a tela está em erro/vazia, ou o locale não é pt-BR; rode `--do "text"` antes |
| `GET /api/<r>` 401 | cookie ausente/expirado — gere token novo |
| Todos os checks de API devolvem HTML `<style data-next-hide-...` com status 500 | o app está em 500 (não é a sua rota): `curl -s -o /dev/null -w '%{http_code}' -H "Cookie: auth-token=$(cat /tmp/token.txt)" http://localhost:3001/account` — se der 500, veja o Gotcha do refactor em andamento |
| `GET /api/<r>?name=x` 500 `Unsupported query parameter` | allowlist vazia no `fetchList` (ver Gotchas) |
| `POST /api/<r>` 404 `FastApiError` | endpoint inexistente no backend; confirme no OpenAPI (§0) |