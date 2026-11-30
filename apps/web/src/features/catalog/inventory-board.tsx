import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { type ChangeEvent, useCallback, useEffect, useRef, useState } from 'react';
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
import {
  type BalanceInventoryPage,
  type InventoryPage,
  type PhoneInventoryPage,
  type PhoneStockItem,
  type StockBalanceItem,
  catalogFailureText,
  listInventoryPageRequest,
} from './api';
import { ModelHeading } from './catalog-model-card';
import { formatStockDate } from './labels';
import {
  groupBalanceStock,
  readPhoneSpec,
  type StockModel,
  type StockVariation,
  variationText,
} from './product-model';
import { ShelfPager, ShelfToolbar } from './shelf-controls';
import {
  allBrands,
  phonePageSize,
  shelfSearchDelayMs,
  shelfSpan,
  sortedBrands,
} from './shelf-page';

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
}: {
  variation: StockVariation<StockBalanceItem>;
}) {
  return (
    <div className="min-w-0">
      <VariationSpec detail={variation.detail} headline={variation.headline} />
      <BalanceLines lines={variation.lines} />
    </div>
  );
}

function StockModelBlock({ model }: { model: StockModel<StockBalanceItem> }) {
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
          <StockVariationBlock key={variation.key} variation={variation} />
        ))}
      </div>
    </section>
  );
}

const phoneRowClass =
  'grid gap-1 border-b border-border py-3 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_9.5rem_6.5rem_5.5rem] sm:items-baseline sm:gap-x-4';

function PhoneRow({ phone }: { phone: PhoneStockItem }) {
  const configuration = variationText(readPhoneSpec(phone.product.configuration));

  return (
    <li className={phoneRowClass}>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground" translate="no">
          {phone.product.name}
        </p>
        <p className="truncate text-sm text-muted-foreground" translate="no">
          {phone.product.brand}
        </p>
      </div>
      <p className="min-w-0 truncate text-sm text-foreground">{configuration}</p>
      <p className="font-mono text-sm text-foreground" translate="no">
        {phone.imei}
      </p>
      <p className="text-sm whitespace-nowrap tabular-nums text-foreground sm:text-end">
        {formatBrlFromCents(phone.unitCostCents)}
      </p>
      <p className="text-sm whitespace-nowrap tabular-nums text-muted-foreground sm:text-end">
        {formatStockDate(phone.arrivedAt)}
      </p>
    </li>
  );
}

function PhoneTable({ phones }: { phones: readonly PhoneStockItem[] }) {
  return (
    <div className="min-w-0">
      <div
        className={cn(
          phoneRowClass,
          'hidden border-b-0 py-0 text-xs text-muted-foreground sm:grid',
        )}
      >
        <span>Modelo</span>
        <span>Configuração</span>
        <span>IMEI</span>
        <span className="text-end">Custo</span>
        <span className="text-end">Chegada</span>
      </div>
      <ul className="list-none">
        {phones.map((phone) => (
          <PhoneRow key={phone.id} phone={phone} />
        ))}
      </ul>
    </div>
  );
}

function PhoneStockList({
  data,
  query,
  brand,
  onQuery,
  onBrand,
  onPage,
}: {
  data: PhoneInventoryPage;
  query: string;
  brand: string;
  onQuery: (event: ChangeEvent<HTMLInputElement>) => void;
  onBrand: (value: string) => void;
  onPage: (page: number) => void;
}) {
  if (data.phonesTotal === 0) {
    return (
      <ShelfEmpty
        description="Lance a entrada com o IMEI e o custo de cada unidade."
        title="Nenhum aparelho em estoque"
      />
    );
  }

  const brands = sortedBrands(data.brands);
  const selectedBrand = brands.includes(brand) ? brand : allBrands;
  const span = shelfSpan(data.page, data.pageSize, data.items.length);

  return (
    <div className="flex flex-col gap-4">
      <ShelfToolbar
        brand={selectedBrand}
        brands={brands}
        onBrand={onBrand}
        onQuery={onQuery}
        query={query}
        queryLabel="Buscar modelo ou IMEI"
      />
      {data.total === 0 ? (
        <ShelfEmpty
          description="Tente outro modelo, outra marca ou outro IMEI."
          title="Nenhum aparelho encontrado"
        />
      ) : (
        <>
          <ShelfPager
            from={span.from}
            onPage={onPage}
            page={data.page}
            pageSize={data.pageSize}
            to={span.to}
            total={data.total}
          />
          <PhoneTable phones={data.items} />
          <ShelfPager
            from={span.from}
            onPage={onPage}
            page={data.page}
            pageSize={data.pageSize}
            to={span.to}
            total={data.total}
          />
        </>
      )}
    </div>
  );
}

