import { type ChangeEvent, type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  formatBrlFromCents,
  type ImeiSelection,
  invalidImeiMessage,
  isImei,
} from '@myrophone/shared';
import { Camera, Plus, Trash2 } from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  catalogFailureText,
  type CatalogProduct,
  createReceiptRequest,
} from './api';
import { ImeiCamera } from './imei-camera';
import { catalogTabLabels, productKindLabel, todayInputValue } from './labels';
import {
  type CatalogModel,
  type CatalogVariation,
  groupCatalog,
  modelsByType,
  selectedVariation,
  variationText,
} from './product-model';

const dialogClassName =
  'max-h-[min(44rem,calc(100dvh-2rem))] w-[calc(100%-2rem)] min-w-0 overflow-x-hidden overflow-y-auto sm:max-w-lg';
const duplicateImeiMessage = 'Este IMEI foi informado mais de uma vez.';
const invalidScanMessage =
  'Nenhum IMEI válido nessa leitura. Nenhum aparelho foi adicionado.';

interface ReceiptLine {
  id: string;
  imei: string;
  ignoredImeis: readonly string[];
}

interface ScanNotice {
  tone: 'error' | 'info';
  text: string;
}

function emptyLine(): ReceiptLine {
  return {
    id: crypto.randomUUID(),
    imei: '',
    ignoredImeis: [],
  };
}

function commitLines(
  linesRef: { current: ReceiptLine[] },
  setLines: (lines: ReceiptLine[]) => void,
  next: readonly ReceiptLine[],
): void {
  const copy = [...next];
  linesRef.current = copy;
  setLines(copy);
}

function clearReceiptEntry(target: {
  linesRef: { current: ReceiptLine[] };
  setCameraOpen: (open: boolean) => void;
  setError: (error: string | null) => void;
  setLines: (lines: ReceiptLine[]) => void;
  setNotice: (notice: ScanNotice | null) => void;
  setQuantity: (quantity: string) => void;
  setUnitCostCents: (cents: number) => void;
}): void {
  commitLines(target.linesRef, target.setLines, [emptyLine()]);
  target.setQuantity('1');
  target.setUnitCostCents(0);
  target.setCameraOpen(false);
  target.setError(null);
  target.setNotice(null);
}

function resetReceiptForm(target: {
  linesRef: { current: ReceiptLine[] };
  setCameraOpen: (open: boolean) => void;
  setError: (error: string | null) => void;
  setLines: (lines: ReceiptLine[]) => void;
  setModelKey: (key: string) => void;
  setNotice: (notice: ScanNotice | null) => void;
  setQuantity: (quantity: string) => void;
  setReceivedAt: (value: string) => void;
  setUnitCostCents: (cents: number) => void;
  setVariationId: (id: string) => void;
}): void {
  target.setModelKey('');
  target.setVariationId('');
  target.setReceivedAt(todayInputValue());
  clearReceiptEntry(target);
}

function digitsOnly(value: string): string {
  return value.replace(/\D/g, '').slice(0, 15);
}

function modelOptionLabel(model: CatalogModel): string {
  return `${model.name} · ${model.brand}`;
}

function variationOptionLabel(variation: CatalogVariation): string {
  return `${variationText(variation)} · ${formatBrlFromCents(variation.product.salePriceCents)}`;
}

function canReceiveStock(product: CatalogProduct): boolean {
  return product.isActive && product.type !== 'SUBSCRIPTION';
}

function scanNotice(selection: ImeiSelection): ScanNotice {
  if (selection.ignored.length === 0) {
    return {
      tone: 'info',
      text: 'Aparelho adicionado. A câmera continua aberta para o próximo.',
    };
  }

  return {
    tone: 'info',
    text: `IMEI 1: ${selection.imei}. Deixado de lado: ${selection.ignored.join(', ')}.`,
  };
}

function applyScan(
  lines: readonly ReceiptLine[],
  selection: ImeiSelection,
): { lines: readonly ReceiptLine[]; notice: ScanNotice } {
  if (!isImei(selection.imei)) {
    return {
      lines,
      notice: { tone: 'error', text: invalidImeiMessage },
    };
  }

  if (lines.some((line) => line.imei === selection.imei)) {
    return {
      lines,
      notice: { tone: 'error', text: duplicateImeiMessage },
    };
  }

  const scanned = {
    imei: selection.imei,
    ignoredImeis: selection.ignored,
  };
  const blank = lines.find((line) => line.imei.length === 0);

  if (blank) {
    return {
      lines: lines.map((line) =>
        line.id === blank.id ? { ...line, ...scanned } : line,
      ),
      notice: scanNotice(selection),
    };
  }

  return {
    lines: [...lines, { ...emptyLine(), ...scanned }],
    notice: scanNotice(selection),
  };
}

