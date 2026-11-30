import { chooseImei1, extractImeis, type ImeiSelection } from '@myrophone/shared';

const phoneBarcodeFormats = [
  'aztec',
  'codabar',
  'code_128',
  'code_39',
  'code_93',
  'data_matrix',
  'ean_13',
  'ean_8',
  'itf',
  'pdf417',
  'qr_code',
  'upc_a',
  'upc_e',
] as const;

const scanIntervalMs = 320;
const ocrIntervalMs = 1100;
const gatherMs = 650;
const quietFramesToRearm = 8;

interface DetectedBarcode {
  rawValue?: string;
}

interface BarcodeDetectorLike {
  detect: (source: CanvasImageSource) => Promise<DetectedBarcode[]>;
}

type BarcodeDetectorCtor = {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
  getSupportedFormats?: () => Promise<string[]>;
};

interface BarcodeReader {
  read: (canvas: HTMLCanvasElement) => Promise<string | null>;
}

interface OcrReader {
  recognize: (canvas: HTMLCanvasElement) => Promise<string>;
  terminate: () => Promise<void>;
}

function barcodeDetectorCtor(): BarcodeDetectorCtor | null {
  const candidate = (globalThis as { BarcodeDetector?: BarcodeDetectorCtor })
    .BarcodeDetector;

  return typeof candidate === 'function' ? candidate : null;
}

function stopMediaStream(stream: MediaStream | null): void {
  if (!stream) {
    return;
  }

  for (const track of stream.getTracks()) {
    track.stop();
  }
}

export function cameraErrorText(error: unknown): string {
  const name = error instanceof DOMException ? error.name : '';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'O navegador recusou o acesso à câmera. Digite o IMEI no teclado.';
  }

  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Nenhuma câmera foi encontrada neste aparelho. Digite o IMEI no teclado.';
  }

  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'A câmera está em uso ou indisponível. Digite o IMEI no teclado.';
  }

  if (name === 'OverconstrainedError') {
    return 'A câmera não atendeu ao pedido. Digite o IMEI no teclado.';
  }

  if (name === 'SecurityError') {
    return 'A câmera só abre em uma conexão segura. Digite o IMEI no teclado.';
  }

  return 'Não foi possível abrir a câmera. Digite o IMEI no teclado.';
}

function captureFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
): boolean {
  if (video.readyState < 2 || video.videoWidth === 0) {
    return false;
  }

  if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
  }

  const context = canvas.getContext('2d', { willReadFrequently: true });

  if (!context) {
    return false;
  }

  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return true;
}

async function createNativeReader(): Promise<BarcodeReader | null> {
  const Detector = barcodeDetectorCtor();

  if (!Detector) {
    return null;
  }

  try {
    const supportedFormats = new Set<string>(
      Detector.getSupportedFormats
        ? await Detector.getSupportedFormats()
        : phoneBarcodeFormats,
    );
    const formats = phoneBarcodeFormats.filter((format) =>
      supportedFormats.has(format),
    );

    if (!supportedFormats.has('code_128')) {
      return null;
    }

    const detector = new Detector({ formats: [...formats] });

    return {
      async read(canvas) {
        const codes = await detector.detect(canvas);
        const text = codes
          .map((code) => code.rawValue ?? '')
          .filter((value) => value.length > 0)
          .join('\n');

        return text.length > 0 ? text : null;
      },
    };
  } catch {
    return null;
  }
}

async function createZxingReader(): Promise<BarcodeReader> {
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] =
    await Promise.all([import('@zxing/browser'), import('@zxing/library')]);
  const hints = new Map();

  hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.CODE_128,
    BarcodeFormat.CODE_39,
    BarcodeFormat.CODE_93,
    BarcodeFormat.CODABAR,
    BarcodeFormat.DATA_MATRIX,
    BarcodeFormat.QR_CODE,
    BarcodeFormat.PDF_417,
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.ITF,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.AZTEC,
    BarcodeFormat.RSS_14,
    BarcodeFormat.RSS_EXPANDED,
  ]);
  hints.set(DecodeHintType.TRY_HARDER, true);
  const reader = new BrowserMultiFormatReader(hints);

  return {
    async read(canvas) {
      try {
        return reader.decodeFromCanvas(canvas).getText();
      } catch {
        return null;
      }
    },
  };
}

async function createBarcodeReader(): Promise<BarcodeReader> {
  const native = await createNativeReader();

  if (native) {
    return native;
  }

  try {
    return await createZxingReader();
  } catch {
    return {
      async read() {
        return null;
      },
    };
  }
}

