import { fireEvent, render, screen } from '@testing-library/react';

import { useTranslationResolver } from '@fintech/ui';

import ReceiptFieldRuleCard from '../rules/components/list/receipt-field-rule-card';
import ReceiptRulesProfilePanel from '../rules/components/list/receipt-rules-profile-panel';
import ReceiptTextMappings from '../rules/components/form/receipt-text-mappings';
import ReceiptIdentificationRules from '../rules/components/form/receipt-identification-rules';
import { ReceiptRules } from '../rules/schemas';

jest.mock('@fintech/ui', () => {
  const actual = jest.requireActual('@fintech/ui');
  return {
    ...actual,
    useTranslationResolver: jest.fn(),
  };
});

const createdAt = new Date('2026-01-01T00:00:00.000Z');

const resolve = jest.fn((key: string, params?: Record<string, unknown>) =>
  params ? `${key} ${JSON.stringify(params)}` : key,
);

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useTranslationResolver).mockReturnValue({ resolve } as never);
});

function profile(overrides: Record<string, unknown> = {}): ReceiptRules {
  return ReceiptRules.tryCreate({
    id: 'rules-1',
    name: 'Padrão',
    institution_id: 'institution-1',
    institution_code: 'banco',
    scope: 'private',
    is_active: true,
    identification_rules: [],
    field_rules: [],
    created_at: createdAt,
    ...overrides,
  });
}

function fieldRule(overrides: Record<string, unknown> = {}) {
  return {
    id: 'field-1',
    field_name: 'paid_amount',
    configuration: { strategy: 'not_found' as const },
    is_active: true,
    created_at: createdAt,
    ...overrides,
  } as never;
}

describe('ReceiptFieldRuleCard', () => {
  it('summarizes a regex rule with the parser and the pattern count', () => {
    render(
      <ReceiptFieldRuleCard
        rule={fieldRule({
          configuration: {
            strategy: 'regex',
            patterns: ['a', 'b'],
            parser: 'decimal_br',
            normalization: 'strip',
            fallback_field: null,
          },
        })}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
      />,
    );

    expect(resolve).toHaveBeenCalledWith('receipt.rules.field_rules.summary.regex', {
      parser: 'receipt.rules.field_rules.parser.decimal_br',
      count: 2,
    });
  });

  it('summarizes a source rule with the identified value', () => {
    render(
      <ReceiptFieldRuleCard
        rule={fieldRule({
          configuration: {
            strategy: 'source',
            identified_value: 'Itaú',
            matches: [],
            extraction: null,
            mappings: [],
          },
        })}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
      />,
    );

    expect(resolve).toHaveBeenCalledWith('receipt.rules.field_rules.summary.source', {
      value: 'Itaú',
    });
  });

  it('summarizes a constant rule with its value', () => {
    render(
      <ReceiptFieldRuleCard
        rule={fieldRule({ configuration: { strategy: 'constant', value: 'Itaú' } })}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
      />,
    );

    expect(resolve).toHaveBeenCalledWith('receipt.rules.field_rules.summary.constant', {
      value: 'Itaú',
    });
  });

  it('shows no summary for a not_found rule', () => {
    render(
      <ReceiptFieldRuleCard
        rule={fieldRule()}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
      />,
    );

    expect(resolve).not.toHaveBeenCalledWith(
      'receipt.rules.field_rules.summary.regex',
      expect.anything(),
    );
  });

  it('marks an inactive rule', () => {
    render(
      <ReceiptFieldRuleCard
        rule={fieldRule({ is_active: false })}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
      />,
    );

    expect(screen.getByText('receipt.rules.inactive')).toBeTruthy();
  });

  it('forwards the edit and delete actions with the rule', () => {
    const onEdit = jest.fn();
    const onDelete = jest.fn();
    const rule = fieldRule();

    render(<ReceiptFieldRuleCard rule={rule} onEdit={onEdit} onDelete={onDelete} />);

    fireEvent.click(screen.getByLabelText('receipt.rules.field_rules.edit.action'));
    fireEvent.click(screen.getByLabelText('receipt.rules.field_rules.delete.action'));

    expect(onEdit).toHaveBeenCalledWith(rule);
    expect(onDelete).toHaveBeenCalledWith(rule);
  });
});

