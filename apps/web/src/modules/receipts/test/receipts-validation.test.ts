import { ServiceValidationError } from '@/src/shared/services';

import {
  parseFieldRules,
  parseIdentificationRules,
  requireInstitutionId,
  requireIsActive,
} from '../rules/services/api/validation';

const identificationRule = { pattern: 'BANCO', weight: 10, is_active: true };

const regexConfiguration = {
  strategy: 'regex' as const,
  patterns: ['(?P<value>\\d+)'],
  parser: 'text' as const,
  normalization: 'strip' as const,
  fallback_field: null,
};

function fieldRule(overrides: Record<string, unknown> = {}) {
  return {
    field_name: 'payer',
    configuration: regexConfiguration,
    is_active: true,
    ...overrides,
  };
}

describe('parseIdentificationRules', () => {
  const options = { allowId: false };

  it('accepts a well-formed rule', () => {
    expect(parseIdentificationRules([identificationRule], options)).toEqual([
      identificationRule,
    ]);
  });

  it('rejects a value that is not an array', () => {
    expect(() => parseIdentificationRules({}, options))
      .toThrow('identification_rules must be an array.');
  });

  it('rejects more than 100 rules', () => {
    const tooMany = Array.from({ length: 101 }, () => identificationRule);

    expect(() => parseIdentificationRules(tooMany, options))
      .toThrow('identification_rules must contain at most 100 items.');
  });

  it('rejects an item that is not an object', () => {
    expect(() => parseIdentificationRules(['BANCO'], options))
      .toThrow('identification_rules[0] must be an object.');
  });

  it('rejects an empty pattern', () => {
    expect(() =>
      parseIdentificationRules([{ ...identificationRule, pattern: '  ' }], options),
    ).toThrow('identification_rules[0].pattern must be a non-empty string.');
  });

  it('rejects a pattern longer than 2000 characters', () => {
    expect(() =>
      parseIdentificationRules(
        [{ ...identificationRule, pattern: 'a'.repeat(2001) }],
        options,
      ),
    ).toThrow('identification_rules[0].pattern must be at most 2000 characters.');
  });

  it.each([0, -1, 1.5, '10', undefined])(
    'rejects a weight that is not a positive integer (%p)',
    (weight) => {
      expect(() =>
        parseIdentificationRules([{ ...identificationRule, weight }], options),
      ).toThrow('identification_rules[0].weight must be a positive integer.');
    },
  );

  it('rejects a non-boolean is_active', () => {
    expect(() =>
      parseIdentificationRules([{ ...identificationRule, is_active: 'true' }], options),
    ).toThrow('identification_rules[0].is_active must be a boolean.');
  });

  it('rejects an id when the body is a create', () => {
    expect(() =>
      parseIdentificationRules([{ ...identificationRule, id: 'rule-1' }], options),
    ).toThrow('identification_rules[0].id is not accepted when creating a profile.');
  });

  it('accepts an id when the body is an update', () => {
    expect(
      parseIdentificationRules(
        [{ ...identificationRule, id: 'rule-1' }],
        { allowId: true },
      ),
    ).toEqual([{ ...identificationRule, id: 'rule-1' }]);
  });

  it('rejects an empty id even on update', () => {
    expect(() =>
      parseIdentificationRules(
        [{ ...identificationRule, id: '  ' }],
        { allowId: true },
      ),
    ).toThrow('identification_rules[0].id must be a non-empty string.');
  });
});

