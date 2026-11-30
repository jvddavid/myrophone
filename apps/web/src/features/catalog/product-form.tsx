import { type ChangeEvent, type FormEvent, useCallback, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CurrencyInput } from '@/components/ui/currency-input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { IconInput } from '@/components/ui/icon-input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  catalogFailureText,
  type CatalogProduct,
  createProductRequest,
  type ProductWriteBody,
  updateProductRequest,
} from './api';
import {
  type BillingInterval,
  type PhonePlatform,
  type ProductType,
  billingIntervalLabels,
  billingIntervals,
  platformLabels,
  productTypeLabels,
  productTypes,
} from './labels';

const dialogClassName =
  'max-h-[min(40rem,calc(100dvh-2rem))] w-[calc(100%-2rem)] min-w-0 overflow-x-hidden overflow-y-auto sm:max-w-lg';

interface ProductDraft {
  type: ProductType;
  platform: PhonePlatform | '';
  billingInterval: BillingInterval | '';
  brand: string;
  name: string;
  configuration: string;
  salePriceCents: number;
  isActive: boolean;
}

type DraftUpdate = (current: ProductDraft) => ProductDraft;

const emptyDraft: ProductDraft = {
  type: 'PHONE',
  platform: '',
  billingInterval: '',
  brand: '',
  name: '',
  configuration: '',
  salePriceCents: 0,
  isActive: true,
};

function isProductType(value: string): value is ProductType {
  return productTypes.some((type) => type === value);
}

function isPlatform(value: string): value is PhonePlatform {
  return value === 'ANDROID' || value === 'IPHONE';
}

function isBillingInterval(value: string): value is BillingInterval {
  return billingIntervals.some((interval) => interval === value);
}

function draftFromProduct(product: CatalogProduct): ProductDraft {
  return {
    type: product.type,
    platform: product.platform ?? '',
    billingInterval: product.billingInterval ?? '',
    brand: product.brand,
    name: product.name,
    configuration: product.configuration,
    salePriceCents: product.salePriceCents,
    isActive: product.isActive,
  };
}

function draftError(draft: ProductDraft): string | null {
  if (draft.brand.trim().length === 0) {
    return 'Informe a marca.';
  }

  if (draft.name.trim().length === 0) {
    return 'Informe o nome.';
  }

  if (draft.type !== 'SUBSCRIPTION' && draft.configuration.trim().length === 0) {
    return 'Informe a configuração.';
  }

  if (draft.type === 'PHONE' && !isPlatform(draft.platform)) {
    return 'Escolha a plataforma do aparelho.';
  }

  if (draft.type === 'SUBSCRIPTION' && !isBillingInterval(draft.billingInterval)) {
    return 'Escolha a forma da assinatura.';
  }

  return null;
}

function toBody(draft: ProductDraft): ProductWriteBody {
  return {
    type: draft.type,
    platform: draft.type === 'PHONE' && isPlatform(draft.platform) ? draft.platform : null,
    billingInterval:
      draft.type === 'SUBSCRIPTION' && isBillingInterval(draft.billingInterval)
        ? draft.billingInterval
        : null,
    brand: draft.brand.trim(),
    name: draft.name.trim(),
    configuration: draft.configuration.trim(),
    salePriceCents: draft.salePriceCents,
    isActive: draft.isActive,
  };
}

