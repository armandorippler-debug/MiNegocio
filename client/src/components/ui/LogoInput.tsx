import { useRef, useState } from 'react'
import { Upload, X } from 'lucide-react'
import { useI18n } from '../../contexts/I18nContext'

interface LogoInputProps {
  id: string
  name?: string
  label: string
  value?: string
  onChange?: (next: string) => void
  wide?: boolean
}

const MAX_BYTES = 1024 * 1024

export function LogoInput({ id, name, label, value: controlled, onChange, wide }: LogoInputProps) {
  const { t } = useI18n()
  const [internal, setInternal] = useState('')
  const [fileError, setFileError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const value = controlled !== undefined ? controlled : internal
  const setValue = (next: string) => {
    if (controlled === undefined) setInternal(next)
    onChange?.(next)
  }

  const isDataUrl = value.startsWith('data:image/')

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setFileError(null)
    if (!file.type.startsWith('image/') || file.size > MAX_BYTES) {
      setFileError(t('settings.logoFileError'))
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') setValue(reader.result)
    }
    reader.onerror = () => setFileError(t('settings.logoFileError'))
    reader.readAsDataURL(file)
  }

  return (
    <div className="ds-field">
      <label htmlFor={id}>{label}</label>
      <div className="ds-logo-row">
        {name && <input type="hidden" name={name} value={value} />}
        {isDataUrl ? (
          <div className="ds-logo-file-chip">
            <img
              src={value}
              alt={label}
              className={wide ? 'ds-logo-thumb wide' : 'ds-logo-thumb'}
            />
            <span>{t('settings.logoUploaded')}</span>
          </div>
        ) : (
          <input
            id={id}
            type="url"
            placeholder="https://..."
            value={value}
            onChange={(e) => {
              setFileError(null)
              setValue(e.target.value)
            }}
          />
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
          style={{ display: 'none' }}
          onChange={handleFile}
        />
        {value && (
          <button
            type="button"
            className="ds-icon"
            aria-label={t('common.close')}
            onClick={() => {
              setFileError(null)
              setValue('')
            }}
          >
            <X size={16} />
          </button>
        )}
        <button
          type="button"
          className="ds-btn quiet ds-logo-upload"
          onClick={() => fileRef.current?.click()}
        >
          <Upload size={15} />
          <span>{t('settings.uploadLogo')}</span>
        </button>
      </div>
      {value && !isDataUrl && (
        <img
          src={value}
          alt={label}
          className={wide ? 'ds-logo-thumb wide' : 'ds-logo-thumb'}
          style={{ marginTop: '0.35rem' }}
        />
      )}
      {fileError && <small role="alert">{fileError}</small>}
    </div>
  )
}
