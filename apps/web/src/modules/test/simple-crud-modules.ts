/**
 * `payer`, `beneficiary` e `institution` são o mesmo CRUD com nomes diferentes:
 * só muda o identificador, a rota (`/payers`, `/beneficiaries`, `/institutions`)
 * e o prefixo das mensagens de i18n. Em vez de triplicar cada teste, os módulos
 * se descrevem aqui e o contrato comum é verificado uma vez em cada um.
 */
import { Beneficiary } from '../beneficiary/schemas';
import { beneficiaryApiService } from '../beneficiary/services/api';
import { beneficiaryBffService } from '../beneficiary/services/bff';
import useBeneficiaries from '../beneficiary/hooks/use-beneficiaries';
import { Institution } from '../institution/schemas';
import { institutionApiService } from '../institution/services/api';
import { institutionBffService } from '../institution/services/bff';
import useInstitutions from '../institution/hooks/use-institutions';
import { Payer } from '../payer/schemas';
import { payerApiService } from '../payer/services/api';
import { payerBffService } from '../payer/services/bff';
import usePayers from '../payer/hooks/use-payers';

/**
 * Forma comum às três entidades (`TPayer`, `TBeneficiary`, `TInstitution`).
 *
 * `institution` carrega um campo a mais (`name_code`, o código estável que o
 * backend devolve e a UI exibe entre parênteses); por isso ele entra como
 * opcional aqui e cada módulo declara o seu em `extraProps`.
 */
export type SimpleCrudEntity = {
  id: string;
  name: string;
  name_code?: string;
  createdAt: Date;
  updatedAt?: Date;
  deletedAt?: Date;
};

export type SimpleCrudSchemaClass = {
  /** Assinatura em forma de método: os parâmetros são bivariantes e os três
   *  schemas concretos (com `name_code` opcional só no `institution`) encaixam. */
  tryCreate(props: SimpleCrudEntity): SimpleCrudEntity;
  toInterface(item: SimpleCrudEntity): Record<string, unknown>;
};

export type SimpleCrudApiService = {
  fetchList: (token: string, searchParams: URLSearchParams) => Promise<unknown>;
  fetchItem: (token: string, identifier: string) => Promise<unknown>;
  create: (token: string, data: Record<string, unknown>) => Promise<unknown>;
  update: (
    token: string,
    identifier: string,
    data: Record<string, unknown>,
  ) => Promise<unknown>;
  delete: (token: string, identifier: string) => Promise<unknown>;
};

/** Payload de escrita dos três módulos: só o nome é obrigatório. */
export type SimpleCrudPersist = { name: string };

export type SimpleCrudBffService = {
  fetchList: (filters?: Record<string, unknown>) => Promise<unknown>;
  fetchItem: (identifier: string) => Promise<unknown>;
  create: (data: SimpleCrudPersist) => Promise<unknown>;
  update: (identifier: string, data: SimpleCrudPersist) => Promise<unknown>;
  delete: (identifier: string) => Promise<unknown>;
};

export type SimpleCrudModule = {
  /** Nome usado nos títulos dos testes. */
  label: string;
  /** Segmento da rota no backend e no BFF (`/payers`, …). */
  path: string;
  /** Prefixo das chaves de i18n (`payer`, `beneficiary`, `institution`). */
  messagePrefix: string;
  /** Alias que o schema usa em `Schema.validateDefaultSchemaDate`. */
  schemaAlias: string;
  /** Campos que só este módulo tem, no domínio (`name_code` do `institution`). */
  extraDomain?: Record<string, unknown>;
  /** Os mesmos campos no payload cru da API (`name_code` é igual nos dois). */
  extraApiData?: Record<string, unknown>;
  Schema: SimpleCrudSchemaClass;
  apiService: SimpleCrudApiService;
  bffService: SimpleCrudBffService;
  useModule: () => Record<string, unknown>;
};

export const SIMPLE_CRUD_MODULES: Array<SimpleCrudModule> = [
  {
    label: 'payer',
    path: 'payers',
    messagePrefix: 'payer',
    schemaAlias: 'payer',
    Schema: Payer,
    apiService: payerApiService,
    bffService: payerBffService,
    useModule: usePayers,
  },
  {
    label: 'beneficiary',
    path: 'beneficiaries',
    messagePrefix: 'beneficiary',
    schemaAlias: 'beneficiary',
    Schema: Beneficiary,
    apiService: beneficiaryApiService,
    bffService: beneficiaryBffService,
    useModule: useBeneficiaries,
  },
  {
    label: 'institution',
    path: 'institutions',
    messagePrefix: 'institution',
    schemaAlias: 'institution',
    extraDomain: { name_code: 'registro' },
    extraApiData: { name_code: 'registro' },
    Schema: Institution,
    apiService: institutionApiService,
    bffService: institutionBffService,
    useModule: useInstitutions,
  },
];

/** `createdAt` fixo para os testes não dependerem do relógio. */
export const SIMPLE_CRUD_CREATED_AT = new Date('2026-01-01T00:00:00.000Z');

export function simpleCrudItem(
  module: SimpleCrudModule,
  name = 'Registro',
): SimpleCrudEntity {
  return module.Schema.tryCreate({
    id: 'item-1',
    name,
    ...module.extraDomain,
    createdAt: SIMPLE_CRUD_CREATED_AT,
  });
}