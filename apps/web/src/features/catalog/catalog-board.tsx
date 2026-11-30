import { useCallback, useState } from 'react';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { CatalogProduct } from './api';
import { ModelCard } from './catalog-model-card';
import { catalogTabLabels, type PhonePlatform, type ProductType } from './labels';
import {
  catalogTabsFor,
  defaultPhonePlatform,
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
  emptyTitle,
  emptyDescription,
}: {
  models: readonly CatalogModel[];
  canManage: boolean;
  onSaved: () => void;
  emptyTitle: string;
  emptyDescription: string;
}) {
  if (models.length === 0) {
    return <ShelfEmpty description={emptyDescription} title={emptyTitle} />;
  }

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

function PhoneShelf({
  models,
  platform,
  onPlatform,
  canManage,
  onSaved,
}: {
  models: readonly CatalogModel[];
  platform: PhonePlatform;
  onPlatform: (value: string) => void;
  canManage: boolean;
  onSaved: () => void;
}) {
  const phones = models.filter((model) => model.type === 'PHONE');

  if (phones.length === 0) {
    return (
      <ShelfEmpty
        description={typeEmpty.PHONE.description}
        title={typeEmpty.PHONE.title}
      />
    );
  }

  const android = phones.filter((model) => model.platform === 'ANDROID');
  const iphone = phones.filter((model) => model.platform === 'IPHONE');
  const unscoped = phones.filter((model) => model.platform === null);

  return (
    <div className="flex flex-col gap-4">
      {unscoped.length > 0 ? (
        <ModelGrid
          canManage={canManage}
          emptyDescription={typeEmpty.PHONE.description}
          emptyTitle={typeEmpty.PHONE.title}
          models={unscoped}
          onSaved={onSaved}
        />
      ) : null}
      <Tabs onValueChange={onPlatform} value={platform}>
        <TabsList aria-label="Plataforma" className="h-auto flex-wrap justify-start">
          <TabsTrigger className="min-h-8 gap-2" value="ANDROID">
            Android
            <span className="tabular-nums text-muted-foreground">{android.length}</span>
          </TabsTrigger>
          <TabsTrigger className="min-h-8 gap-2" value="IPHONE">
            iPhone
            <span className="tabular-nums text-muted-foreground">{iphone.length}</span>
          </TabsTrigger>
        </TabsList>
        <TabsContent className="mt-4" value="ANDROID">
          <ModelGrid
            canManage={canManage}
            emptyDescription={platformEmpty.ANDROID.description}
            emptyTitle={platformEmpty.ANDROID.title}
            models={android}
            onSaved={onSaved}
          />
        </TabsContent>
        <TabsContent className="mt-4" value="IPHONE">
          <ModelGrid
            canManage={canManage}
            emptyDescription={platformEmpty.IPHONE.description}
            emptyTitle={platformEmpty.IPHONE.title}
            models={iphone}
            onSaved={onSaved}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function TypeShelf({
  type,
  models,
  canManage,
  onSaved,
}: {
  type: ProductType;
  models: readonly CatalogModel[];
  canManage: boolean;
  onSaved: () => void;
}) {
  const visible = models.filter((model) => model.type === type);
  const empty = typeEmpty[type];

  return (
    <ModelGrid
      canManage={canManage}
      emptyDescription={empty.description}
      emptyTitle={empty.title}
      models={visible}
      onSaved={onSaved}
    />
  );
}

function filledType(
  tabs: readonly ProductType[],
  products: readonly CatalogProduct[],
): ProductType {
  return (
    tabs.find((tab) => products.some((product) => product.type === tab)) ??
    'PHONE'
  );
}

export function CatalogBoard({
  pending,
  failure,
  products,
  canManage,
  onSaved,
  failureText,
}: {
  pending: boolean;
  failure: unknown;
  products: readonly CatalogProduct[];
  canManage: boolean;
  onSaved: () => void;
  failureText: string | null;
}) {
  const [typeOverride, setTypeOverride] = useState<ProductType | null>(null);
  const [platformOverride, setPlatformOverride] = useState<PhonePlatform | null>(
    null,
  );
  const onType = useCallback((value: string) => {
    if (isCatalogType(value)) {
      setTypeOverride(value);
    }
  }, []);
  const onPlatform = useCallback((value: string) => {
    if (isPhonePlatform(value)) {
      setPlatformOverride(value);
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

  if (products.length === 0) {
    return (
      <ShelfEmpty
        description="Cadastre o aparelho ou o acessório antes de lançar estoque."
        title="Nenhum produto"
      />
    );
  }

  const models = groupCatalog(products);
  const tabs = catalogTabsFor(products);
  const type =
    typeOverride && tabs.includes(typeOverride)
      ? typeOverride
      : filledType(tabs, products);
  const platform = platformOverride ?? defaultPhonePlatform(products);

  return (
    <Tabs onValueChange={onType} value={type}>
      <TabsList
        aria-label="Tipo de produto"
        className="h-auto flex-wrap justify-start"
      >
        {tabs.map((tab) => (
          <CatalogTabCount key={tab} models={models} tab={tab} />
        ))}
      </TabsList>
      {tabs.map((tab) => (
        <TabsContent className="mt-4" key={tab} value={tab}>
          {tab === 'PHONE' ? (
            <PhoneShelf
              canManage={canManage}
              models={models}
              onPlatform={onPlatform}
              onSaved={onSaved}
              platform={platform}
            />
          ) : (
            <TypeShelf
              canManage={canManage}
              models={models}
              onSaved={onSaved}
              type={tab}
            />
          )}
        </TabsContent>
      ))}
    </Tabs>
  );
}

function CatalogTabCount({
  tab,
  models,
}: {
  tab: ProductType;
  models: readonly CatalogModel[];
}) {
  const count = models.filter((model) => model.type === tab).length;

  return (
    <TabsTrigger className="min-h-8 gap-2" value={tab}>
      {catalogTabLabels[tab]}
      <span className="tabular-nums text-muted-foreground">{count}</span>
    </TabsTrigger>
  );
}
