import { Elysia, t } from 'elysia';
import { AppError } from '../../../core/errors/app-error';
import { logger } from '../../../core/logger';
import { getRequestMeta } from '../../auth/request-meta';
import {
  type AuthContext,
  ensurePermission,
  requireAuthContext,
  requireTenantContext,
} from '../../auth/service';
import {
  createProduct,
  getProduct,
  listProducts,
  listStock,
  receiveStock,
  updateProduct,
} from '../service';

const productTypeSchema = t.Union([
  t.Literal('PHONE'),
  t.Literal('ACCESSORY'),
  t.Literal('PART'),
  t.Literal('SUBSCRIPTION'),
  t.Literal('OTHER'),
]);

const platformSchema = t.Union([
  t.Literal('ANDROID'),
  t.Literal('IPHONE'),
  t.Null(),
]);

const billingIntervalSchema = t.Union([
  t.Literal('WEEKLY'),
  t.Literal('BIWEEKLY'),
  t.Literal('MONTHLY'),
  t.Literal('YEARLY'),
  t.Null(),
]);

const centsSchema = t.Integer({ minimum: 0, maximum: 2_000_000_000 });

const createProductBodySchema = t.Object({
  type: productTypeSchema,
  platform: t.Optional(platformSchema),
  billingInterval: t.Optional(billingIntervalSchema),
  brand: t.String({ minLength: 1, maxLength: 80 }),
  name: t.String({ minLength: 1, maxLength: 120 }),
  configuration: t.Optional(t.String({ maxLength: 240 })),
  salePriceCents: centsSchema,
  isActive: t.Optional(t.Boolean()),
});

const updateProductBodySchema = t.Object({
  type: t.Optional(productTypeSchema),
  platform: t.Optional(platformSchema),
  billingInterval: t.Optional(billingIntervalSchema),
  brand: t.Optional(t.String({ minLength: 1, maxLength: 80 })),
  name: t.Optional(t.String({ minLength: 1, maxLength: 120 })),
  configuration: t.Optional(t.String({ maxLength: 240 })),
  salePriceCents: t.Optional(centsSchema),
  isActive: t.Optional(t.Boolean()),
});

const productParamsSchema = t.Object({
  productId: t.String({ minLength: 1 }),
});

const receiptBodySchema = t.Object({
  productId: t.String({ minLength: 1 }),
  receivedAt: t.String({ minLength: 10, maxLength: 40 }),
  quantity: t.Optional(t.Integer({ minimum: 1, maximum: 100_000 })),
  unitCostCents: t.Optional(centsSchema),
  units: t.Optional(
    t.Array(
      t.Object({
        imei: t.String({ minLength: 1, maxLength: 32 }),
        unitCostCents: centsSchema,
      }),
      { minItems: 1, maxItems: 200 },
    ),
  ),
});

const catalogReadKeys = [
  'products.read',
  'products.manage',
  'inventory.read',
  'inventory.manage',
] as const;

function toErrorResponse(
  error: unknown,
  status: (code: number, body: unknown) => unknown,
): unknown {
  if (error instanceof AppError) {
    return status(error.statusCode, {
      error: error.code,
      message: error.message,
      details: error.details,
    });
  }

  logger.error({ err: error }, 'Unexpected error in catalog routes');
  return status(500, {
    error: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected error happened.',
  });
}

function ensureAnyPermission(auth: AuthContext, keys: readonly string[]): void {
  const granted = new Set(auth.permissions);

  for (const key of keys) {
    if (granted.has(key)) {
      return;
    }
  }

  throw new AppError({
    statusCode: 403,
    code: 'FORBIDDEN',
    message: `Permission '${keys.join("' or '")}' is required.`,
  });
}

export const catalogRoutes = new Elysia()
  .get('/products', async ({ request, status }) => {
    try {
      const auth = requireTenantContext(await requireAuthContext(request));
      ensureAnyPermission(auth, catalogReadKeys);

      return {
        items: await listProducts(auth.tenant.id),
      };
    } catch (error) {
      return toErrorResponse(error, status);
    }
  })
  .post(
    '/products',
    async ({ body, request, status }) => {
      try {
        const auth = requireTenantContext(await requireAuthContext(request));
        ensurePermission(auth, 'products.manage');
        const product = await createProduct(
          {
            tenantId: auth.tenant.id,
            actorUserId: auth.user.id,
            body,
          },
          getRequestMeta(request),
        );

        return status(201, product);
      } catch (error) {
        return toErrorResponse(error, status);
      }
    },
    { body: createProductBodySchema },
  )
  .get(
    '/products/:productId',
    async ({ params, request, status }) => {
      try {
        const auth = requireTenantContext(await requireAuthContext(request));
        ensureAnyPermission(auth, catalogReadKeys);

        return await getProduct(auth.tenant.id, params.productId);
      } catch (error) {
        return toErrorResponse(error, status);
      }
    },
    { params: productParamsSchema },
  )
  .patch(
    '/products/:productId',
    async ({ params, body, request, status }) => {
      try {
        const auth = requireTenantContext(await requireAuthContext(request));
        ensurePermission(auth, 'products.manage');

        return await updateProduct(
          {
            tenantId: auth.tenant.id,
            actorUserId: auth.user.id,
            productId: params.productId,
            body,
          },
          getRequestMeta(request),
        );
      } catch (error) {
        return toErrorResponse(error, status);
      }
    },
    { params: productParamsSchema, body: updateProductBodySchema },
  )
  .get('/inventory', async ({ request, status }) => {
    try {
      const auth = requireTenantContext(await requireAuthContext(request));
      ensureAnyPermission(auth, ['inventory.read', 'inventory.manage']);

      return await listStock(auth.tenant.id);
    } catch (error) {
      return toErrorResponse(error, status);
    }
  })
  .post(
    '/inventory/receipts',
    async ({ body, request, status }) => {
      try {
        const auth = requireTenantContext(await requireAuthContext(request));
        ensurePermission(auth, 'inventory.manage');
        const receipt = await receiveStock(
          {
            tenantId: auth.tenant.id,
            actorUserId: auth.user.id,
            body,
          },
          getRequestMeta(request),
        );

        return status(201, receipt);
      } catch (error) {
        return toErrorResponse(error, status);
      }
    },
    { body: receiptBodySchema },
  );
