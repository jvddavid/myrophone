import { useCallback, useState } from 'react';
import { formatBrlFromCents } from '@myrophone/shared';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import type { InventorySnapshot, PhoneStockItem, StockBalanceItem } from './api';
import { ModelHeading } from './catalog-model-card';
import { formatStockDate } from './labels';
import {
  groupBalanceStock,
  groupPhoneStock,
  type StockModel,
  type StockVariation,
} from './product-model';

const stockColumnsClass =
  'grid max-w-xl grid-cols-[minmax(0,1fr)_8rem_6rem] items-baseline gap-x-4';

type InventoryTab = 'phones' | 'balances';

function isInventoryTab(value: string): value is InventoryTab {
  return value === 'phones' || value === 'balances';
}

function ShelfSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only">Carregando…</span>
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

function ShelfEmpty({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

function VariationSpec({
  headline,
  detail,
}: {
  headline: string;
  detail: string | null;
}) {
  return (
    <div className="min-w-0">
      <p className="text-sm text-foreground">{headline}</p>
      {detail ? <p className="text-sm text-muted-foreground">{detail}</p> : null}
    </div>
  );
}

function ColumnHead({
  primary,
  middle,
  end,
}: {
  primary: string;
  middle: string;
  end: string;
}) {
  return (
    <div className={cn(stockColumnsClass, 'text-xs text-muted-foreground')}>
      <span>{primary}</span>
      <span className="text-end">{middle}</span>
      <span className="text-end">{end}</span>
    </div>
  );
}

function PhoneLines({ lines }: { lines: readonly PhoneStockItem[] }) {
  return (
    <div className="mt-2">
      <ColumnHead end="Chegada" middle="Custo" primary="IMEI" />
      <ul className="list-none divide-y divide-border">
        {lines.map((phone) => (
          <li
            className={cn(stockColumnsClass, 'py-2 text-sm')}
            key={phone.id}
          >
            <span className="min-w-0 font-mono text-foreground" translate="no">
              {phone.imei}
            </span>
            <span className="text-end whitespace-nowrap tabular-nums text-foreground">
              {formatBrlFromCents(phone.unitCostCents)}
            </span>
            <span className="text-end whitespace-nowrap tabular-nums text-muted-foreground">
              {formatStockDate(phone.arrivedAt)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BalanceLines({ lines }: { lines: readonly StockBalanceItem[] }) {
  return (
    <div className="mt-2">
      <ColumnHead end="Chegada" middle="Custo unitário" primary="Saldo" />
      <ul className="list-none divide-y divide-border">
        {lines.map((balance) => (
          <li
            className={cn(stockColumnsClass, 'py-2 text-sm')}
            key={balance.id}
          >
            <span className="tabular-nums text-foreground">
              {balance.quantityRemaining} de {balance.quantityReceived}
            </span>
            <span className="text-end whitespace-nowrap tabular-nums text-foreground">
              {formatBrlFromCents(balance.unitCostCents)}
            </span>
            <span className="text-end whitespace-nowrap tabular-nums text-muted-foreground">
              {formatStockDate(balance.receivedAt)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StockVariationBlock({
  variation,
  kind,
}: {
  variation: StockVariation<PhoneStockItem> | StockVariation<StockBalanceItem>;
  kind: InventoryTab;
}) {
  return (
    <div className="min-w-0">
      <VariationSpec detail={variation.detail} headline={variation.headline} />
      {kind === 'phones' ? (
        <PhoneLines lines={variation.lines as readonly PhoneStockItem[]} />
      ) : (
        <BalanceLines lines={variation.lines as readonly StockBalanceItem[]} />
      )}
    </div>
  );
}

function StockModelBlock({
  model,
  kind,
}: {
  model: StockModel<PhoneStockItem> | StockModel<StockBalanceItem>;
  kind: InventoryTab;
}) {
  return (
    <section className="min-w-0">
      <ModelHeading
        brand={model.brand}
        iconKind={model.iconKind}
        name={model.name}
        platform={model.platform}
      />
      <div className="mt-4 flex flex-col gap-4">
        {model.variations.map((variation) => (
          <StockVariationBlock
            key={variation.key}
            kind={kind}
            variation={variation}
          />
        ))}
      </div>
    </section>
  );
}

function PhoneStockList({ phones }: { phones: readonly PhoneStockItem[] }) {
  const models = groupPhoneStock(phones);

  if (models.length === 0) {
    return (
      <ShelfEmpty
        description="Lance a entrada com o IMEI e o custo de cada unidade."
        title="Nenhum aparelho em estoque"
      />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {models.map((model) => (
        <StockModelBlock key={model.key} kind="phones" model={model} />
      ))}
    </div>
  );
}

function BalanceStockList({
  balances,
}: {
  balances: readonly StockBalanceItem[];
}) {
  const models = groupBalanceStock(balances);

  if (models.length === 0) {
    return (
      <ShelfEmpty
        description="Acessório, peça e outros entram por quantidade e custo unitário."
        title="Nenhum saldo em estoque"
      />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {models.map((model) => (
        <StockModelBlock key={model.key} kind="balances" model={model} />
      ))}
    </div>
  );
}

function openedTab(snapshot: InventorySnapshot): InventoryTab {
  if (snapshot.phones.length > 0 || snapshot.balances.length === 0) {
    return 'phones';
  }

  return 'balances';
}

export function InventoryBoard({
  pending,
  failure,
  failureText,
  snapshot,
}: {
  pending: boolean;
  failure: unknown;
  failureText: string | null;
  snapshot: InventorySnapshot | undefined;
}) {
  const [tabOverride, setTabOverride] = useState<InventoryTab | null>(null);
  const onTab = useCallback((value: string) => {
    if (isInventoryTab(value)) {
      setTabOverride(value);
    }
  }, []);

  if (pending) {
    return <ShelfSkeleton />;
  }

  if (failure) {
    return (
      <p className="text-sm text-destructive" role="alert">
        {failureText}
      </p>
    );
  }

  if (!snapshot) {
    return null;
  }

  const tab = tabOverride ?? openedTab(snapshot);

  return (
    <Tabs onValueChange={onTab} value={tab}>
      <TabsList aria-label="Estoque" className="h-auto flex-wrap justify-start">
        <TabsTrigger className="min-h-8 gap-2" value="phones">
          Aparelhos
          <span className="tabular-nums text-muted-foreground">
            {snapshot.phones.length}
          </span>
        </TabsTrigger>
        <TabsTrigger className="min-h-8 gap-2" value="balances">
          Saldos
          <span className="tabular-nums text-muted-foreground">
            {snapshot.balances.length}
          </span>
        </TabsTrigger>
      </TabsList>
      <TabsContent className="mt-4" value="phones">
        <PhoneStockList phones={snapshot.phones} />
      </TabsContent>
      <TabsContent className="mt-4" value="balances">
        <BalanceStockList balances={snapshot.balances} />
      </TabsContent>
    </Tabs>
  );
}
