import { formatBrlFromCents } from '@myrophone/shared';
import { platformLabels, type PhonePlatform } from './labels';
import { ProductEditDialog } from './product-form';
import { ProductIcon } from './product-icon';
import type { CatalogIconKind, CatalogModel, CatalogVariation } from './product-model';

export function ModelHeading({
  name,
  brand,
  iconKind,
  platform,
}: {
  name: string;
  brand: string;
  iconKind: CatalogIconKind;
  platform: PhonePlatform | null;
}) {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <ProductIcon kind={iconKind} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2
            className="min-w-0 text-xl font-semibold leading-6 tracking-normal text-balance text-foreground"
            translate="no"
          >
            {name}
          </h2>
          <p className="text-sm text-muted-foreground" translate="no">
            {brand}
          </p>
        </div>
        {platform ? (
          <p className="mt-1 text-sm text-muted-foreground">
            {platformLabels[platform]}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function VariationRow({
  variation,
  canManage,
  onSaved,
}: {
  variation: CatalogVariation;
  canManage: boolean;
  onSaved: () => void;
}) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="text-sm text-foreground">{variation.headline}</p>
        {variation.detail ? (
          <p className="text-sm text-muted-foreground">{variation.detail}</p>
        ) : null}
        {variation.product.isActive ? null : (
          <p className="text-xs text-muted-foreground">Inativo</p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <p className="text-sm font-medium whitespace-nowrap tabular-nums text-foreground">
          {formatBrlFromCents(variation.product.salePriceCents)}
        </p>
        {canManage ? (
          <ProductEditDialog onSaved={onSaved} product={variation.product} />
        ) : null}
      </div>
    </li>
  );
}

export function ModelCard({
  model,
  canManage,
  onSaved,
}: {
  model: CatalogModel;
  canManage: boolean;
  onSaved: () => void;
}) {
  return (
    <article className="flex h-full min-w-0 flex-col rounded-xl border bg-background p-5">
      <ModelHeading
        brand={model.brand}
        iconKind={model.iconKind}
        name={model.name}
        platform={model.platform}
      />
      <ul className="mt-4 list-none divide-y divide-border">
        {model.variations.map((variation) => (
          <VariationRow
            canManage={canManage}
            key={variation.product.id}
            onSaved={onSaved}
            variation={variation}
          />
        ))}
      </ul>
    </article>
  );
}
