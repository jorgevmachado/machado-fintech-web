import enUS from './en-US.json';
import esUE from './es-UE.json';
import ptBR from './pt-BR.json';

import type { TLocalesFiles } from '@fintech/ui';

/**
 * Textos de recibos, pagamentos e regras.
 *
 * O topo continua sendo `receipt` — e não `receipts` — porque os hooks chamam
 * `executeServiceAlert({ messagePrefix: 'receipt' | 'receipt.payment' | 'receipt.rules' })`,
 * que monta a chave como `${prefix}.${type}.${variant}`. Renomear o topo
 * quebraria as ~215 chaves de uma vez.
 */
export const receiptsLocales: TLocalesFiles = {
  'en-US': enUS,
  'es-UE': esUE,
  'pt-BR': ptBR,
};
