import { getRouteApi } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { PermissionDenied } from '../access/permission-denied';
import { canManageCatalog, canReadCatalog } from '../access/navigation';
import { CatalogBoard } from './catalog-board';
import { ProductCreateDialog } from './product-form';

const authenticatedRoute = getRouteApi('/_authenticated');

function productQueryKey(tenantId: string | null) {
  return ['products', tenantId] as const;
}

export function CatalogPage() {
  const { auth } = authenticatedRoute.useRouteContext();
  const tenantId = auth.tenant?.id ?? null;
  const canManage = canManageCatalog(auth.permissions);
  const queryClient = useQueryClient();
  const onSaved = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: productQueryKey(tenantId) });
  }, [queryClient, tenantId]);

  if (!tenantId || !canReadCatalog(auth.permissions)) {
    return (
      <PermissionDenied
        description="Você não pode ver o catálogo desta empresa."
        title="Sem permissão"
      />
    );
  }

  return (
    <Card className="min-w-0">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <CardTitle>Catálogo</CardTitle>
            <CardDescription>
              O que esta loja vende. Cada variação tem o próprio preço de venda.
            </CardDescription>
          </div>
          {canManage ? <ProductCreateDialog onSaved={onSaved} /> : null}
        </div>
      </CardHeader>
      <CardContent className="min-w-0">
        <CatalogBoard
          key={tenantId}
          canManage={canManage}
          onSaved={onSaved}
          tenantId={tenantId}
        />
      </CardContent>
    </Card>
  );
}
