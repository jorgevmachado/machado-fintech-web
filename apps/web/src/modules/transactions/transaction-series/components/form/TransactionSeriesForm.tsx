'use client';
import { useCallback, useMemo, useState } from 'react';

import { Money } from '@fintech/shared';
import { Form, useAlert, useTranslationResolver, useUI } from '@fintech/ui';

import { FormSection } from '@/src/components';

import {
  TransactionDirectionLabels,
  TransactionDirectionMap,
} from '../../../transaction/enum';
import {
  TransactionFrequencyUnitLabels,
  TransactionFrequencyUnitMap,
  TransactionKindLabels,
  TransactionKindMap,
} from '../../enum';

import {
  buildSchedulePreview,
  EMPTY_SCHEDULE_PREVIEW,
  firstOccurrence,
} from './schedule-preview';

import type { TransactionSelectOption } from '../../../transaction/hooks/use-transaction-options';
import type { TTransactionSeriesPersist } from '../../services/bff';
import type { TransactionFrequencyUnitEnum } from '../../enum';
import type { TScheduleRule } from './schedule-preview';
import type { FormProps, FormValidation } from '@fintech/ui';

const MAX_INSTALLMENTS = 360;
const MAX_FREQUENCY_INTERVAL = 24;

const NO_CREDIT_CARD = '';
const NO_SUBCATEGORY = '';

export type TransactionSeriesFormRecord = {
  id?: string;
  name: string;
  note?: string;
  value: number;
  direction: string;
  kind: string;
  account: { id: string };
  credit_card?: { id: string };
  subcategory?: { id: string };
  start_date: Date;
  end_date?: Date;
  frequency_unit: string;
  frequency_interval: number;
  week_day?: number;
  day_of_month?: number;
  month?: number;
  installments?: number;
};

export type TransactionSeriesFormOptions = {
  accounts: TransactionSelectOption[];
  creditCards: TransactionSelectOption[];
  subcategories: TransactionSelectOption[];
};

export type TransactionSeriesFormProps = {
  item?: TransactionSeriesFormRecord;
  options: TransactionSeriesFormOptions;
  isLoadingOptions?: boolean;
  isSubmitting?: boolean;
  onSubmit: (item: TTransactionSeriesPersist) => void;
  onCancel: () => void;
};

/**
 * Valores digitados no form. Todas as chaves existem desde o `initialValues`, então
 * são `string` — diferente de `Record<string, string>`, que promete o contrário sob
 * `noUncheckedIndexedAccess` e obrigaria um `?? ''` inalcançável em cada campo.
 */
type TransactionSeriesFormValues = {
  name: string;
  value: string;
  direction: string;
  account_id: string;
  credit_card_id: string;
  subcategory_id: string;
  kind: string;
  start_date: string;
  end_date: string;
  frequency_unit: string;
  frequency_interval: string;
  week_day: string;
  day_of_month: string;
  month: string;
  installments: string;
  note: string;
};

function toDateOnlyInput(value?: Date): string {
  return value ? value.toISOString().slice(0, 10) : '';
}

function toMoneyInput(value?: number): string {
  return value === undefined ? '' : String(Math.round(value * 100));
}