describe('parseFieldRules', () => {
  it('returns undefined when the body omits the collection — the PUT preserves it', () => {
    expect(parseFieldRules(undefined)).toBeUndefined();
  });

  it('accepts a well-formed rule', () => {
    expect(parseFieldRules([fieldRule()])).toEqual([fieldRule()]);
  });

  it('rejects a value that is not an array', () => {
    expect(() => parseFieldRules({})).toThrow('field_rules must be an array.');
  });

  it('rejects more than 100 rules', () => {
    const tooMany = Array.from({ length: 101 }, (_, index) =>
      fieldRule({ field_name: `field-${index}` }),
    );

    expect(() => parseFieldRules(tooMany))
      .toThrow('field_rules must contain at most 100 items.');
  });

  it('rejects an item that is not an object', () => {
    expect(() => parseFieldRules(['fine'])).toThrow('field_rules[0] must be an object.');
  });

  it('rejects a field name that is not a receipt field', () => {
    expect(() => parseFieldRules([fieldRule({ field_name: 'unknown' })]))
      .toThrow('field_rules[0].field_name is not a receipt field.');
  });

  it('rejects a repeated field name', () => {
    expect(() => parseFieldRules([fieldRule(), fieldRule()]))
      .toThrow('field_rules must not repeat the field payer.');
  });

  it('rejects a non-boolean is_active', () => {
    expect(() => parseFieldRules([fieldRule({ is_active: 'yes' })]))
      .toThrow('field_rules[0].is_active must be a boolean.');
  });

  it('rejects an id when the caller says it is a create', () => {
    expect(() => parseFieldRules([fieldRule({ id: 'field-1' })], { allowId: false }))
      .toThrow('field_rules[0].id is not accepted when creating a profile.');
  });

  it('accepts an id on update', () => {
    expect(parseFieldRules([fieldRule({ id: 'field-1' })], { allowId: true }))
      .toEqual([fieldRule({ id: 'field-1' })]);
  });
});

describe('parseFieldRules configuration', () => {
  it('rejects a configuration that is not an object', () => {
    expect(() => parseFieldRules([fieldRule({ configuration: 'regex' })]))
      .toThrow('field_rules[0].configuration must be an object.');
  });

  it('rejects an unknown strategy', () => {
    expect(() =>
      parseFieldRules([fieldRule({ configuration: { strategy: 'magic' } })]),
    ).toThrow('field_rules[0].configuration.strategy must be one of regex, constant, not_found, source.');
  });

  it('accepts a not_found configuration with nothing else', () => {
    expect(
      parseFieldRules([fieldRule({ configuration: { strategy: 'not_found' } })]),
    ).toEqual([fieldRule({ configuration: { strategy: 'not_found' } })]);
  });

  it('accepts a constant configuration', () => {
    expect(
      parseFieldRules([fieldRule({ configuration: { strategy: 'constant', value: 'Itaú' } })]),
    ).toEqual([
      fieldRule({ configuration: { strategy: 'constant', value: 'Itaú' } }),
    ]);
  });

  it('rejects an empty constant', () => {
    expect(() =>
      parseFieldRules([fieldRule({ configuration: { strategy: 'constant', value: ' ' } })]),
    ).toThrow('field_rules[0].configuration.value must be a non-empty string.');
  });
});

describe('parseFieldRules regex configuration', () => {
  it('rejects a missing patterns array', () => {
    expect(() =>
      parseFieldRules([fieldRule({ configuration: { strategy: 'regex', parser: 'text' } })]),
    ).toThrow('field_rules[0].configuration.patterns must be a non-empty array.');
  });

  it('rejects more than 20 patterns', () => {
    expect(() =>
      parseFieldRules([fieldRule({
        configuration: {
          ...regexConfiguration,
          patterns: Array.from({ length: 21 }, () => '(?P<value>\\d+)'),
        },
      })]),
    ).toThrow('field_rules[0].configuration.patterns must contain at most 20 items.');
  });

  it('rejects an empty pattern inside the list', () => {
    expect(() =>
      parseFieldRules([fieldRule({
        configuration: { ...regexConfiguration, patterns: [' '] },
      })]),
    ).toThrow('field_rules[0].configuration.patterns[0] must be a non-empty string.');
  });

  it('rejects an unsupported parser', () => {
    expect(() =>
      parseFieldRules([fieldRule({
        configuration: { ...regexConfiguration, parser: 'magic' },
      })]),
    ).toThrow(
      'field_rules[0].configuration.parser must be one of text, decimal_br, date_numeric_br, date_month_name_pt_br.',
    );
  });

  it('rejects an unsupported normalization', () => {
    expect(() =>
      parseFieldRules([fieldRule({
        configuration: { ...regexConfiguration, normalization: 'magic' },
      })]),
    ).toThrow(
      'field_rules[0].configuration.normalization must be one of strip, remove_whitespace, ocr_day.',
    );
  });

  it('defaults the normalization to strip', () => {
    const withoutNormalization: Record<string, unknown> = { ...regexConfiguration };
    delete withoutNormalization.normalization;

    expect(
      parseFieldRules([fieldRule({ configuration: withoutNormalization })]),
    ).toEqual([fieldRule({ configuration: regexConfiguration })]);
  });

  it('rejects a fallback_field that is not payer or paid_amount', () => {
    expect(() =>
      parseFieldRules([fieldRule({
        configuration: { ...regexConfiguration, fallback_field: 'barcode' },
      })]),
    ).toThrow('field_rules[0].configuration.fallback_field must be null, payer or paid_amount.');
  });

  it('accepts the two allowed fallback fields', () => {
    expect(
      parseFieldRules([fieldRule({
        configuration: { ...regexConfiguration, fallback_field: 'paid_amount' },
      })]),
    ).toEqual([fieldRule({ configuration: { ...regexConfiguration, fallback_field: 'paid_amount' } })]);
  });
});

