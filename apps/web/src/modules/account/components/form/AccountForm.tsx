'use client';
import { useCallback ,useMemo } from 'react';

import { useAlert, useTranslationResolver, Form, type FormProps, type FormValidation } from '@fintech/ui';

import { Account } from '../../schemas';
import type { TAccountPersist } from '../../services/bff';
import { AccountTypesList } from '@/src/modules/account/enum';
import { filterAccountInstitutionOptions, useAccountInstitutionOptions } from '../../hooks';

type AccountFormProps = {
  item?: Account;
  onSubmit: (item: TAccountPersist) => void;
  onCancel: () => void;
}

export default function AccountForm({ item, onSubmit, onCancel }: AccountFormProps) {
  const { showAlert } = useAlert();
  const { resolve } = useTranslationResolver();
  const { options: institutionOptions, isLoading: isInstitutionLoading } = useAccountInstitutionOptions();

  /**
   * As chaves precisam ser exatamente os `name` dos campos abaixo: o `Form`
   * ignora o `value` declarado no field e lê `controller.getValue(field.name)`,
   * cujo estado nasce deste objeto. Com chaves snake_case aqui, `accountNumber`
   * e `financialInstitution` abriam vazios na edição.
   */
  const initialValues: Record<string, string> = useMemo(() => ({
    icon: item?.icon ?? '',
    name: item?.name ?? '',
    type: item?.type ?? '',
    color: item?.color ?? '',
    agency: item?.agency ?? '',
    description: item?.description ?? '',
    accountNumber: item?.accountNumber ?? '',
    financialInstitution: item?.financialInstitution ?? '',
  }), [item]);

  // `initialValues` é sempre montado com strings, então os `?? ''` são defesa de
  // tipo (`noUncheckedIndexedAccess`) que nunca executam em runtime.
  /* istanbul ignore next */
  const fields: FormProps['fields'] = useMemo(() => [
    {
      type: 'text',
      name: 'name',
      label: 'account.form.name.label',
      placeholder: 'account.form.name.placeholder',
      required: true,
      value: initialValues.name ?? '',
    },
    {
      type: 'select',
      name: 'type',
      label: 'account.form.type.label',
      placeholder: 'account.form.type.placeholder',
      required: true,
      value: initialValues.type ?? '',
      options: AccountTypesList.map((type) => ({
        value: type,
        label: `account.type.${type.toLowerCase()}`,
      })),
    },
    {
      type: 'description',
      value: initialValues.description ?? '',
      required: false,
      presentation: {
        minLength: 0
      }
    },
    {
      type: 'autocomplete',
      name: 'financialInstitution',
      label: 'account.form.financial_institution.label',
      placeholder: isInstitutionLoading
        ? resolve('account.form.financial_institution.loading')
        : resolve('account.form.financial_institution.placeholder'),
      required: false,
      value: initialValues.financialInstitution ?? '',
      options: institutionOptions,
      presentation: {
        // Faz o `Input` expor `aria-busy` para leitores de tela enquanto a
        // lista de instituições está sendo carregada. Sem `loadingPlaceholder`,
        // o componente cairia no default `Loading financialInstitution...`.
        isLoading: isInstitutionLoading,
        loadingPlaceholder: resolve('account.form.financial_institution.loading'),
        // Enquanto carrega, o dropdown não pode dizer "nenhuma encontrada":
        // seria contraditório com o placeholder de "Carregando...".
        noResultsText: resolve(
          isInstitutionLoading
            ? 'account.form.financial_institution.loading'
            : 'account.form.financial_institution.empty',
        ),
        // O default do `Autocomplete` compara texto cru: "itau" não acharia
        // "Itaú Unibanco".
        filterOptions: filterAccountInstitutionOptions,
      },
    },
    {
      type: 'text',
      name: 'agency',
      label: 'account.form.agency.label',
      placeholder: 'account.form.agency.placeholder',
      required: false,
      value: initialValues.agency ?? '',
    },
    {
      type: 'text',
      name: 'accountNumber',
      label: 'account.form.account_number.label',
      placeholder: 'account.form.account_number.placeholder',
      required: false,
      value: initialValues.accountNumber ?? '',
    },
    {
      type: 'color',
      name: 'color',
      label: 'account.form.color.label',
      placeholder: 'account.form.color.placeholder',
      required: false,
      value: initialValues.color ?? '',
    },
    {
      type: 'icon-combobox',
      name: 'icon',
      label: 'account.form.icon.label',
      placeholder: 'account.form.icon.placeholder',
      required: false,
      value: initialValues.icon ?? '',
    },

  ], [initialValues, institutionOptions, isInstitutionLoading, resolve]);

  const handleOnSuccess = useCallback((data: Record<string, string>) => {
    const { name, type } = data;
    if(!name?.trim() || !type?.trim()) {
      showAlert({
        variant: 'error',
        message: 'form.validation.required',
        position: 'top-right',
      });
      return;
    }

    /**
     * O campo é opcional, mas quando preenchido precisa ser exatamente o nome
     * de uma instituição da lista — é essa string que fica gravada na conta.
     * Texto livre aqui salvaria uma instituição que não existe no cadastro.
     *
     * Com a lista ainda carregando (ou se o fetch falhou) não há como afirmar
     * que o valor é inválido: dizer "selecione da lista" seria enganoso, então
     * o submit é barrado antes, no `disabled` da ação.
     *
     * O valor original da conta fica de fora da validação: a instituição pode
     * ter saído da lista do usuário (ou a lista nem ter carregado), e nesse
     * caso editar o nome da conta ficaria impossível sem trocar a instituição
     * por causa de um valor que o usuário não mexeu.
     */
    const financialInstitution = data.financialInstitution?.trim() ?? '';
    const isUnchanged = financialInstitution === (item?.financialInstitution?.trim() ?? '');
    const isKnownInstitution = institutionOptions.some(
      (option) => option.value === financialInstitution,
    );
    if (financialInstitution && !isUnchanged && !isKnownInstitution) {
      showAlert({
        variant: 'error',
        message: 'account.form.financial_institution.invalid',
        position: 'top-right',
      });
      return;
    }

    onSubmit({
      id: item?.id,
      icon: data.icon,
      type: type as TAccountPersist['type'],
      name,
      color: data.color,
      agency: data.agency,
      isActive: typeof item?.isActive === 'boolean' ? item.isActive : true,
      description: data.description,
      accountNumber: data.accountNumber,
      /**
       * `''` precisa chegar até a API: no PUT o backend preserva chaves
       * omitidas, então converter vazio em `undefined` faria o campo limpo
       * continuar com a instituição antiga. O `nullableString` do serviço
       * transforma esse `''` no `null` que apaga o campo.
       */
      financialInstitution,
    })

  }, [item, onSubmit, showAlert, institutionOptions]);

  const handleOnError = useCallback((validation: FormValidation) => {
    showAlert({
      variant: 'error',
      message: validation.errorMessage ?? 'account.errors.input',
      position: 'top-right',
    });
  }, [showAlert]);

  return (
    <Form
      fields={fields}
      layout={{
        cols: 2,
        fields: [
          { name: 'name', span: 2 },
          { name: 'type', span: 2 },
          { name: 'description', span: 2 },
          { name: 'financialInstitution', span: 2 },
          { name: 'agency', span: 1 },
          { name: 'accountNumber', span: 1 },
          { name: 'color', span: 1 },
          { name: 'icon', span: 1 },

        ]
      }}
      actions={{
        justify: 'end',
        submit: {
          children: 'form.action.save',
          disabled: isInstitutionLoading,
        },
        cancel: {
          children: 'form.action.cancel',
          onClick: onCancel,
        },
      }}
      onSuccess={handleOnSuccess}
      onError={handleOnError}
      className="space-y-4"
      initialValues={initialValues}
    />
  )
}