function todayDateOnly(): string {
  const now = new Date();

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function toNumber(value: string | undefined): number | undefined {
  const parsed = Number.parseInt(value ?? '', 10);

  return Number.isInteger(parsed) ? parsed : undefined;
}

/** `1..7` (week day) or `1..12` (month): the value is the index, the label is a key. */
function toOptionRange(keys: string[], first = 1): Array<{ value: string; label: string }> {
  return keys.map((key, index) => ({ value: String(index + first), label: key }));
}

/**
 * The id of the chosen option, or `undefined` when the text typed in the
 * autocomplete does not match any of them — a half-typed name is not an id.
 */
function resolveSelectedId(value: string | undefined, options: TransactionSelectOption[]): string | undefined {
  if (!value) return undefined;

  return options.some((option) => option.value === value) ? value : undefined;
}

/** `Autocomplete` addresses its options by `key`; the domain options only carry `value`/`label`. */
function toAutocompleteOptions(
  options: TransactionSelectOption[],
): Array<{ key: string; value: string; label: string }> {
  return options.map((option) => ({ key: option.value, value: option.value, label: option.label }));
}

/** The rule the preview reads; `undefined` while the frequency is still incomplete. */
function toScheduleRule(values: TransactionSeriesFormValues): TScheduleRule | null {
  const frequencyUnit = values.frequency_unit as TransactionFrequencyUnitEnum | undefined;
  const interval = toNumber(values.frequency_interval);
  const startDate = values.start_date;

  if (!frequencyUnit || !startDate || interval === undefined || interval < 1) {
    return null;
  }

  return {
    start_date: startDate,
    frequency_unit: frequencyUnit,
    frequency_interval: interval,
    week_day: toNumber(values.week_day),
    day_of_month: toNumber(values.day_of_month),
    month: toNumber(values.month),
    installments: toNumber(values.installments),
    end_date: values.end_date || undefined,
  };
}

const WEEK_DAY_KEYS = [
  'transactions.series.week_day.1',
  'transactions.series.week_day.2',
  'transactions.series.week_day.3',
  'transactions.series.week_day.4',
  'transactions.series.week_day.5',
  'transactions.series.week_day.6',
  'transactions.series.week_day.7',
];

const MONTH_KEYS = [
  'transactions.series.month.1',
  'transactions.series.month.2',
  'transactions.series.month.3',
  'transactions.series.month.4',
  'transactions.series.month.5',
  'transactions.series.month.6',
  'transactions.series.month.7',
  'transactions.series.month.8',
  'transactions.series.month.9',
  'transactions.series.month.10',
  'transactions.series.month.11',
  'transactions.series.month.12',
];

export default function TransactionSeriesForm({
  item,
  options,
  isLoadingOptions = false,
  isSubmitting = false,
  onSubmit,
  onCancel,
}: TransactionSeriesFormProps) {
  const { showAlert } = useAlert();
  const { resolve } = useTranslationResolver();
  const { locale } = useUI();
  // Kept on mount on purpose: `Form` resets whenever `initialValues` changes.
  const [initialValues] = useState<TransactionSeriesFormValues>(() => ({
    name: item?.name ?? '',
    value: toMoneyInput(item?.value),
    direction: item?.direction ?? TransactionDirectionMap.OUT,
    account_id: item?.account.id ?? '',
    credit_card_id: item?.credit_card?.id ?? NO_CREDIT_CARD,
    subcategory_id: item?.subcategory?.id ?? NO_SUBCATEGORY,
    kind: item?.kind ?? TransactionKindMap.CLOSED,
    start_date: toDateOnlyInput(item?.start_date) || todayDateOnly(),
    end_date: toDateOnlyInput(item?.end_date),
    frequency_unit: item?.frequency_unit ?? TransactionFrequencyUnitMap.MONTH,
    frequency_interval: String(item?.frequency_interval ?? 1),
    week_day: item?.week_day == null ? '' : String(item.week_day),
    day_of_month: item?.day_of_month == null ? '' : String(item.day_of_month),
    month: item?.month == null ? '' : String(item.month),
    installments: item?.installments == null ? '' : String(item.installments),
    note: item?.note ?? '',
  }));
  // Mirrors what is typed only to drive the preview and the conditional fields.
  const [values, setValues] = useState<TransactionSeriesFormValues>(initialValues);

  const isClosed = values.kind === TransactionKindMap.CLOSED;
  const frequencyUnit = values.frequency_unit;
  const showWeekDay = frequencyUnit === TransactionFrequencyUnitMap.WEEK;
  const showMonth = frequencyUnit === TransactionFrequencyUnitMap.YEAR;
  const showDayOfMonth =
    frequencyUnit === TransactionFrequencyUnitMap.MONTH || frequencyUnit === TransactionFrequencyUnitMap.YEAR;

  const schedule = useMemo(() => {
    const rule = toScheduleRule(values);

    // `buildSchedulePreview` já devolve o preview vazio para uma regra incompleta.
    return rule ? buildSchedulePreview(rule) : EMPTY_SCHEDULE_PREVIEW;
  }, [values]);

  const loadingPlaceholder = resolve('common.loading');

  const fields: FormProps['fields'] = useMemo(() => {
    const list: FormProps['fields'] = [
      {
        type: 'text',
        name: 'name',
        label: 'transactions.series.form.name.label',
        placeholder: 'transactions.series.form.name.placeholder',
        required: true,
        value: values.name,
      },
      {
        type: 'money',
        name: 'value',
        label: 'transactions.series.form.value.label',
        required: true,
        value: values.value,
      },
      {
        type: 'select',
        name: 'direction',
        label: 'transactions.series.form.direction.label',
        required: true,
        value: values.direction,
        options: Object.values(TransactionDirectionMap).map((direction) => ({
          value: direction,
          label: TransactionDirectionLabels[direction],
        })),
      },
      {
        type: 'autocomplete',
        name: 'account_id',
        label: 'transactions.series.form.account.label',
        required: true,
        placeholder: isLoadingOptions
          ? loadingPlaceholder
          : resolve('transactions.series.form.account.placeholder'),
        value: values.account_id,
        options: toAutocompleteOptions(options.accounts),
        presentation: { noResultsText: resolve('transactions.series.form.account.empty') },
      },
      {
        type: 'select',
        name: 'credit_card_id',
        label: 'transactions.series.form.credit_card.label',
        value: values.credit_card_id,
        options: [
          { value: NO_CREDIT_CARD, label: resolve('transactions.series.form.credit_card.none') },
          ...options.creditCards,
        ],
      },
      {
        type: 'autocomplete',
        name: 'subcategory_id',
        label: 'transactions.series.form.subcategory.label',
        placeholder: resolve('transactions.series.form.subcategory.placeholder'),
        value: values.subcategory_id,
        options: toAutocompleteOptions(options.subcategories),
        presentation: { noResultsText: resolve('transactions.series.form.subcategory.empty') },
      },
      {
        type: 'select',
        name: 'kind',
        label: 'transactions.series.form.kind.label',
        required: true,
        value: values.kind,
        options: Object.entries(TransactionKindLabels).map(([value, label]) => ({ value, label })),
      },
      {
        type: 'date',
        name: 'start_date',
        label: 'transactions.series.form.start_date.label',
        required: true,
        value: values.start_date,
      },
      {
        type: 'select',
        name: 'frequency_unit',
        label: 'transactions.series.form.frequency_unit.label',
        required: true,
        value: frequencyUnit,
        options: Object.entries(TransactionFrequencyUnitLabels).map(([value, label]) => ({ value, label })),
      },
      {
        type: 'text',
        name: 'frequency_interval',
        label: 'transactions.series.form.frequency_interval.label',
        required: true,
        value: values.frequency_interval,
      },
    ];

    if (showWeekDay) {
      list.push({
        type: 'select',
        name: 'week_day',
        label: 'transactions.series.form.week_day.label',
        required: true,
        value: values.week_day,
        options: toOptionRange(WEEK_DAY_KEYS),
      });
    }

    if (showMonth) {
      list.push({
        type: 'select',
        name: 'month',
        label: 'transactions.series.form.month.label',
        required: true,
        value: values.month,
        options: toOptionRange(MONTH_KEYS),
      });
    }

    if (showDayOfMonth) {
      list.push({
        type: 'text',
        name: 'day_of_month',
        label: 'transactions.series.form.day_of_month.label',
        required: true,
        value: values.day_of_month,
      });
    }

    if (isClosed) {
      list.push({
        type: 'text',
        name: 'installments',
        label: 'transactions.series.form.installments.label',
        required: true,
        value: values.installments,
      });
    } else {
      list.push({
        type: 'date',
        name: 'end_date',
        label: 'transactions.series.form.end_date.label',
        value: values.end_date,
      });
    }

    list.push({
      type: 'description',
      name: 'note',
      label: 'transactions.series.form.note.label',
      placeholder: 'transactions.series.form.note.placeholder',
      required: false,
      // The `description` type validates a minimum length; the note is optional, so empty is valid.
      validatorConfig: { minLength: 0 },
      value: values.note,
    });

    return list;
  }, [
    frequencyUnit,
    isClosed,
    isLoadingOptions,
    loadingPlaceholder,
    options,
    resolve,
    showDayOfMonth,
    showMonth,
    showWeekDay,
    values,
  ]);

  // Todo campo desta tela declara `name`; o grid só precisa dele e do span.
  const layoutFields = useMemo(() => fields.map((field) => ({
    name: field.name as string,
    span: field.type === 'description' ? 2 : 1,
  })), [fields]);

  // `Form` entrega `Record<string, string>`; as chaves são as declaradas em `fields`.
  const handleOnSuccess = useCallback((raw: Record<string, string>) => {
    const data = raw as TransactionSeriesFormValues;
    const value = Money.tryCreate(data.value, { locale });
    if (value.isFailure) {
      showAlert({ variant: 'error', message: 'transactions.errors.invalid_value', position: 'top-right' });
      return;
    }

    const accountId = resolveSelectedId(data.account_id, options.accounts);
    if (!accountId) {
      showAlert({ variant: 'error', message: 'transactions.errors.select_account', position: 'top-right' });
      return;
    }

    const interval = toNumber(data.frequency_interval);
    if (interval === undefined || interval < 1 || interval > MAX_FREQUENCY_INTERVAL) {
      showAlert({
        variant: 'error',
        message: resolve('transactions.series.form.interval_range', { max: MAX_FREQUENCY_INTERVAL }),
        position: 'top-right',
      });
      return;
    }

    const installments = isClosed ? toNumber(data.installments) : undefined;
    if (isClosed && (installments === undefined || installments < 1 || installments > MAX_INSTALLMENTS)) {
      showAlert({
        variant: 'error',
        message: 'transactions.series.form.installments_required',
        position: 'top-right',
      });
      return;
    }

    const rule = toScheduleRule(data);
    const startDate = rule ? firstOccurrence(rule) : data.start_date;

    onSubmit({
      id: item?.id,
      kind: (data.kind ?? TransactionKindMap.CLOSED) as TTransactionSeriesPersist['kind'],
      name: data.name ?? '',
      note: data.note || undefined,
      value: value.instance.valueNumber,
      direction: (data.direction ?? TransactionDirectionMap.OUT) as TTransactionSeriesPersist['direction'],
      account: { id: accountId } as TTransactionSeriesPersist['account'],
      credit_card: data.credit_card_id ? ({ id: data.credit_card_id } as TTransactionSeriesPersist['credit_card']) : undefined,
      subcategory: resolveSelectedId(data.subcategory_id, options.subcategories)
        ? ({ id: data.subcategory_id } as TTransactionSeriesPersist['subcategory'])
        : undefined,
      start_date: new Date(`${startDate}T00:00:00.000Z`),
      end_date: data.end_date ? new Date(`${data.end_date}T00:00:00.000Z`) : undefined,
      frequency_unit: (data.frequency_unit ?? TransactionFrequencyUnitMap.MONTH) as TTransactionSeriesPersist['frequency_unit'],
      frequency_interval: interval,
      week_day: showWeekDay ? toNumber(data.week_day) : undefined,
      day_of_month: showDayOfMonth ? toNumber(data.day_of_month) : undefined,
      month: showMonth ? toNumber(data.month) : undefined,
      installments,
    });
  }, [
    isClosed,
    item,
    locale,
    onSubmit,
    options.accounts,
    options.subcategories,
    showDayOfMonth,
    showMonth,
    showWeekDay,
    showAlert,
    resolve,
  ]);

  const handleOnError = useCallback((validation: FormValidation) => {
    showAlert({
      variant: 'error',
      message: validation.errorMessage ?? 'transactions.errors.form',
      position: 'top-right',
    });
  }, [showAlert]);

  return (
    <Form
      fields={fields}
      layout={{ cols: 2, fields: layoutFields }}
      actions={{
        justify: 'end',
        submit: {
          children: item ? 'transactions.series.submit.update' : 'transactions.series.submit.create',
          isLoading: isSubmitting,
          disabled: isSubmitting,
        },
        cancel: {
          children: 'transactions.form.cancel',
          onClick: onCancel,
          disabled: isSubmitting,
        },
      }}
      onSuccess={handleOnSuccess}
      onError={handleOnError}
      className="space-y-6"
      initialValues={initialValues}
      onChange={(event) => {
        const target = event.target as unknown as { name?: string; value?: string };
        if (!target.name) return;

        const name = target.name;
        const value = target.value ?? '';
        setValues((current) => ({ ...current, [name]: value }));
      }}
    >
      <FormSection
        title={resolve('transactions.series.preview.title')}
        description={resolve('transactions.series.preview.description')}
        showDivider={false}
      >
        <div className="col-span-full space-y-1">
          {schedule.occurrences.length > 0 ? (
            <p className="text-sm text-[color:var(--app-text-muted,#64748b)] tabular-nums">{schedule.occurrences.join(' • ')}</p>
          ) : (
            <p className="text-sm text-[color:var(--app-text-muted,#64748b)]">
              {resolve('transactions.series.preview.empty')}
            </p>
          )}
          {schedule.last_occurrence ? (
            <p className="text-sm text-[color:var(--app-text-muted,#64748b)] tabular-nums">
              {resolve('transactions.series.preview.last', { date: schedule.last_occurrence })}
            </p>
          ) : null}
        </div>
      </FormSection>
    </Form>
  );
}