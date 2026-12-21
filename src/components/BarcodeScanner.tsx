import { useEffect, useRef, useState } from 'react'
import { BrowserMultiFormatReader, BarcodeFormat, type IScannerControls } from '@zxing/browser'
import { Camera, ScanBarcode, X } from 'lucide-react'

interface BarcodeScannerProps {
  open: boolean
  onClose: () => void
  onDetected: (code: string) => void
}

export default function BarcodeScanner({ open, onClose, onDetected }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const controlsRef = useRef<IScannerControls | null>(null)
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(true)
  const detectedRef = useRef(onDetected)
  useEffect(() => { detectedRef.current = onDetected }, [onDetected])

  useEffect(() => {
    if (!open) return
    let cancelled = false

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Камера недоступна. Введите штрихкод вручную.')
        setStarting(false)
        return
      }
      try {
        const reader = new BrowserMultiFormatReader()
        reader.possibleFormats = [
          BarcodeFormat.EAN_13,
          BarcodeFormat.EAN_8,
          BarcodeFormat.UPC_A,
          BarcodeFormat.UPC_E,
        ]
        const controls = await reader.decodeFromVideoDevice(undefined, videoRef.current ?? undefined, (result) => {
          if (!result || cancelled) return
          const text = result.getText()
          if (!text) return
          cancelled = true
          controlsRef.current?.stop()
          detectedRef.current(text)
        })
        if (cancelled) {
          controls.stop()
          return
        }
        controlsRef.current = controls
        setStarting(false)
      } catch (err) {
        if (cancelled) return
        const message = err instanceof Error ? err.message : ''
        setError(
          /permission|notallowed/i.test(message)
            ? 'Нет доступа к камере. Разрешите камеру в настройках Safari.'
            : 'Не удалось запустить камеру. Введите штрихкод вручную.',
        )
        setStarting(false)
      }
    }

    void start()
    return () => {
      cancelled = true
      controlsRef.current?.stop()
      controlsRef.current = null
    }
  }, [open])

  if (!open) return null

  return (
    <div className="scanner-overlay" role="dialog" aria-modal="true" aria-label="Сканер штрихкода">
      <div className="scanner-panel">
        <header className="scanner-head">
          <div>
            <span className="eyebrow">
              <ScanBarcode size={14} />
              Штрихкод
            </span>
            <h2>Наведите камеру на упаковку</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Закрыть сканер">
            <X size={20} />
          </button>
        </header>

        <div className="scanner-video-wrap">
          <video ref={videoRef} muted playsInline className="scanner-video" />
          <div className="scanner-frame" />
          {starting && (
            <div className="scanner-status">
              <Camera size={20} />
              Запускаем камеру…
            </div>
          )}
          {error && (
            <div className="scanner-status is-error">
              <Camera size={20} />
              {error}
            </div>
          )}
        </div>
        <p className="scanner-hint">EAN-13, EAN-8 и UPC. Если камера не работает — введите цифры вручную.</p>
      </div>
    </div>
  )
}
