import { Money } from '@fintech/shared';
import { Badge ,Icon ,Lang ,Text ,useUI } from '@fintech/ui';

import { pickSmartIconColor } from '@/src/shared/temp-colors';

import { CreditCardBrandLabels } from '../../enum';
import { CreditCard } from '../../schemas';

type CreditCardListProps = {
  items: Array<CreditCard>;
  onEdit: (item: CreditCard) => void;
  onDelete: (item: CreditCard) => void;
}

/** `OTHER` tem chave própria; as demais sempre têm rótulo em `CreditCardBrandLabels`. */
function brandLabel(brand: CreditCard['brand']): string {
  if (brand === 'OTHER') {
    return 'card.brand.other';
  }

  /* istanbul ignore next -- toda bandeira não-OTHER tem rótulo */
  return CreditCardBrandLabels[brand] || brand;
}

export default function CreditCardList({ items, onEdit, onDelete }: CreditCardListProps) {
  const { locale } = useUI();

  const formatMoney = (value?: number): string | undefined => {
    if (value === undefined) {
      return undefined;
    }

    const result = Money.tryCreate(value, { locale });
    return result.isFailure ? undefined : result.instance.formatted;
  };

  if (items.length === 0) {
    return (
      <div>
        <Text>card.list.empty</Text>
      </div>
    )
  }

  return (
    <ul className="space-y-3">
      {items.map((card) => {
        const limit = formatMoney(card.limit);

        return (
          <li
            key={card.id}
            className="flex items-center justify-between gap-4 rounded-xl border border-[color:var(--app-border,#e2e8f0)] bg-[color:var(--app-surface,#ffffff)] px-4 py-3 shadow-sm"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                style={{ backgroundColor: card.color ?? '#6366f1' }}
              >
                {card.icon ? (
                  <Icon icon={card.icon} className="size-4" style={{ backgroundColor: card.color ?? '#6366f1' }} />
                ) : (
                  <span
                    className="text-xs font-bold"
                    style={{ color: pickSmartIconColor(card.color ?? '#6366f1') }}
                  >
                    {card.name[0]?.toUpperCase()}
                  </span>
                )}
              </div>

              <div className="min-w-0">
                <p className="truncate font-medium text-[color:var(--app-text,#0f172a)]">
                  {card.name}
                  {card.lastFourDigits ? (
                    <span className="ml-2 text-sm text-[color:var(--app-text-muted,#64748b)]">•••• {card.lastFourDigits}</span>
                  ) : null}
                </p>

                <p className="truncate text-sm text-[color:var(--app-text-muted,#64748b)]">
                  {limit === undefined
                    ? <Lang langKey="card.summary_no_limit" />
                    : (
                      <Lang
                        langKey="card.summary"
                        values={{
                          limit,
                          closing_day: card.closingDay,
                          due_day: card.dueDay,
                        }}
                      />
                    )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Badge tone="neutral" variant="solid" size="lg">
                {brandLabel(card.brand)}
              </Badge>
              <Icon icon="edit" onClick={() => onEdit(card)} className="cursor-pointer transition-colors text-[color:var(--app-warning-strong,#92400e)] hover:bg-[color:var(--app-warning-soft,rgba(217,119,6,0.10))]" />
              <Icon icon="trash" onClick={() => onDelete(card)} className="cursor-pointer transition-colors text-[color:var(--app-negative-strong,#991b1b)] hover:bg-[color:var(--app-negative-soft,rgba(220,38,38,0.10))]" />
            </div>
          </li>
        );
      })}
    </ul>
  )
}