async function loadOcrReader(): Promise<OcrReader> {
  const tesseract = await import('tesseract.js');
  const worker = await tesseract.createWorker('eng');

  await worker.setParameters({
    tessedit_char_whitelist: '0123456789 \n',
    user_defined_dpi: '300',
  });

  return {
    async recognize(canvas) {
      const result = await worker.recognize(canvas);
      return result.data.text;
    },
    async terminate() {
      await worker.terminate().catch(() => undefined);
    },
  };
}

export function runImeiCameraLoop({
  video,
  canvas,
  onError,
  onInvalid,
  onScan,
}: {
  video: HTMLVideoElement;
  canvas: HTMLCanvasElement;
  onError: (message: string) => void;
  onInvalid: () => void;
  onScan: (selection: ImeiSelection) => void;
}): () => void {
  let stopped = false;
  let stream: MediaStream | null = null;
  let timer = 0;
  let gatherTimer = 0;
  let scanning = false;
  let lastOcr = 0;
  let ocrBusy = false;
  let ocrFailed = false;
  let blocked = false;
  let quietFrames = 0;
  const pending = new Set<string>();
  let ocr: OcrReader | null = null;
  let ocrPromise: Promise<OcrReader | null> | null = null;
  const readerPromise = createBarcodeReader();

  function flushPending(): void {
    if (stopped) {
      return;
    }

    const selection = chooseImei1([...pending]);
    pending.clear();

    if (!selection) {
      return;
    }

    blocked = true;
    quietFrames = 0;
    onScan(selection);
  }

  function noteQuietFrame(): void {
    if (pending.size > 0) {
      return;
    }

    quietFrames += 1;

    if (quietFrames >= quietFramesToRearm) {
      blocked = false;
    }
  }

  function noteText(text: string | null): void {
    if (!text) {
      noteQuietFrame();
      return;
    }

    const found = extractImeis(text);

    if (found.length > 0) {
      quietFrames = 0;

      if (blocked) {
        return;
      }

      for (const imei of found) {
        pending.add(imei);
      }

      window.clearTimeout(gatherTimer);
      gatherTimer = window.setTimeout(flushPending, gatherMs);
      return;
    }

    if (pending.size > 0 || !/\d{8,}/.test(text)) {
      noteQuietFrame();
      return;
    }

    quietFrames = 0;

    if (blocked) {
      return;
    }

    blocked = true;
    onInvalid();
  }

  async function ensureOcr(): Promise<OcrReader | null> {
    if (ocr || ocrFailed) {
      return ocr;
    }

    if (!ocrPromise) {
      ocrPromise = loadOcrReader()
        .then((reader) => {
          if (stopped) {
            void reader.terminate();
            return null;
          }

          ocr = reader;
          return reader;
        })
        .catch(() => {
          ocrFailed = true;
          return null;
        });
    }

    return ocrPromise;
  }

  async function scanOnce(): Promise<void> {
    if (stopped || scanning || !captureFrame(video, canvas)) {
      return;
    }

    scanning = true;

    try {
      const reader = await readerPromise;

      if (stopped) {
        return;
      }

      const barcodeText = await reader.read(canvas);

      if (stopped) {
        return;
      }

      if (barcodeText && extractImeis(barcodeText).length > 0) {
        noteText(barcodeText);
        return;
      }

      const now = Date.now();

      if (ocrBusy || now - lastOcr < ocrIntervalMs) {
        if (!barcodeText) {
          noteText(null);
        }

        return;
      }

      ocrBusy = true;
      lastOcr = now;

      try {
        const readerOcr = await ensureOcr();

        if (stopped || !readerOcr) {
          noteText(barcodeText);
          return;
        }

        const ocrText = await readerOcr.recognize(canvas);

        if (stopped) {
          return;
        }

        noteText([barcodeText, ocrText].filter(Boolean).join('\n'));
      } catch {
        noteText(barcodeText);
      } finally {
        ocrBusy = false;
      }
    } finally {
      scanning = false;
    }
  }

  async function start(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      onError('Este navegador não abre a câmera daqui. Digite o IMEI no teclado.');
      return;
    }

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' } },
      });
    } catch (error) {
      if (!stopped) {
        onError(cameraErrorText(error));
      }

      return;
    }

    if (stopped) {
      stopMediaStream(stream);
      return;
    }

    video.srcObject = stream;

    try {
      await video.play();
    } catch (error) {
      if (!stopped) {
        onError(cameraErrorText(error));
      }

      return;
    }

    if (stopped) {
      return;
    }

    timer = window.setInterval(() => {
      void scanOnce();
    }, scanIntervalMs);
  }

  void start();

  return () => {
    stopped = true;
    window.clearInterval(timer);
    window.clearTimeout(gatherTimer);
    const current = video.srcObject;
    video.srcObject = null;

    if (current instanceof MediaStream) {
      stopMediaStream(current);
    }

    stopMediaStream(stream);
    void ocr?.terminate();
  };
}