function ProductFields({
  idPrefix,
  draft,
  onChange,
  error,
}: {
  idPrefix: string;
  draft: ProductDraft;
  onChange: (update: DraftUpdate) => void;
  error: string | null;
}) {
  const onType = useCallback(
    (value: string) => {
      if (!isProductType(value)) {
        return;
      }

      onChange((current) => {
        if (value === 'PHONE') {
          return { ...current, type: value, billingInterval: '' };
        }

        if (value === 'SUBSCRIPTION') {
          return { ...current, type: value, platform: '' };
        }

        return { ...current, type: value, platform: '', billingInterval: '' };
      });
    },
    [onChange],
  );
  const onPlatform = useCallback(
    (value: string) => {
      if (!isPlatform(value)) {
        return;
      }

      onChange((current) => ({ ...current, platform: value }));
    },
    [onChange],
  );
  const onInterval = useCallback(
    (value: string) => {
      if (!isBillingInterval(value)) {
        return;
      }

      onChange((current) => ({ ...current, billingInterval: value }));
    },
    [onChange],
  );
  const onBrand = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value;
      onChange((current) => ({ ...current, brand: value }));
    },
    [onChange],
  );
  const onName = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value;
      onChange((current) => ({ ...current, name: value }));
    },
    [onChange],
  );
  const onConfiguration = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value;
      onChange((current) => ({ ...current, configuration: value }));
    },
    [onChange],
  );
  const onPrice = useCallback(
    (cents: number) => {
      onChange((current) => ({ ...current, salePriceCents: cents }));
    },
    [onChange],
  );
  const onActive = useCallback(
    (checked: boolean) => {
      onChange((current) => ({ ...current, isActive: checked }));
    },
    [onChange],
  );

  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-type`}>Tipo</FieldLabel>
        <Select onValueChange={onType} value={draft.type}>
          <SelectTrigger className="w-full min-w-0" id={`${idPrefix}-type`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {productTypes.map((type) => (
              <SelectItem key={type} value={type}>
                {productTypeLabels[type]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      {draft.type === 'PHONE' ? (
        <Field>
          <FieldLabel htmlFor={`${idPrefix}-platform`}>Plataforma</FieldLabel>
          <Select
            onValueChange={onPlatform}
            value={draft.platform === '' ? undefined : draft.platform}
          >
            <SelectTrigger className="w-full min-w-0" id={`${idPrefix}-platform`}>
              <SelectValue placeholder="Android ou iPhone" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ANDROID">{platformLabels.ANDROID}</SelectItem>
              <SelectItem value="IPHONE">{platformLabels.IPHONE}</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      ) : null}
      {draft.type === 'SUBSCRIPTION' ? (
        <Field>
          <FieldLabel htmlFor={`${idPrefix}-interval`}>Forma</FieldLabel>
          <Select
            onValueChange={onInterval}
            value={draft.billingInterval === '' ? undefined : draft.billingInterval}
          >
            <SelectTrigger className="w-full min-w-0" id={`${idPrefix}-interval`}>
              <SelectValue placeholder="Semanal, mensal ou anual" />
            </SelectTrigger>
            <SelectContent>
              {billingIntervals.map((interval) => (
                <SelectItem key={interval} value={interval}>
                  {billingIntervalLabels[interval]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldDescription>
            Semanal, a cada 14 dias, mensal ou anual. O preço vale para esse período.
          </FieldDescription>
        </Field>
      ) : null}
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-brand`}>Marca</FieldLabel>
        <IconInput
          icon="company"
          id={`${idPrefix}-brand`}
          onChange={onBrand}
          value={draft.brand}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-name`}>Nome</FieldLabel>
        <IconInput
          icon="phone"
          id={`${idPrefix}-name`}
          onChange={onName}
          value={draft.name}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-configuration`}>
          {draft.type === 'SUBSCRIPTION' ? 'Descrição' : 'Configuração'}
        </FieldLabel>
        <IconInput
          icon="description"
          id={`${idPrefix}-configuration`}
          onChange={onConfiguration}
          value={draft.configuration}
        />
        <FieldDescription>
          {draft.type === 'SUBSCRIPTION'
            ? 'Opcional. O que a assinatura cobre.'
            : 'Exemplos: 128 GB, capinha silicone preta para A17, bateria compatível com A17.'}
        </FieldDescription>
      </Field>
      <CurrencyInput
        id={`${idPrefix}-price`}
        label={draft.type === 'SUBSCRIPTION' ? 'Preço do período' : 'Preço de venda'}
        onChange={onPrice}
        value={draft.salePriceCents}
      />
      <Field orientation="horizontal">
        <Switch
          checked={draft.isActive}
          id={`${idPrefix}-active`}
          onCheckedChange={onActive}
        />
        <FieldLabel htmlFor={`${idPrefix}-active`}>Ativo</FieldLabel>
        <FieldDescription>
          {draft.type === 'SUBSCRIPTION'
            ? 'Inativo continua no catálogo.'
            : 'Inativo continua no catálogo e não aceita nova entrada.'}
        </FieldDescription>
      </Field>
      {error ? <FieldError>{error}</FieldError> : null}
    </FieldGroup>
  );
}

export function ProductCreateDialog({
  onSaved,
}: {
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onChange = useCallback((update: DraftUpdate) => {
    setDraft(update);
  }, []);
  const onOpenChange = useCallback((next: boolean) => {
    setOpen(next);

    if (!next) {
      setDraft(emptyDraft);
      setError(null);
    }
  }, []);
  const onSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const problem = draftError(draft);

      if (problem) {
        setError(problem);
        return;
      }

      setPending(true);
      setError(null);
      void createProductRequest(toBody(draft))
        .then(() => {
          setDraft(emptyDraft);
          setOpen(false);
          onSaved();
        })
        .catch((reason: unknown) => {
          setError(catalogFailureText(reason));
        })
        .finally(() => {
          setPending(false);
        });
    },
    [draft, onSaved],
  );

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogTrigger asChild>
        <Button className="shrink-0" type="button">
          <Plus />
          Novo produto
        </Button>
      </DialogTrigger>
      <DialogContent className={dialogClassName}>
        <DialogHeader>
          <DialogTitle>Novo produto</DialogTitle>
          <DialogDescription>
            {draft.type === 'SUBSCRIPTION'
              ? 'O preço vale para o período. Assinatura não entra no estoque.'
              : 'O preço de venda vale para todas as unidades desta configuração.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit}>
          <ProductFields
            draft={draft}
            error={error}
            idPrefix="product-create"
            onChange={onChange}
          />
          <Button className="mt-4" disabled={pending} type="submit">
            <Plus />
            {pending ? 'Aguarde…' : 'Cadastrar'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ProductEditDialog({
  product,
  onSaved,
}: {
  product: CatalogProduct;
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => draftFromProduct(product));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onChange = useCallback((update: DraftUpdate) => {
    setDraft(update);
  }, []);
  const onOpenChange = useCallback(
    (next: boolean) => {
      setOpen(next);
      setDraft(draftFromProduct(product));
      setError(null);
    },
    [product],
  );
  const onSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const problem = draftError(draft);

      if (problem) {
        setError(problem);
        return;
      }

      setPending(true);
      setError(null);
      void updateProductRequest(product.id, toBody(draft))
        .then(() => {
          setOpen(false);
          onSaved();
        })
        .catch((reason: unknown) => {
          setError(catalogFailureText(reason));
        })
        .finally(() => {
          setPending(false);
        });
    },
    [draft, onSaved, product.id],
  );

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogTrigger asChild>
        <Button size="sm" type="button" variant="outline">
          <Pencil />
          Editar
        </Button>
      </DialogTrigger>
      <DialogContent className={dialogClassName}>
        <DialogHeader>
          <DialogTitle>Editar produto</DialogTitle>
          <DialogDescription>
            Desative para tirar do recebimento sem apagar o histórico.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit}>
          <ProductFields
            draft={draft}
            error={error}
            idPrefix={`product-${product.id}`}
            onChange={onChange}
          />
          <Button className="mt-4" disabled={pending} type="submit">
            {pending ? 'Aguarde…' : 'Salvar'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