describe('ReceiptRulesProfilePanel', () => {
  const actions = {
    onEditProfile: jest.fn(),
    onDeleteProfile: jest.fn(),
    onCreateFieldRule: jest.fn(),
    onEditFieldRule: jest.fn(),
    onDeleteFieldRule: jest.fn(),
  };

  it('forwards the profile actions', () => {
    const target = profile();

    render(<ReceiptRulesProfilePanel profile={target} {...actions} />);

    fireEvent.click(screen.getByText('receipt.rules.profile.edit'));
    fireEvent.click(screen.getByText('receipt.rules.profile.delete'));

    expect(actions.onEditProfile).toHaveBeenCalledWith(target);
    expect(actions.onDeleteProfile).toHaveBeenCalledWith(target);
  });

  it('forwards the field rule creation', () => {
    const target = profile();

    render(<ReceiptRulesProfilePanel profile={target} {...actions} />);
    fireEvent.click(screen.getByText('receipt.rules.field_rules.add'));

    expect(actions.onCreateFieldRule).toHaveBeenCalledWith(target);
  });

  it('lists the identification rules with their weight', () => {
    render(
      <ReceiptRulesProfilePanel
        profile={profile({
          identification_rules: [{ id: 'rule-1', pattern: 'itaú', weight: 10, is_active: true }],
        })}
        {...actions}
      />,
    );

    expect(screen.getByText('itaú')).toBeTruthy();
    expect(resolve).toHaveBeenCalledWith('receipt.rules.identification.weight.short', {
      weight: 10,
    });
  });

  it('marks an inactive identification rule', () => {
    render(
      <ReceiptRulesProfilePanel
        profile={profile({
          identification_rules: [{ pattern: 'itaú', weight: 10, is_active: false }],
        })}
        {...actions}
      />,
    );

    expect(screen.getByText('receipt.rules.inactive')).toBeTruthy();
  });

  it('shows the empty state for both collections', () => {
    render(<ReceiptRulesProfilePanel profile={profile()} {...actions} />);

    expect(screen.getByText('receipt.rules.identification.empty')).toBeTruthy();
    expect(screen.getByText('receipt.rules.field_rules.empty')).toBeTruthy();
  });

  it('forwards the field rule edit and delete from the card', () => {
    const target = profile({ field_rules: [fieldRule()] });

    render(<ReceiptRulesProfilePanel profile={target} {...actions} />);

    fireEvent.click(screen.getByLabelText('receipt.rules.field_rules.edit.action'));
    fireEvent.click(screen.getByLabelText('receipt.rules.field_rules.delete.action'));

    expect(actions.onEditFieldRule).toHaveBeenCalledWith(target, target.field_rules[0]);
    expect(actions.onDeleteFieldRule).toHaveBeenCalledWith(target, target.field_rules[0]);
  });
});

describe('ReceiptTextMappings', () => {
  const props = {
    title: 'receipt.rules.field_rules.matches.title',
    containsLabel: 'receipt.rules.field_rules.matches.contains',
    valueLabel: 'receipt.rules.field_rules.matches.value',
  };

  it('shows the empty state when there is no mapping', () => {
    render(<ReceiptTextMappings {...props} value={[]} onChange={jest.fn()} />);

    expect(screen.getByText('receipt.rules.field_rules.mappings.empty')).toBeTruthy();
  });

  it('adds an empty mapping with a unique key', () => {
    const onChange = jest.fn();

    render(<ReceiptTextMappings {...props} value={[]} onChange={onChange} />);
    fireEvent.click(screen.getByText('receipt.rules.field_rules.mappings.add'));
    fireEvent.click(screen.getByText('receipt.rules.field_rules.mappings.add'));

    expect(onChange).toHaveBeenNthCalledWith(1, [
      { key: 'new-0', contains: '', value: '' },
    ]);
    expect(onChange).toHaveBeenNthCalledWith(2, [
      { key: 'new-1', contains: '', value: '' },
    ]);
  });

  it('updates the contains of the matching mapping only', () => {
    const onChange = jest.fn();
    const value = [
      { key: 'm-0', contains: 'a', value: '1' },
      { key: 'm-1', contains: 'b', value: '2' },
    ];

    render(<ReceiptTextMappings {...props} value={value} onChange={onChange} />);

    const input = screen.getByLabelText('receipt.rules.field_rules.matches.contains', {
      selector: 'input[name="m-1-contains"]',
    });
    fireEvent.change(input, { target: { value: 'c' } });

    expect(onChange).toHaveBeenCalledWith([
      { key: 'm-0', contains: 'a', value: '1' },
      { key: 'm-1', contains: 'c', value: '2' },
    ]);
  });

  it('updates the value of the matching mapping only', () => {
    const onChange = jest.fn();
    const value = [
      { key: 'm-0', contains: 'a', value: '1' },
      { key: 'm-1', contains: 'b', value: '2' },
    ];

    render(<ReceiptTextMappings {...props} value={value} onChange={onChange} />);

    const input = screen.getByLabelText('receipt.rules.field_rules.matches.value', {
      selector: 'input[name="m-0-value"]',
    });
    fireEvent.change(input, { target: { value: '9' } });

    expect(onChange).toHaveBeenCalledWith([
      { key: 'm-0', contains: 'a', value: '9' },
      { key: 'm-1', contains: 'b', value: '2' },
    ]);
  });
});