describe('parseFieldRules source configuration', () => {
  const source = {
    strategy: 'source' as const,
    identified_value: 'Itaú',
  };

  it('accepts a source rule without matches, extraction or mappings', () => {
    expect(parseFieldRules([fieldRule({ configuration: source })])).toEqual([
      fieldRule({
        configuration: {
          strategy: 'source',
          identified_value: 'Itaú',
          matches: [],
          extraction: null,
          mappings: [],
        },
      }),
    ]);
  });

  it('rejects an empty identified_value', () => {
    expect(() =>
      parseFieldRules([fieldRule({ configuration: { ...source, identified_value: ' ' } })]),
    ).toThrow('field_rules[0].configuration.identified_value must be a non-empty string.');
  });

  it('rejects an extraction that is not an object', () => {
    expect(() =>
      parseFieldRules([fieldRule({ configuration: { ...source, extraction: 'regex' } })]),
    ).toThrow('field_rules[0].configuration.extraction must be an object or null.');
  });

  it('parses an extraction through the regex rules', () => {
    expect(
      parseFieldRules([fieldRule({ configuration: { ...source, extraction: regexConfiguration } })]),
    ).toMatchObject([{
      configuration: { extraction: regexConfiguration },
    }]);
  });

  it('rejects matches that is not an array', () => {
    expect(() =>
      parseFieldRules([fieldRule({ configuration: { ...source, matches: 'x' } })]),
    ).toThrow('field_rules[0].configuration.matches must be an array.');
  });

  it('rejects more than 20 mappings', () => {
    expect(() =>
      parseFieldRules([fieldRule({
        configuration: {
          ...source,
          mappings: Array.from({ length: 21 }, () => ({ contains: 'a', value: 'b' })),
        },
      })]),
    ).toThrow('field_rules[0].configuration.mappings must contain at most 20 items.');
  });

  it('rejects a mapping that is not an object', () => {
    expect(() =>
      parseFieldRules([fieldRule({ configuration: { ...source, matches: ['x'] } })]),
    ).toThrow('field_rules[0].configuration.matches[0] must be an object.');
  });

  it('rejects a mapping without contains', () => {
    expect(() =>
      parseFieldRules([fieldRule({
        configuration: { ...source, matches: [{ value: 'b' }] },
      })]),
    ).toThrow('field_rules[0].configuration.matches[0].contains must be a non-empty string.');
  });

  it('rejects a mapping without value', () => {
    expect(() =>
      parseFieldRules([fieldRule({
        configuration: { ...source, mappings: [{ contains: 'a' }] },
      })]),
    ).toThrow('field_rules[0].configuration.mappings[0].value must be a non-empty string.');
  });
});

describe('requireInstitutionId', () => {
  it('returns the id', () => {
    expect(requireInstitutionId({ institution_id: 'institution-1' })).toBe('institution-1');
  });

  it.each([{}, { institution_id: '' }, { institution_id: 42 }])(
    'rejects a missing or invalid id (%p)',
    (body) => {
      expect(() => requireInstitutionId(body))
        .toThrow('institution_id must be a non-empty string.');
    },
  );
});

describe('requireIsActive', () => {
  it('returns the boolean', () => {
    expect(requireIsActive({ is_active: true })).toBe(true);
    expect(requireIsActive({ is_active: false })).toBe(false);
  });

  it('rejects a non-boolean', () => {
    expect(() => requireIsActive({ is_active: 'true' }))
      .toThrow(ServiceValidationError);
  });
});