function receiptError(input: {
  model: CatalogModel | null;
  product: CatalogProduct | null;
  receivedAt: string;
  lines: readonly ReceiptLine[];
  quantity: string;
}): string | null {
  if (!input.model) {
    return 'Escolha um produto do catálogo.';
  }

  if (!input.product) {
    return input.model.variations.length > 1
      ? 'Escolha a variação.'
      : 'Escolha um produto do catálogo.';
  }

  if (input.product.type === 'SUBSCRIPTION') {
    return 'Assinatura não entra no estoque.';
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.receivedAt)) {
    return 'Informe a data de chegada.';
  }

  if (input.product.type !== 'PHONE') {
    const quantity = Number(input.quantity);

    if (!Number.isInteger(quantity) || quantity < 1) {
      return 'Informe a quantidade.';
    }

    return null;
  }

  if (input.lines.length === 0) {
    return 'Adicione pelo menos um aparelho.';
  }

  const seen = new Set<string>();

  for (const line of input.lines) {
    if (!isImei(line.imei)) {
      return invalidImeiMessage;
    }

    if (seen.has(line.imei)) {
      return duplicateImeiMessage;
    }

    seen.add(line.imei);
  }

  return null;
}

function PhoneLines({
  lines,
  cameraOpen,
  notice,
  onImei,
  onAdd,
  onRemove,
  onToggleCamera,
  onCloseCamera,
  onCameraError,
  onScan,
  onScanInvalid,
}: {
  lines: readonly ReceiptLine[];
  cameraOpen: boolean;
  notice: ScanNotice | null;
  onImei: (id: string, imei: string) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onToggleCamera: () => void;
  onCloseCamera: () => void;
  onCameraError: (message: string) => void;
  onScan: (selection: ImeiSelection) => void;
  onScanInvalid: () => void;
}) {
  return (
    <div className="space-y-4">
      {cameraOpen ? (
        <ImeiCamera
          onClose={onCloseCamera}
          onError={onCameraError}
          onInvalid={onScanInvalid}
          onScan={onScan}
        />
      ) : null}
      {notice ? (
        <div aria-live="polite">
          {notice.tone === 'error' ? (
            <FieldError>{notice.text}</FieldError>
          ) : (
            <FieldDescription>{notice.text}</FieldDescription>
          )}
        </div>
      ) : null}
      {lines.map((line, index) => (
        <PhoneLine
          cameraOpen={cameraOpen}
          canRemove={lines.length > 1}
          index={index}
          key={line.id}
          line={line}
          onImei={onImei}
          onRemove={onRemove}
          onToggleCamera={onToggleCamera}
        />
      ))}
      <Button onClick={onAdd} type="button" variant="outline">
        <Plus />
        Outro aparelho
      </Button>
    </div>
  );
}

function PhoneLine({
  line,
  index,
  canRemove,
  cameraOpen,
  onImei,
  onRemove,
  onToggleCamera,
}: {
  line: ReceiptLine;
  index: number;
  canRemove: boolean;
  cameraOpen: boolean;
  onImei: (id: string, imei: string) => void;
  onRemove: (id: string) => void;
  onToggleCamera: () => void;
}) {
  const onImeiChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      onImei(line.id, digitsOnly(event.target.value));
    },
    [line.id, onImei],
  );
  const remove = useCallback(() => {
    onRemove(line.id);
  }, [line.id, onRemove]);

  const imeiRejected = line.imei.length === 15 && !isImei(line.imei);

  return (
    <div className="space-y-3 rounded-md border p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">Aparelho {index + 1}</p>
        {canRemove ? (
          <Button onClick={remove} size="sm" type="button" variant="ghost">
            <Trash2 />
            Remover
          </Button>
        ) : null}
      </div>
      <Field data-invalid={imeiRejected || undefined}>
        <FieldLabel htmlFor={`imei-${line.id}`}>IMEI</FieldLabel>
        <div className="flex min-w-0 items-center gap-2">
          <div className="min-w-0 flex-1">
            <IconInput
              aria-invalid={imeiRejected || undefined}
              autoComplete="off"
              icon="phone"
              id={`imei-${line.id}`}
              inputMode="numeric"
              maxLength={15}
              onChange={onImeiChange}
              value={line.imei}
            />
          </div>
          <Button
            aria-label="Ler IMEI com a câmera"
            aria-pressed={cameraOpen}
            className="shrink-0"
            onClick={onToggleCamera}
            type="button"
            variant="outline"
          >
            <Camera />
            Câmera
          </Button>
        </div>
        {imeiRejected ? <FieldError>{invalidImeiMessage}</FieldError> : null}
        {line.ignoredImeis.length > 0 ? (
          <FieldDescription>
            IMEI 1 escolhido. Deixado de lado: {line.ignoredImeis.join(', ')}.
          </FieldDescription>
        ) : null}
      </Field>
    </div>
  );
}