describe('ReceiptIdentificationRules', () => {
  it('adds a rule with the default weight', () => {
    const onChange = jest.fn();

    render(
      <ReceiptIdentificationRules value={[]} onChange={onChange} validationAttempted={false} />,
    );
    fireEvent.click(screen.getByText('receipt.rules.identification.add'));

    expect(onChange).toHaveBeenCalledWith([
      { key: 'new-0', pattern: '', weight: 100, is_active: true },
    ]);
  });

  it('requires at least one rule', () => {
    render(
      <ReceiptIdentificationRules value={[]} onChange={jest.fn()} validationAttempted={false} />,
    );

    expect(screen.getByText('receipt.rules.identification.required')).toBeTruthy();
  });

  it('removes the rule of the clicked trash icon', () => {
    const onChange = jest.fn();
    const value = [
      { key: 'rule-1', pattern: 'a', weight: 10, is_active: true },
      { key: 'rule-2', pattern: 'b', weight: 20, is_active: true },
    ];

    render(
      <ReceiptIdentificationRules
        value={value}
        onChange={onChange}
        validationAttempted={false}
      />,
    );
    fireEvent.click(screen.getAllByLabelText('receipt.rules.identification.remove')[0]!);

    expect(onChange).toHaveBeenCalledWith([value[1]]);
  });

  it('updates the pattern of the matching rule', () => {
    const onChange = jest.fn();

    render(
      <ReceiptIdentificationRules
        value={[{ key: 'rule-1', pattern: 'a', weight: 10, is_active: true }]}
        onChange={onChange}
        validationAttempted={false}
      />,
    );
    fireEvent.change(
      screen.getByLabelText('receipt.rules.identification.pattern.label'),
      { target: { value: 'itaú' } },
    );

    expect(onChange).toHaveBeenCalledWith([
      { key: 'rule-1', pattern: 'itaú', weight: 10, is_active: true },
    ]);
  });

  it('turns an unparseable weight into zero instead of NaN', () => {
    const onChange = jest.fn();

    render(
      <ReceiptIdentificationRules
        value={[{ key: 'rule-1', pattern: 'a', weight: 10, is_active: true }]}
        onChange={onChange}
        validationAttempted={false}
      />,
    );
    fireEvent.change(
      screen.getByLabelText('receipt.rules.identification.weight.label'),
      { target: { value: '' } },
    );

    expect(onChange).toHaveBeenCalledWith([
      { key: 'rule-1', pattern: 'a', weight: 0, is_active: true },
    ]);
  });

  it('flags an empty pattern only after a validation attempt', () => {
    const { rerender } = render(
      <ReceiptIdentificationRules
        value={[{ key: 'rule-1', pattern: '   ', weight: 10, is_active: true }]}
        onChange={jest.fn()}
        validationAttempted={false}
      />,
    );

    // O rótulo engloba a mensagem de erro quando ela existe, então a query é por
    // `name` — o contrato do `Input` é o `name`, não o texto do label.
    const input = document.querySelector('input[name="rule-1-pattern"]');
    expect(input?.getAttribute('aria-invalid')).not.toBe('true');

    rerender(
      <ReceiptIdentificationRules
        value={[{ key: 'rule-1', pattern: '   ', weight: 10, is_active: true }]}
        onChange={jest.fn()}
        validationAttempted
      />,
    );

    expect(
      document.querySelector('input[name="rule-1-pattern"]')?.getAttribute('aria-invalid'),
    ).toBe('true');
    expect(screen.getByText('receipt.rules.identification.pattern.required')).toBeTruthy();
  });

  it('flags a non-positive weight only after a validation attempt', () => {
    render(
      <ReceiptIdentificationRules
        value={[{ key: 'rule-1', pattern: 'a', weight: 0, is_active: true }]}
        onChange={jest.fn()}
        validationAttempted
      />,
    );

    expect(screen.getByText('receipt.rules.identification.weight.invalid')).toBeTruthy();
  });

  it('leaves the other rules untouched when one is edited', () => {
    const onChange = jest.fn();
    const value = [
      { key: 'rule-1', pattern: 'a', weight: 10, is_active: true },
      { key: 'rule-2', pattern: 'b', weight: 20, is_active: true },
    ];

    render(
      <ReceiptIdentificationRules
        value={value}
        onChange={onChange}
        validationAttempted={false}
      />,
    );
    fireEvent.change(
      screen.getAllByLabelText('receipt.rules.identification.pattern.label')[1]!,
      { target: { value: 'itaú' } },
    );

    expect(onChange).toHaveBeenCalledWith([
      { key: 'rule-1', pattern: 'a', weight: 10, is_active: true },
      { key: 'rule-2', pattern: 'itaú', weight: 20, is_active: true },
    ]);
  });
});