function BalanceStockList({
  data,
  onPage,
}: {
  data: BalanceInventoryPage;
  onPage: (page: number) => void;
}) {
  const models = groupBalanceStock(data.items);

  if (data.balancesTotal === 0) {
    return (
      <ShelfEmpty
        description="Acessório, peça e outros entram por quantidade e custo unitário."
        title="Nenhum saldo em estoque"
      />
    );
  }

  const span = shelfSpan(data.page, data.pageSize, data.items.length);

  return (
    <div className="flex flex-col gap-8">
      <ShelfPager
        from={span.from}
        onPage={onPage}
        page={data.page}
        pageSize={data.pageSize}
        to={span.to}
        total={data.total}
      />
      {models.map((model) => (
        <StockModelBlock key={model.key} model={model} />
      ))}
      <ShelfPager
        from={span.from}
        onPage={onPage}
        page={data.page}
        pageSize={data.pageSize}
        to={span.to}
        total={data.total}
      />
    </div>
  );
}

function matchingPage(
  page: InventoryPage | undefined,
  tab: InventoryTab,
): PhoneInventoryPage | BalanceInventoryPage | undefined {
  if (!page || page.kind !== tab) {
    return undefined;
  }

  return page;
}

function phoneInventoryFilters(
  tab: InventoryTab,
  search: string,
  brand: string,
): { query: string; brand: string } {
  if (tab !== 'phones') {
    return { query: '', brand: '' };
  }

  return {
    query: search,
    brand: brand === allBrands ? '' : brand,
  };
}

function adjustInventoryCursor(
  tabOverride: InventoryTab | null,
  data: InventoryPage | undefined,
  matched: PhoneInventoryPage | BalanceInventoryPage | undefined,
  page: number,
  isPlaceholderData: boolean,
): { tabOverride: InventoryTab | null; page: number } {
  let nextTab = tabOverride;
  let nextPage = page;

  if (
    tabOverride === null &&
    data &&
    data.phonesTotal === 0 &&
    data.balancesTotal > 0
  ) {
    nextTab = 'balances';
    nextPage = 1;
  }

  if (matched && !isPlaceholderData && page > 1) {
    const lastPage = Math.max(1, Math.ceil(matched.total / matched.pageSize));

    if (page > lastPage) {
      nextPage = lastPage;
    }
  }

  return { tabOverride: nextTab, page: nextPage };
}

type ShelfGate = 'error' | 'ready' | 'skeleton';

function inventoryShelfGate(
  isPending: boolean,
  isError: boolean,
  hasData: boolean,
): ShelfGate {
  if (isPending && !hasData) {
    return 'skeleton';
  }

  if (isError && !hasData) {
    return 'error';
  }

  if (!hasData) {
    return 'skeleton';
  }

  return 'ready';
}

function visibleInventoryPages(
  tab: InventoryTab,
  page: InventoryPage,
): {
  phonePage: PhoneInventoryPage | undefined;
  balancePage: BalanceInventoryPage | undefined;
} {
  const matched = matchingPage(page, tab);

  if (matched?.kind === 'phones') {
    return { phonePage: matched, balancePage: undefined };
  }

  if (matched?.kind === 'balances') {
    return { phonePage: undefined, balancePage: matched };
  }

  return { phonePage: undefined, balancePage: undefined };
}

