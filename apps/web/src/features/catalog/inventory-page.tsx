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
  catalogFailureText,
  emptyProductList,
  listInventoryRequest,
  listProductsRequest,
} from './api';
import { InventoryBoard } from './inventory-board';
import { ReceiptDialog } from './receipt-dialog';

const authenticatedRoute = getRouteApi('/_authenticated');

function inventoryQueryKey(tenantId: string | null) {
  return ['inventory', tenantId] as const;
}

function productQueryKey(tenantId: string | null) {
  return ['products', tenantId] as const;
}

function inventoryViewState(input: {
  canReceive: boolean;
  inventoryPending: boolean;
  productsPending: boolean;
  inventoryError: unknown;
  productsError: unknown;
}): { pending: boolean; failure: unknown } {
  return {
    pending:
      input.inventoryPending || (input.canReceive && input.productsPending),
    failure: input.inventoryError ?? input.productsError,
  };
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
  const canList = tenantId !== null && canReadInventory(auth.permissions);
  const canReceive = canManageInventory(auth.permissions);
  const queryClient = useQueryClient();
  const inventoryQuery = useQuery({
    queryKey: inventoryQueryKey(tenantId),
    queryFn: listInventoryRequest,
    enabled: canList,
  });
  const productsQuery = useQuery({
    queryKey: productQueryKey(tenantId),
    queryFn: listProductsRequest,
    enabled: canList && canReceive,
  });
  const onSaved = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: inventoryQueryKey(tenantId),
    });
  }, [queryClient, tenantId]);

  if (!canList) {
    return (
      <PermissionDenied
        description="Você não pode ver o estoque desta empresa."
        title="Sem permissão"
      />
    );
  }

  const view = inventoryViewState({
    canReceive,
    inventoryPending: inventoryQuery.isPending,
    productsPending: productsQuery.isPending,
    inventoryError: inventoryQuery.error,
    productsError: productsQuery.error,
  });
  const failure = view.failure;

  return (
    <Card className="min-w-0">
      <InventoryHeader
        canReceive={canReceive}
        onSaved={onSaved}
        products={productsQuery.data ?? emptyProductList}
      />
      <CardContent className="min-w-0">
        <InventoryBoard
          key={tenantId}
          failure={failure}
          failureText={failure ? catalogFailureText(failure) : null}
          pending={view.pending}
          snapshot={inventoryQuery.data}
        />
      </CardContent>
    </Card>
  );
}
