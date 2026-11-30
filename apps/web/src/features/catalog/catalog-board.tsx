import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { type ChangeEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  type ProductListPage,
  catalogFailureText,
  listProductPageRequest,
} from './api';
import { ModelCard } from './catalog-model-card';
import { catalogTabLabels, type PhonePlatform, type ProductType, productTypes } from './labels';
import { ShelfPager, ShelfToolbar } from './shelf-controls';
import {
  allBrands,
  modelPageSize,
  shelfSearchDelayMs,
  shelfSpan,
  sortedBrands,
} from './shelf-page';
import {
  groupCatalog,
  isCatalogType,
  isPhonePlatform,
  type CatalogModel,
} from './product-model';

const typeEmpty: Record<ProductType, { title: string; description: string }> = {
  PHONE: {
    title: 'Nenhum aparelho',
    description: 'Cadastre o modelo com a configuração e o preço de venda.',
  },
  ACCESSORY: {
    title: 'Nenhum acessório',
    description: 'Capinha, película e fone entram aqui.',
  },
  PART: {
    title: 'Nenhuma peça',
    description: 'Tela, bateria e outras peças de reposição entram aqui.',
  },
  SUBSCRIPTION: {
    title: 'Nenhuma assinatura',
    description: 'Proteção, troca de película e suporte entram aqui, com a forma do período.',
  },
  OTHER: {
    title: 'Nenhum outro item',
    description: 'O que não é aparelho, acessório nem peça entra aqui.',
  },
};

const platformEmpty: Record<PhonePlatform, { title: string; description: string }> = {
  ANDROID: {
    title: 'Nenhum Android',
    description: 'Esta loja ainda não cadastrou aparelho Android.',
  },
  IPHONE: {
    title: 'Nenhum iPhone',
    description: 'Esta loja ainda não cadastrou iPhone.',
  },
};

const searchEmpty = {
  title: 'Nenhum modelo encontrado',
  description: 'Tente outra marca ou outro nome.',
};

const baseTabs = ['PHONE', 'ACCESSORY', 'PART', 'SUBSCRIPTION'] as const satisfies readonly ProductType[];

function ShelfSkeleton() {
  return (
    <div aria-busy="true" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <span className="sr-only">Carregando…</span>
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-40 w-full" />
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

function ModelGrid({
  models,
  canManage,
  onSaved,
}: {
  models: readonly CatalogModel[];
  canManage: boolean;
  onSaved: () => void;
}) {
  return (
    <ul className="grid list-none gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {models.map((model) => (
        <li className="min-w-0" key={model.key}>
          <ModelCard canManage={canManage} model={model} onSaved={onSaved} />
        </li>
      ))}
    </ul>
  );
}

function ModelPage({
  models,
  total,
  page,
  pageSize,
  canManage,
  onSaved,
  onPage,
}: {
  models: readonly CatalogModel[];
  total: number;
  page: number;
  pageSize: number;
  canManage: boolean;
  onSaved: () => void;
  onPage: (page: number) => void;
}) {
  const span = shelfSpan(page, pageSize, models.length);

  return (
    <div className="flex flex-col gap-4">
      <ShelfPager
        from={span.from}
        onPage={onPage}
        page={page}
        pageSize={pageSize}
        to={span.to}
        total={total}
      />
      <ModelGrid canManage={canManage} models={models} onSaved={onSaved} />
      <ShelfPager
        from={span.from}
        onPage={onPage}
        page={page}
        pageSize={pageSize}
        to={span.to}
        total={total}
      />
    </div>
  );
}

function tabsForCounts(counts: Record<ProductType, number>): ProductType[] {
  if (counts.OTHER > 0) {
    return [...baseTabs, 'OTHER'];
  }

  return [...baseTabs];
}

function firstTypeWithModels(
  counts: Record<ProductType, number>,
): ProductType | null {
  for (const type of productTypes) {
    if (counts[type] > 0) {
      return type;
    }
  }

  return null;
}

function shelfMatches(
  data: ProductListPage,
  type: ProductType,
  platform: PhonePlatform,
): boolean {
  if (data.type !== type) {
    return false;
  }

  if (type !== 'PHONE') {
    return data.platform === null;
  }

  return data.platform === platform;
}

