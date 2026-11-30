import { type ChangeEvent, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { allBrands } from './shelf-page';

export function ShelfToolbar({
  query,
  queryLabel,
  brand,
  brands,
  onQuery,
  onBrand,
}: {
  query: string;
  queryLabel: string;
  brand: string;
  brands: readonly string[];
  onQuery: (event: ChangeEvent<HTMLInputElement>) => void;
  onBrand: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Input
        aria-label={queryLabel}
        autoComplete="off"
        className="sm:max-w-sm"
        onChange={onQuery}
        placeholder={queryLabel}
        type="search"
        value={query}
      />
      <Select onValueChange={onBrand} value={brand}>
        <SelectTrigger aria-label="Marca" className="w-full sm:w-56">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={allBrands}>Todas as marcas</SelectItem>
          {brands.map((item) => (
            <SelectItem key={item} value={item}>
              {item}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function pageChoices(pageCount: number): string[] {
  const values: string[] = [];

  for (let number = 1; number <= pageCount; number += 1) {
    values.push(String(number));
  }

  return values;
}

export function ShelfPager({
  from,
  to,
  total,
  page,
  pageSize,
  onPage,
}: {
  from: number;
  to: number;
  total: number;
  page: number;
  pageSize: number;
  onPage: (page: number) => void;
}) {
  const pageCount = pageSize > 0 ? Math.ceil(total / pageSize) : 1;
  const current = Math.min(Math.max(page, 1), Math.max(pageCount, 1));
  const onPrevious = useCallback(() => {
    onPage(current - 1);
  }, [current, onPage]);
  const onNext = useCallback(() => {
    onPage(current + 1);
  }, [current, onPage]);
  const onSelect = useCallback(
    (value: string) => {
      const next = Number(value);

      if (Number.isInteger(next) && next >= 1) {
        onPage(next);
      }
    },
    [onPage],
  );

  if (total === 0 || pageSize < 1) {
    return null;
  }

  const options = pageChoices(pageCount);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">
        {from}–{to} de {total}
      </p>
      {pageCount > 1 ? (
        <nav aria-label="Paginação" className="flex items-center gap-2">
          <Button
            aria-label="Página anterior"
            disabled={current <= 1}
            onClick={onPrevious}
            size="icon"
            type="button"
            variant="outline"
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Select onValueChange={onSelect} value={String(current)}>
            <SelectTrigger aria-label="Página" className="w-20">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {options.map((value) => (
                <SelectItem key={value} value={value}>
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            aria-label="Próxima página"
            disabled={current >= pageCount}
            onClick={onNext}
            size="icon"
            type="button"
            variant="outline"
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