function ModelFields({
  models,
  modelKey,
  variationId,
  onModel,
  onVariation,
}: {
  models: readonly CatalogModel[];
  modelKey: string;
  variationId: string;
  onModel: (value: string) => void;
  onVariation: (value: string) => void;
}) {
  const model = models.find((item) => item.key === modelKey) ?? null;
  const sections = modelsByType(models);
  const single = model && model.variations.length === 1 ? model.variations[0] : null;

  return (
    <>
      <Field>
        <FieldLabel htmlFor="receipt-model">Modelo</FieldLabel>
        <Select onValueChange={onModel} value={modelKey}>
          <SelectTrigger className="w-full min-w-0" id="receipt-model">
            <SelectValue placeholder="Escolha o modelo…" />
          </SelectTrigger>
          <SelectContent>
            {sections.map((section) => (
              <SelectGroup key={section.type}>
                <SelectLabel>{catalogTabLabels[section.type]}</SelectLabel>
                {section.models.map((item) => (
                  <SelectItem key={item.key} value={item.key}>
                    {modelOptionLabel(item)}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
        {model ? (
          <FieldDescription>
            {productKindLabel(model.type, model.platform)}
          </FieldDescription>
        ) : null}
        {single ? (
          <FieldDescription>{variationOptionLabel(single)}</FieldDescription>
        ) : null}
        {models.length === 0 ? (
          <FieldDescription>
            Cadastre um produto ativo no catálogo antes de lançar a entrada.
          </FieldDescription>
        ) : null}
      </Field>
      {model && model.variations.length > 1 ? (
        <Field>
          <FieldLabel htmlFor="receipt-variation">Variação</FieldLabel>
          <Select onValueChange={onVariation} value={variationId}>
            <SelectTrigger className="w-full min-w-0" id="receipt-variation">
              <SelectValue placeholder="Escolha a variação…" />
            </SelectTrigger>
            <SelectContent>
              {model.variations.map((variation) => (
                <SelectItem key={variation.product.id} value={variation.product.id}>
                  {variationOptionLabel(variation)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      ) : null}
    </>
  );
}

function ReceiptEntryForm({
  activeCount,
  cameraOpen,
  error,
  lines,
  modelKey,
  models,
  notice,
  onAdd,
  onCameraError,
  onCloseCamera,
  onDate,
  onImei,
  onModel,
  onQuantity,
  onRemove,
  onScan,
  onScanInvalid,
  onSubmit,
  onToggleCamera,
  onVariation,
  pending,
  quantity,
  receivedAt,
  selected,
  unitCostCents,
  onUnitCost,
  variationId,
}: {
  activeCount: number;
  cameraOpen: boolean;
  error: string | null;
  lines: readonly ReceiptLine[];
  modelKey: string;
  models: readonly CatalogModel[];
  notice: ScanNotice | null;
  onAdd: () => void;
  onCameraError: (message: string) => void;
  onCloseCamera: () => void;
  onDate: (event: ChangeEvent<HTMLInputElement>) => void;
  onImei: (id: string, imei: string) => void;
  onModel: (value: string) => void;
  onQuantity: (event: ChangeEvent<HTMLInputElement>) => void;
  onRemove: (id: string) => void;
  onScan: (selection: ImeiSelection) => void;
  onScanInvalid: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onToggleCamera: () => void;
  onVariation: (value: string) => void;
  pending: boolean;
  quantity: string;
  receivedAt: string;
  selected: CatalogProduct | null;
  unitCostCents: number;
  onUnitCost: (cents: number) => void;
  variationId: string;
}) {
  return (
    <DialogContent className={dialogClassName}>
      <DialogHeader>
        <DialogTitle>Lançar entrada</DialogTitle>
        <DialogDescription>
          No aparelho, escolha o modelo e a variação. O custo é informado uma vez e vale para todos os IMEIs desta entrada. Acessório, peça e outros entram por quantidade. Assinatura não entra aqui.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={onSubmit}>
        <FieldGroup>
          <ModelFields
            modelKey={modelKey}
            models={models}
            onModel={onModel}
            onVariation={onVariation}
            variationId={variationId}
          />
          <Field>
            <FieldLabel htmlFor="receipt-date">Data de chegada</FieldLabel>
            <Input
              autoComplete="off"
              id="receipt-date"
              name="receivedAt"
              onChange={onDate}
              type="date"
              value={receivedAt}
            />
          </Field>
          {selected?.type === 'PHONE' ? (
            <>
              <CurrencyInput
                id="receipt-cost"
                label="Custo unitário"
                onChange={onUnitCost}
                value={unitCostCents}
              />
              <PhoneLines
                cameraOpen={cameraOpen}
                lines={lines}
                notice={notice}
                onAdd={onAdd}
                onCameraError={onCameraError}
                onCloseCamera={onCloseCamera}
                onImei={onImei}
                onRemove={onRemove}
                onScan={onScan}
                onScanInvalid={onScanInvalid}
                onToggleCamera={onToggleCamera}
              />
            </>
          ) : null}
          {selected && selected.type !== 'PHONE' && selected.type !== 'SUBSCRIPTION' ? (
            <>
              <Field>
                <FieldLabel htmlFor="receipt-quantity">Quantidade</FieldLabel>
                <Input
                  autoComplete="off"
                  id="receipt-quantity"
                  inputMode="numeric"
                  name="quantity"
                  onChange={onQuantity}
                  value={quantity}
                />
              </Field>
              <CurrencyInput
                id="receipt-cost"
                label="Custo unitário"
                onChange={onUnitCost}
                value={unitCostCents}
              />
            </>
          ) : null}
          {error ? <FieldError>{error}</FieldError> : null}
          <Button disabled={pending || activeCount === 0} type="submit">
            <Plus />
            {pending ? 'Aguarde…' : 'Lançar entrada'}
          </Button>
        </FieldGroup>
      </form>
    </DialogContent>
  );
}

export function ReceiptDialog({
  products,
  onSaved,
}: {
  products: readonly CatalogProduct[];
  onSaved: () => void;
}) {
  const activeProducts = products.filter(canReceiveStock);
  const models = groupCatalog(activeProducts);
  const [open, setOpen] = useState(false);
  const [modelKey, setModelKey] = useState('');
  const [variationId, setVariationId] = useState('');
  const [receivedAt, setReceivedAt] = useState(todayInputValue);
  const [lines, setLines] = useState<ReceiptLine[]>(() => [emptyLine()]);
  const [quantity, setQuantity] = useState('1');
  const [unitCostCents, setUnitCostCents] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [notice, setNotice] = useState<ScanNotice | null>(null);
  const linesRef = useRef(lines);
  const model = models.find((item) => item.key === modelKey) ?? null;
  const selected = selectedVariation(model, variationId);

  useEffect(() => {
    linesRef.current = lines;
  }, [lines]);

  const onOpenChange = useCallback(
    (nextOpen: boolean) => {
      setOpen(nextOpen);

      if (!nextOpen) {
        resetReceiptForm({
          linesRef,
          setCameraOpen,
          setError,
          setLines,
          setModelKey,
          setNotice,
          setQuantity,
          setReceivedAt,
          setUnitCostCents,
          setVariationId,
        });
      }
    },
    [
      setCameraOpen,
      setError,
      setLines,
      setModelKey,
      setNotice,
      setOpen,
      setQuantity,
      setReceivedAt,
      setUnitCostCents,
      setVariationId,
    ],
  );
  const onModel = useCallback(
    (value: string) => {
      setModelKey(value);
      setVariationId('');
      clearReceiptEntry({
        linesRef,
        setCameraOpen,
        setError,
        setLines,
        setNotice,
        setQuantity,
        setUnitCostCents,
      });
    },
    [
      setCameraOpen,
      setError,
      setLines,
      setModelKey,
      setNotice,
      setQuantity,
      setUnitCostCents,
      setVariationId,
    ],
  );
  const onVariation = useCallback(
    (value: string) => {
      setVariationId(value);
      clearReceiptEntry({
        linesRef,
        setCameraOpen,
        setError,
        setLines,
        setNotice,
        setQuantity,
        setUnitCostCents,
      });
    },
    [
      setCameraOpen,
      setError,
      setLines,
      setNotice,
      setQuantity,
      setUnitCostCents,
      setVariationId,
    ],
  );
  const onDate = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setReceivedAt(event.target.value);
  }, [setReceivedAt]);
  const onQuantity = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setQuantity(event.target.value.replace(/\D/g, '').slice(0, 6));
  }, [setQuantity]);
  const onImei = useCallback((id: string, imei: string) => {
    setNotice(null);
    commitLines(
      linesRef,
      setLines,
      linesRef.current.map((line) =>
        line.id === id ? { ...line, imei, ignoredImeis: [] } : line,
      ),
    );
  }, [setLines, setNotice]);
  const onAdd = useCallback(() => {
    commitLines(linesRef, setLines, [...linesRef.current, emptyLine()]);
  }, [setLines]);
  const onRemove = useCallback((id: string) => {
    commitLines(
      linesRef,
      setLines,
      linesRef.current.filter((line) => line.id !== id),
    );
  }, [setLines]);
  const toggleCamera = useCallback(() => {
    setNotice(null);
    setCameraOpen((current) => !current);
  }, [setCameraOpen, setNotice]);
  const closeCamera = useCallback(() => {
    setCameraOpen(false);
  }, [setCameraOpen]);
  const onCameraError = useCallback((message: string) => {
    setCameraOpen(false);
    setNotice({ tone: 'error', text: message });
  }, [setCameraOpen, setNotice]);
  const acceptScan = useCallback((selection: ImeiSelection) => {
    const result = applyScan(linesRef.current, selection);
    commitLines(linesRef, setLines, result.lines);
    setNotice(result.notice);
  }, [setLines, setNotice]);
  const rejectScan = useCallback(() => {
    setNotice({ tone: 'error', text: invalidScanMessage });
  }, [setNotice]);
  const onSubmit = useCallback((event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const active = products.filter(canReceiveStock);
    const currentModel =
      groupCatalog(active).find((item) => item.key === modelKey) ?? null;
    const current = selectedVariation(currentModel, variationId);
    const problem = receiptError({
      model: currentModel,
      product: current,
      receivedAt,
      lines,
      quantity,
    });

    if (problem || !current) {
      setError(problem ?? 'Escolha um produto do catálogo.');
      return;
    }

    setPending(true);
    setError(null);
    const body =
      current.type === 'PHONE'
        ? {
            productId: current.id,
            receivedAt,
            units: lines.map((line) => ({
              imei: line.imei,
              unitCostCents,
            })),
          }
        : {
            productId: current.id,
            receivedAt,
            quantity: Number(quantity),
            unitCostCents,
          };

    void createReceiptRequest(body)
      .then(() => {
        resetReceiptForm({
          linesRef,
          setCameraOpen,
          setError,
          setLines,
          setModelKey,
          setNotice,
          setQuantity,
          setReceivedAt,
          setUnitCostCents,
          setVariationId,
        });
        setOpen(false);
        onSaved();
      })
      .catch((reason: unknown) => {
        setError(catalogFailureText(reason));
      })
      .finally(() => {
        setPending(false);
      });
  }, [
    lines,
    modelKey,
    onSaved,
    products,
    quantity,
    receivedAt,
    setCameraOpen,
    setError,
    setLines,
    setModelKey,
    setNotice,
    setOpen,
    setPending,
    setQuantity,
    setReceivedAt,
    setUnitCostCents,
    setVariationId,
    unitCostCents,
    variationId,
  ]);

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogTrigger asChild>
        <Button className="shrink-0" type="button">
          <Plus />
          Lançar entrada
        </Button>
      </DialogTrigger>
      <ReceiptEntryForm
        activeCount={activeProducts.length}
        cameraOpen={cameraOpen}
        error={error}
        lines={lines}
        modelKey={modelKey}
        models={models}
        notice={notice}
        onAdd={onAdd}
        onCameraError={onCameraError}
        onCloseCamera={closeCamera}
        onDate={onDate}
        onImei={onImei}
        onModel={onModel}
        onQuantity={onQuantity}
        onRemove={onRemove}
        onScan={acceptScan}
        onScanInvalid={rejectScan}
        onSubmit={onSubmit}
        onToggleCamera={toggleCamera}
        onUnitCost={setUnitCostCents}
        onVariation={onVariation}
        pending={pending}
        quantity={quantity}
        receivedAt={receivedAt}
        selected={selected}
        unitCostCents={unitCostCents}
        variationId={variationId}
      />
    </Dialog>
  );
}
