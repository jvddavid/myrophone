import {
  Headphones,
  Layers,
  Package,
  RectangleVertical,
  Repeat,
  Smartphone,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { CatalogIconKind } from './product-model';

const catalogIcons: Record<CatalogIconKind, LucideIcon> = {
  phone: Smartphone,
  case: RectangleVertical,
  film: Layers,
  audio: Headphones,
  part: Wrench,
  subscription: Repeat,
  other: Package,
};

export function ProductIcon({ kind }: { kind: CatalogIconKind }) {
  const Icon = catalogIcons[kind];

  return (
    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
      <Icon aria-hidden="true" className="size-4" />
    </div>
  );
}
