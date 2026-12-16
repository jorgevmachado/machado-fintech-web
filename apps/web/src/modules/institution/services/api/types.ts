import type { TBaseFilter } from '@fintech/ui';

/**
 * `name_code` é o identificador estável da instituição (`itau_unibanco`): o
 * backend o devolve em `InstitutionSchema` e a UI o exibe junto do nome.
 */
export type InstitutionApiData = {
  id: string;
  name: string;
  name_code: string;
  created_at: string;
  updated_at?: string;
  deleted_at?: string;
}

export type InstitutionFilterApiData = TBaseFilter & {
  name?: string;
}

export type InstitutionPersistApiData = {
  name: string;
}
