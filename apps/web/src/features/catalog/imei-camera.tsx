import { useEffect, useEffectEvent, useRef } from 'react';
import type { ImeiSelection } from '@myrophone/shared';
import { Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { runImeiCameraLoop } from './imei-scan';

export function ImeiCamera({
  onClose,
  onError,
  onInvalid,
  onScan,
}: {
  onClose: () => void;
  onError: (message: string) => void;
  onInvalid: () => void;
  onScan: (selection: ImeiSelection) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reportError = useEffectEvent(onError);
  const reportInvalid = useEffectEvent(onInvalid);
  const reportScan = useEffectEvent(onScan);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas) {
      reportError('Não foi possível preparar a câmera. Digite o IMEI no teclado.');
      return;
    }

    return runImeiCameraLoop({
      video,
      canvas,
      onError: reportError,
      onInvalid: reportInvalid,
      onScan: reportScan,
    });
  }, []);

  return (
    <div className="space-y-2 rounded-md border p-3">
      <video
        aria-label="Prévia da câmera para a etiqueta do aparelho"
        autoPlay
        className="bg-muted aspect-video w-full rounded-md object-contain"
        muted
        playsInline
        ref={videoRef}
      />
      <canvas aria-hidden className="hidden" ref={canvasRef} />
      <p className="text-muted-foreground text-sm">
        Aponte para a etiqueta da caixa. A leitura pode ser o código de barras ou os números impressos. A câmera continua aberta para o próximo aparelho.
      </p>
      <Button onClick={onClose} size="sm" type="button" variant="outline">
        <Camera />
        Fechar câmera
      </Button>
    </div>
  );
}
