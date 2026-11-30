import { getRouteApi } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { PermissionDenied } from '../access/permission-denied';
import { canManageInventory, canReadInventory } from '../access/navigation';
import {
  type CatalogProduct,
  emptyProductList,
  listReceivableProductsRequest,
} from './api';
import { InventoryBoard } from './inventory-board';
import { ReceiptDialog } from './receipt-dialog';

const authenticatedRoute = getRouteApi('/_authenticated');

function productQueryKey(tenantId: string | null) {
  return ['products', tenantId, 'receive'] as const;
}

function InventoryHeader({
  canReceive,
  products,
  onSaved,
}: {
  canReceive: boolean;
  products: readonly CatalogProduct[];
  onSaved: () => void;
}) {
  return (
    <CardHeader>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <CardTitle>Estoque</CardTitle>
          <CardDescription>
            O que chegou e ainda não foi vendido. O custo fica em cada entrada.
          </CardDescription>
        </div>
        {canReceive ? (
          <ReceiptDialog onSaved={onSaved} products={products} />
        ) : null}
      </div>
    </CardHeader>
  );
}

export function InventoryPage() {
  const { auth } = authenticatedRoute.useRouteContext();
  const tenantId = auth.tenant?.id ?? null;
  const canReceive = canManageInventory(auth.permissions);
  const canList = tenantId !== null && canReadInventory(auth.permissions);
  const queryClient = useQueryClient();
  const productsQuery = useQuery({
    queryKey: productQueryKey(tenantId),
    queryFn: ({ signal }) => listReceivableProductsRequest(signal),
    enabled: canList && canReceive,
  });
  const onSaved = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: ['inventory', tenantId],
    });
  }, [queryClient, tenantId]);

  if (!tenantId || !canReadInventory(auth.permissions)) {
    return (
      <PermissionDenied
        description="Você não pode ver o estoque desta empresa."
        title="Sem permissão"
      />
    );
  }

  return (
    <Card className="min-w-0">
      <InventoryHeader
        canReceive={canReceive && productsQuery.isSuccess}
        onSaved={onSaved}
        products={productsQuery.data ?? emptyProductList}
      />
      <CardContent className="min-w-0">
        <InventoryBoard key={tenantId} tenantId={tenantId} />
      </CardContent>
    </Card>
  );
}
