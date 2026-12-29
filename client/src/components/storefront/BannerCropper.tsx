import { useRef, useState } from 'react'
import { Check, RotateCcw, X } from 'lucide-react'
import { useI18n } from '../../contexts/I18nContext'
import { Button } from '../ui/System'

interface BannerCropperProps {
  src: string
  onApply: (croppedDataUrl: string) => void
  onCancel: () => void
}

const TARGET_W = 1200
const TARGET_H = 400

export function BannerCropper({ src, onApply, onCancel }: BannerCropperProps) {
  const { t } = useI18n()
  const frameRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null)

  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [natural, setNatural] = useState({ w: 0, h: 0 })
  const [error, setError] = useState<string | null>(null)

  function clampOffset(nx: number, ny: number, z: number) {
    const frame = frameRef.current
    if (!frame || !natural.w || !natural.h) return { x: nx, y: ny }
    const fw = frame.clientWidth
    const fh = frame.clientHeight
    const baseScale = Math.max(fw / natural.w, fh / natural.h)
    const dw = natural.w * baseScale * z
    const dh = natural.h * baseScale * z
    const maxX = Math.max(0, (dw - fw) / 2)
    const maxY = Math.max(0, (dh - fh) / 2)
    return {
      x: Math.max(-maxX, Math.min(maxX, nx)),
      y: Math.max(-maxY, Math.min(maxY, ny)),
    }
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return
    const dx = e.clientX - dragRef.current.x
    const dy = e.clientY - dragRef.current.y
    setOffset(clampOffset(dragRef.current.ox + dx, dragRef.current.oy + dy, zoom))
  }

  function handlePointerUp() {
    dragRef.current = null
  }

  function handleApply() {
    const frame = frameRef.current
    const img = imgRef.current
    if (!frame || !img || !natural.w || !natural.h) return
    setError(null)
    try {
      const fw = frame.clientWidth
      const fh = frame.clientHeight
      const baseScale = Math.max(fw / natural.w, fh / natural.h)
      const dw = natural.w * baseScale * zoom
      const dh = natural.h * baseScale * zoom
      const ratioX = TARGET_W / fw
      const ratioY = TARGET_H / fh
      const drawW = dw * ratioX
      const drawH = dh * ratioY
      const drawX = (TARGET_W - drawW) / 2 + offset.x * ratioX
      const drawY = (TARGET_H - drawH) / 2 + offset.y * ratioY

      const canvas = document.createElement('canvas')
      canvas.width = TARGET_W
      canvas.height = TARGET_H
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.drawImage(img, drawX, drawY, drawW, drawH)
      const dataUrl = canvas.toDataURL('image/webp', 0.88)
      onApply(dataUrl)
    } catch {
      setError(t('settings.cropCorsError'))
    }
  }

  const frame = frameRef.current
  const baseScale =
    frame && natural.w && natural.h
      ? Math.max(frame.clientWidth / natural.w, frame.clientHeight / natural.h)
      : 1
  const renderedW = natural.w ? natural.w * baseScale * zoom : undefined
  const renderedH = natural.h ? natural.h * baseScale * zoom : undefined

  return (
    <div className="sf-cropper">
      <p className="ds-note">{t('settings.cropHint')}</p>
      <div
        ref={frameRef}
        className="sf-cropper-frame"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <img
          ref={imgRef}
          src={src}
          alt="Crop preview"
          crossOrigin={src.startsWith('data:') ? undefined : 'anonymous'}
          draggable={false}
          onLoad={(e) => {
            const el = e.currentTarget
            setNatural({ w: el.naturalWidth, h: el.naturalHeight })
            setOffset({ x: 0, y: 0 })
            setZoom(1)
          }}
          style={
            renderedW && renderedH
              ? {
                  width: `${renderedW}px`,
                  height: `${renderedH}px`,
                  transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                }
              : undefined
          }
        />
      </div>
      <div className="sf-cropper-controls">
        <label className="sf-cropper-zoom">
          <span>
            {t('settings.zoom')} ({zoom.toFixed(2)}x)
          </span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            onChange={(e) => {
              const nextZoom = Number(e.target.value)
              setZoom(nextZoom)
              setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom))
            }}
          />
        </label>
        <button
          type="button"
          className="ds-icon"
          title={t('settings.resetColor')}
          aria-label={t('settings.resetColor')}
          onClick={() => {
            setZoom(1)
            setOffset({ x: 0, y: 0 })
          }}
        >
          <RotateCcw size={15} />
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="ds-form-actions">
        <Button className="quiet" onClick={onCancel}>
          <X size={15} />
          {t('common.cancel')}
        </Button>
        <Button className="secondary" onClick={handleApply}>
          <Check size={15} />
          {t('settings.applyCrop')}
        </Button>
      </div>
    </div>
  )
}