function CatalogTabCount({
  tab,
  count,
}: {
  tab: ProductType;
  count: number;
}) {
  return (
    <TabsTrigger className="min-h-8 gap-2" value={tab}>
      {catalogTabLabels[tab]}
      <span className="tabular-nums text-muted-foreground">{count}</span>
    </TabsTrigger>
  );
}

function PhoneShelf({
  data,
  query,
  brand,
  platform,
  page,
  canManage,
  onSaved,
  onQuery,
  onBrand,
  onPlatform,
  onPage,
}: {
  data: ProductListPage;
  query: string;
  brand: string;
  platform: PhonePlatform;
  page: number;
  canManage: boolean;
  onSaved: () => void;
  onQuery: (event: ChangeEvent<HTMLInputElement>) => void;
  onBrand: (value: string) => void;
  onPlatform: (value: string) => void;
  onPage: (page: number) => void;
}) {
  const models = groupCatalog(data.items);
  const brands = sortedBrands(data.brands);
  const selectedBrand = brands.includes(brand) ? brand : allBrands;
  const known = data.platformCounts[platform];
  const empty = platformEmpty[platform];

  if (data.typeCounts.PHONE === 0) {
    return (
      <ShelfEmpty
        description={typeEmpty.PHONE.description}
        title={typeEmpty.PHONE.title}
      />
    );
  }

  let body = (
    <ModelPage
      canManage={canManage}
      models={models}
      onPage={onPage}
      onSaved={onSaved}
      page={page}
      pageSize={data.pageSize}
      total={data.total}
    />
  );

  if (known === 0) {
    body = <ShelfEmpty description={empty.description} title={empty.title} />;
  } else if (data.total === 0) {
    body = (
      <ShelfEmpty description={searchEmpty.description} title={searchEmpty.title} />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ShelfToolbar
        brand={selectedBrand}
        brands={brands}
        onBrand={onBrand}
        onQuery={onQuery}
        query={query}
        queryLabel="Buscar modelo"
      />
      <Tabs onValueChange={onPlatform} value={platform}>
        <TabsList aria-label="Plataforma" className="h-auto flex-wrap justify-start">
          <TabsTrigger className="min-h-8 gap-2" value="ANDROID">
            Android
            <span className="tabular-nums text-muted-foreground">
              {data.platformMatches.ANDROID}
            </span>
          </TabsTrigger>
          <TabsTrigger className="min-h-8 gap-2" value="IPHONE">
            iPhone
            <span className="tabular-nums text-muted-foreground">
              {data.platformMatches.IPHONE}
            </span>
          </TabsTrigger>
        </TabsList>
        <TabsContent className="mt-4" value={platform}>
          {body}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function TypeShelf({
  type,
  data,
  page,
  canManage,
  onSaved,
  onPage,
}: {
  type: ProductType;
  data: ProductListPage;
  page: number;
  canManage: boolean;
  onSaved: () => void;
  onPage: (page: number) => void;
}) {
  const models = groupCatalog(data.items);
  const empty = typeEmpty[type];

  if (models.length === 0) {
    return <ShelfEmpty description={empty.description} title={empty.title} />;
  }

  return (
    <ModelPage
      canManage={canManage}
      models={models}
      onPage={onPage}
      onSaved={onSaved}
      page={page}
      pageSize={data.pageSize}
      total={data.total}
    />
  );
}

type CatalogCursor = {
  type: ProductType;
  typeTouched: boolean;
  platform: PhonePlatform;
  platformTouched: boolean;
};

type ShelfGate = 'error' | 'ready' | 'skeleton';

function preferredPlatform(
  counts: Record<PhonePlatform, number>,
): PhonePlatform | null {
  if (counts.ANDROID > 0) {
    return 'ANDROID';
  }

  if (counts.IPHONE > 0) {
    return 'IPHONE';
  }

  return null;
}

function phoneShelfFilters(
  type: ProductType,
  platform: PhonePlatform,
  search: string,
  brand: string,
): { platform: PhonePlatform | null; query: string; brand: string } {
  if (type !== 'PHONE') {
    return { platform: null, query: '', brand: '' };
  }

  return {
    platform,
    query: search,
    brand: brand === allBrands ? '' : brand,
  };
}

function adjustCatalogCursor(
  data: ProductListPage | undefined,
  cursor: CatalogCursor,
  page: number,
  isPlaceholderData: boolean,
): { cursor: CatalogCursor; page: number } {
  let type = cursor.type;
  let platform = cursor.platform;
  let nextPage = page;

  if (data && !cursor.typeTouched && data.typeCounts[cursor.type] === 0) {
    const nextType = firstTypeWithModels(data.typeCounts);

    if (nextType && nextType !== cursor.type) {
      type = nextType;
      nextPage = 1;
    }
  }

  if (
    data &&
    !cursor.platformTouched &&
    cursor.type === 'PHONE' &&
    data.platformCounts[cursor.platform] === 0
  ) {
    const nextPlatform = preferredPlatform(data.platformCounts);

    if (nextPlatform && nextPlatform !== cursor.platform) {
      platform = nextPlatform;
      nextPage = 1;
    }
  }

  if (
    data &&
    !isPlaceholderData &&
    shelfMatches(data, cursor.type, cursor.platform) &&
    page > 1
  ) {
    const lastPage = Math.max(1, Math.ceil(data.total / data.pageSize));

    if (page > lastPage) {
      nextPage = lastPage;
    }
  }

  const nextCursor =
    type === cursor.type && platform === cursor.platform
      ? cursor
      : { ...cursor, type, platform };

  return { cursor: nextCursor, page: nextPage };
}

function catalogShelfGate(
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

function catalogModelTotal(counts: Record<ProductType, number>): number {
  return productTypes.reduce((sum, item) => sum + counts[item], 0);
}

function CatalogActiveShelf({
  activeType,
  listed,
  query,
  brand,
  platform,
  canManage,
  onSaved,
  onQuery,
  onBrand,
  onPlatform,
  onPage,
}: {
  activeType: ProductType;
  listed: ProductListPage | undefined;
  query: string;
  brand: string;
  platform: PhonePlatform;
  canManage: boolean;
  onSaved: () => void;
  onQuery: (event: ChangeEvent<HTMLInputElement>) => void;
  onBrand: (value: string) => void;
  onPlatform: (value: string) => void;
  onPage: (page: number) => void;
}) {
  if (!listed) {
    return <ShelfSkeleton />;
  }

  if (activeType === 'PHONE') {
    return (
      <PhoneShelf
        brand={brand}
        canManage={canManage}
        data={listed}
        onBrand={onBrand}
        onPage={onPage}
        onPlatform={onPlatform}
        onQuery={onQuery}
        onSaved={onSaved}
        page={listed.page}
        platform={platform}
        query={query}
      />
    );
  }

  return (
    <TypeShelf
      canManage={canManage}
      data={listed}
      onPage={onPage}
      onSaved={onSaved}
      page={listed.page}
      type={activeType}
    />
  );
}

function CatalogShelfTabs({
  data,
  type,
  platform,
  query,
  brand,
  canManage,
  onSaved,
  onQuery,
  onBrand,
  onPlatform,
  onPage,
  onType,
}: {
  data: ProductListPage;
  type: ProductType;
  platform: PhonePlatform;
  query: string;
  brand: string;
  canManage: boolean;
  onSaved: () => void;
  onQuery: (event: ChangeEvent<HTMLInputElement>) => void;
  onBrand: (value: string) => void;
  onPlatform: (value: string) => void;
  onPage: (page: number) => void;
  onType: (value: string) => void;
}) {
  if (catalogModelTotal(data.typeCounts) === 0) {
    return (
      <ShelfEmpty
        description="Cadastre o aparelho ou o acessório antes de lançar estoque."
        title="Nenhum produto"
      />
    );
  }

  const tabs = tabsForCounts(data.typeCounts);
  const activeType = tabs.includes(type) ? type : 'PHONE';
  const listed = shelfMatches(data, activeType, platform) ? data : undefined;

  return (
    <Tabs onValueChange={onType} value={activeType}>
      <TabsList
        aria-label="Tipo de produto"
        className="h-auto flex-wrap justify-start"
      >
        {tabs.map((tab) => (
          <CatalogTabCount count={data.typeCounts[tab]} key={tab} tab={tab} />
        ))}
      </TabsList>
      <TabsContent className="mt-4" value={activeType}>
        <CatalogActiveShelf
          activeType={activeType}
          brand={brand}
          canManage={canManage}
          listed={listed}
          onBrand={onBrand}
          onPage={onPage}
          onPlatform={onPlatform}
          onQuery={onQuery}
          onSaved={onSaved}
          platform={platform}
          query={query}
        />
      </TabsContent>
    </Tabs>
  );
}

function CatalogShelf({
  gate,
  error,
  data,
  type,
  platform,
  query,
  brand,
  canManage,
  onSaved,
  onQuery,
  onBrand,
  onPlatform,
  onPage,
  onType,
}: {
  gate: ShelfGate;
  error: unknown;
  data: ProductListPage | undefined;
  type: ProductType;
  platform: PhonePlatform;
  query: string;
  brand: string;
  canManage: boolean;
  onSaved: () => void;
  onQuery: (event: ChangeEvent<HTMLInputElement>) => void;
  onBrand: (value: string) => void;
  onPlatform: (value: string) => void;
  onPage: (page: number) => void;
  onType: (value: string) => void;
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
    <CatalogShelfTabs
      brand={brand}
      canManage={canManage}
      data={data}
      onBrand={onBrand}
      onPage={onPage}
      onPlatform={onPlatform}
      onQuery={onQuery}
      onSaved={onSaved}
      onType={onType}
      platform={platform}
      query={query}
      type={type}
    />
  );
}

function pickCatalogType(current: CatalogCursor, type: ProductType): CatalogCursor {
  if (current.type === type && current.typeTouched) {
    return current;
  }

  return { ...current, type, typeTouched: true };
}

function pickCatalogPlatform(
  current: CatalogCursor,
  platform: PhonePlatform,
): CatalogCursor {
  if (current.platform === platform && current.platformTouched) {
    return current;
  }

  return { ...current, platform, platformTouched: true };
}

export function CatalogBoard({
  tenantId,
  canManage,
  onSaved,
}: {
  tenantId: string;
  canManage: boolean;
  onSaved: () => void;
}) {
  const [cursor, setCursor] = useState<CatalogCursor>({
    type: 'PHONE',
    typeTouched: false,
    platform: 'ANDROID',
    platformTouched: false,
  });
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

  const filters = phoneShelfFilters(cursor.type, cursor.platform, search, brand);
  const productsQuery = useQuery({
    queryKey: [
      'products',
      tenantId,
      'shelf',
      cursor.type,
      filters.platform,
      page,
      filters.query,
      filters.brand,
    ],
    queryFn: ({ signal }) =>
      listProductPageRequest({
        page,
        pageSize: modelPageSize,
        type: cursor.type,
        platform: filters.platform,
        q: filters.query,
        brand: filters.brand,
        signal,
      }),
    placeholderData: keepPreviousData,
  });
  const data = productsQuery.data;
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
  const onType = useCallback(
    (value: string) => {
      if (!isCatalogType(value)) {
        return;
      }

      clearTimer();
      setCursor((current) => pickCatalogType(current, value));
      setPage(1);
      setQuery('');
      setSearch('');
      setBrand(allBrands);
    },
    [clearTimer],
  );
  const onPlatform = useCallback((value: string) => {
    if (!isPhonePlatform(value)) {
      return;
    }

    setCursor((current) => pickCatalogPlatform(current, value));
    setPage(1);
  }, []);
  const adjusted = adjustCatalogCursor(
    data,
    cursor,
    page,
    productsQuery.isPlaceholderData,
  );

  if (adjusted.cursor !== cursor) {
    setCursor(adjusted.cursor);
  }

  if (adjusted.page !== page) {
    setPage(adjusted.page);
  }

  return (
    <CatalogShelf
      brand={brand}
      canManage={canManage}
      data={data}
      error={productsQuery.error}
      gate={catalogShelfGate(
        productsQuery.isPending,
        productsQuery.isError,
        data !== undefined,
      )}
      onBrand={onBrand}
      onPage={onPage}
      onPlatform={onPlatform}
      onQuery={onQuery}
      onSaved={onSaved}
      onType={onType}
      platform={cursor.platform}
      query={query}
      type={cursor.type}
    />
  );
}