function InventoryTabs({
  data,
  tab,
  query,
  brand,
  onQuery,
  onBrand,
  onPage,
  onTab,
}: {
  data: InventoryPage;
  tab: InventoryTab;
  query: string;
  brand: string;
  onQuery: (event: ChangeEvent<HTMLInputElement>) => void;
  onBrand: (value: string) => void;
  onPage: (page: number) => void;
  onTab: (value: string) => void;
}) {
  const pages = visibleInventoryPages(tab, data);

  return (
    <Tabs onValueChange={onTab} value={tab}>
      <TabsList aria-label="Estoque" className="h-auto flex-wrap justify-start">
        <TabsTrigger className="min-h-8 gap-2" value="phones">
          Aparelhos
          <span className="tabular-nums text-muted-foreground">
            {data.phonesTotal}
          </span>
        </TabsTrigger>
        <TabsTrigger className="min-h-8 gap-2" value="balances">
          Saldos
          <span className="tabular-nums text-muted-foreground">
            {data.balancesTotal}
          </span>
        </TabsTrigger>
      </TabsList>
      <TabsContent className="mt-4" value="phones">
        {pages.phonePage ? (
          <PhoneStockList
            brand={brand}
            data={pages.phonePage}
            onBrand={onBrand}
            onPage={onPage}
            onQuery={onQuery}
            query={query}
          />
        ) : (
          <ShelfSkeleton />
        )}
      </TabsContent>
      <TabsContent className="mt-4" value="balances">
        {pages.balancePage ? (
          <BalanceStockList data={pages.balancePage} onPage={onPage} />
        ) : (
          <ShelfSkeleton />
        )}
      </TabsContent>
    </Tabs>
  );
}

function InventoryShelf({
  gate,
  error,
  data,
  tab,
  query,
  brand,
  onQuery,
  onBrand,
  onPage,
  onTab,
}: {
  gate: ShelfGate;
  error: unknown;
  data: InventoryPage | undefined;
  tab: InventoryTab;
  query: string;
  brand: string;
  onQuery: (event: ChangeEvent<HTMLInputElement>) => void;
  onBrand: (value: string) => void;
  onPage: (page: number) => void;
  onTab: (value: string) => void;
}) {
  if (gate === 'error') {
    return (
      <p className="text-sm text-destructive" role="alert">
        {catalogFailureText(error)}
      </p>
    );
  }

  if (gate !== 'ready' || !data) {
    return <ShelfSkeleton />;
  }

  return (
    <InventoryTabs
      brand={brand}
      data={data}
      onBrand={onBrand}
      onPage={onPage}
      onQuery={onQuery}
      onTab={onTab}
      query={query}
      tab={tab}
    />
  );
}

export function InventoryBoard({ tenantId }: { tenantId: string }) {
  const [tabOverride, setTabOverride] = useState<InventoryTab | null>(null);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [brand, setBrand] = useState(allBrands);
  const [page, setPage] = useState(1);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const tab = tabOverride ?? 'phones';
  const filters = phoneInventoryFilters(tab, search, brand);
  const inventoryQuery = useQuery({
    queryKey: ['inventory', tenantId, tab, page, filters.query, filters.brand],
    queryFn: ({ signal }) =>
      listInventoryPageRequest({
        kind: tab,
        page,
        pageSize: phonePageSize,
        q: filters.query,
        brand: filters.brand,
        signal,
      }),
    placeholderData: keepPreviousData,
  });
  const onQuery = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const next = event.target.value;
      setQuery(next);
      setPage(1);
      clearTimer();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        setSearch(next);
      }, shelfSearchDelayMs);
    },
    [clearTimer],
  );
  const onBrand = useCallback((value: string) => {
    setBrand(value);
    setPage(1);
  }, []);
  const onPage = useCallback((next: number) => {
    setPage(next);
  }, []);
  const onTab = useCallback((value: string) => {
    if (!isInventoryTab(value)) {
      return;
    }

    setTabOverride(value);
    setPage(1);
  }, []);
  const data = inventoryQuery.data;
  const adjusted = adjustInventoryCursor(
    tabOverride,
    data,
    matchingPage(data, tab),
    page,
    inventoryQuery.isPlaceholderData,
  );

  if (adjusted.tabOverride !== tabOverride) {
    setTabOverride(adjusted.tabOverride);
  }

  if (adjusted.page !== page) {
    setPage(adjusted.page);
  }

  return (
    <InventoryShelf
      brand={brand}
      data={data}
      error={inventoryQuery.error}
      gate={inventoryShelfGate(
        inventoryQuery.isPending,
        inventoryQuery.isError,
        data !== undefined,
      )}
      onBrand={onBrand}
      onPage={onPage}
      onQuery={onQuery}
      onTab={onTab}
      query={query}
      tab={tab}
    />
  );
}
