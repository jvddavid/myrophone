import { createFileRoute } from '@tanstack/react-router';
import { InventoryPage } from '../../features/catalog/inventory-page';

export const Route = createFileRoute('/_authenticated/estoque')({
  component: InventoryPage,
});
