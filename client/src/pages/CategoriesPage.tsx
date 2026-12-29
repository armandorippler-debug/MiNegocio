import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronRight, Copy, Plus, Search, Sparkles, Tag, Upload, X } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { Badge, Button, Field, Thumb } from '../components/ui/System'
import { LogoInput } from '../components/ui/LogoInput'
import type { Category } from '../../../shared/types'

function slugify(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = []
  let cur = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        cur += '"'
        i++
      } else {
        quoted = !quoted
      }
    } else if (ch === delimiter && !quoted) {
      out.push(cur.trim())
      cur = ''
    } else {
      cur += ch
    }
  }
  out.push(cur.trim())
  return out
}

interface ParsedCategoryRow {
  tempId: string
  parentTempId: string | null
  namePt: string
  nameEs: string
  level: number
  slug?: string
  parentName?: string
}

function parseCategoryCsv(raw: string): ParsedCategoryRow[] {
  const lines = raw
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (!lines.length) return []

  const delimiter = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ','
  const firstCols = splitCsvLine(lines[0], delimiter).map((c) => c.toLowerCase())
  const hasHeader = firstCols.some((c) =>
    ['id', 'parent_id', 'nome_pt', 'nome_es', 'nivel', 'name', 'nome', 'nombre', 'slug'].includes(
      c,
    ),
  )

  const idIdx = hasHeader ? firstCols.findIndex((c) => c === 'id') : -1
  const parentIdIdx = hasHeader
    ? firstCols.findIndex((c) => ['parent_id', 'parentid'].includes(c))
    : -1
  const ptIdx = hasHeader
    ? firstCols.findIndex((c) => ['nome_pt', 'name_pt', 'nome'].includes(c))
    : -1
  const esIdx = hasHeader
    ? firstCols.findIndex((c) => ['nome_es', 'name_es', 'nombre'].includes(c))
    : -1
  const nameIdx = hasHeader
    ? firstCols.findIndex((c) => ['name', 'categoria', 'category'].includes(c))
    : 0
  const levelIdx = hasHeader ? firstCols.findIndex((c) => ['nivel', 'level'].includes(c)) : -1
  const slugIdx = hasHeader ? firstCols.findIndex((c) => c === 'slug') : 1
  const parentNameIdx = hasHeader
    ? firstCols.findIndex((c) => ['parent', 'pai', 'padre', 'parentname'].includes(c))
    : 2

  const dataLines = hasHeader ? lines.slice(1) : lines
  const items: ParsedCategoryRow[] = []

  dataLines.forEach((line, index) => {
    const cols = splitCsvLine(line, delimiter)
    const pt = (ptIdx >= 0 ? cols[ptIdx] : cols[nameIdx])?.trim() || ''
    const es = (esIdx >= 0 ? cols[esIdx] : cols[nameIdx])?.trim() || ''
    const fallback = cols[0]?.trim() || ''
    const namePt = pt || es || (ptIdx < 0 && esIdx < 0 && nameIdx < 0 ? fallback : '')
    const nameEs = es || pt || namePt
    if (!namePt && !nameEs) return

    const tempId = (idIdx >= 0 ? cols[idIdx] : '')?.trim() || `row-${index + 1}`
    const parentTempId = (parentIdIdx >= 0 ? cols[parentIdIdx] : '')?.trim() || null
    const rawLevel = levelIdx >= 0 ? Number(cols[levelIdx]) : NaN
    const level = Number.isFinite(rawLevel) && rawLevel >= 1 ? rawLevel : parentTempId ? 2 : 1
    const slug = slugIdx >= 0 && slugIdx !== ptIdx && slugIdx !== esIdx ? cols[slugIdx]?.trim() : undefined
    const parentName =
      parentNameIdx >= 0 && parentNameIdx !== parentIdIdx ? cols[parentNameIdx]?.trim() : undefined

    items.push({
      tempId,
      parentTempId,
      namePt,
      nameEs,
      level,
      ...(slug ? { slug } : {}),
      ...(parentName ? { parentName } : {}),
    })
  })

  return items
}

function CategoryDetails({
  category,
  categories,
  canEdit,
  canDelete,
  onUpdated,
  onDeleted,
  onClose,
}: {
  category: Category
  categories: Category[]
  canEdit: boolean
  canDelete: boolean
  onUpdated: (c: Category) => void
  onDeleted: (id: string) => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const [namePt, setNamePt] = useState(category.translations?.['pt-BR']?.name || category.name)
  const [nameEs, setNameEs] = useState(category.translations?.es?.name || category.name)
  const [slug, setSlug] = useState(category.slug)
  const [parentId, setParentId] = useState(category.parentId ?? '')
  const [image, setImage] = useState(category.image ?? '')
  const [active, setActive] = useState(category.active ?? true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const mainCategories = categories.filter((c) => !c.parentId && c.id !== category.id)
  const isDirty =
    namePt !== (category.translations?.['pt-BR']?.name || category.name) ||
    nameEs !== (category.translations?.es?.name || category.name) ||
    slug !== category.slug ||
    parentId !== (category.parentId ?? '') ||
    (image.trim() || '') !== (category.image ?? '') ||
    active !== (category.active ?? true)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const updated = await api.categories.update(category.id, {
        name: nameEs.trim() || namePt.trim(),
        slug: slug.trim() || slugify(nameEs || namePt),
        parentId: parentId || null,
        image: image.trim() || null,
        active,
        translations: {
          'pt-BR': { name: namePt.trim() || nameEs.trim() },
          es: { name: nameEs.trim() || namePt.trim() },
        },
      })
      onUpdated(updated)
      onClose()
    } catch {
      setError(t('categories.saveError'))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await api.categories.delete(category.id)
      onDeleted(category.id)
      onClose()
    } catch {
      setError(t('categories.deleteBlocked'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ds-form">
      <div className="ds-page-head">
        <h3>{category.name}</h3>
        <Badge status={active ? 'active' : 'pending'} />
      </div>
      {canEdit ? (
        <form className="ds-form" onSubmit={save}>
          <div className="ds-form-grid">
            <Field
              id={`cat-pt-${category.id}`}
              label={t('categories.namePt')}
              value={namePt}
              onChange={(e) => setNamePt(e.target.value)}
              required
            />
            <Field
              id={`cat-es-${category.id}`}
              label={t('categories.nameEs')}
              value={nameEs}
              onChange={(e) => setNameEs(e.target.value)}
              required
            />
            <Field
              id={`cat-slug-${category.id}`}
              label={t('categories.slug')}
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              required
            />
            <div className="ds-field">
              <label htmlFor={`cat-parent-${category.id}`}>{t('categories.parent')}</label>
              <div>
                <select
                  id={`cat-parent-${category.id}`}
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                >
                  <option value="">{t('categories.mainCategory')}</option>
                  {mainCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
          <div className="mn-category-detail-image"><LogoInput
            id={`cat-img-${category.id}`}
            label={t('categories.imageLabel')}
            value={image}
            onChange={setImage}
          /></div>
          <label className="permission-item">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
            <span>{t('categories.active')}</span>
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="ds-form-actions">
            {canDelete && (
              <Button className="danger" disabled={busy} onClick={() => void remove()}>
                {t('common.delete')}
              </Button>
            )}
            <Button type="submit" disabled={busy || !isDirty}>
              {t(busy ? 'common.loading' : 'common.save')}
            </Button>
          </div>
        </form>
      ) : (
        <p>{category.slug}</p>
      )}
    </div>
  )
}

export default function CategoriesPage() {
  const { hasPermission } = useAuth()
  const { t, language } = useI18n()
  const [rows, setRows] = useState<Category[]>()
  const [failed, setFailed] = useState(false)
  const [creating, setCreating] = useState(false)
  const [creatingParentId, setCreatingParentId] = useState<string | null>(null)
  const [detailCategory, setDetailCategory] = useState<Category | null>(null)
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set())
  const [query, setQuery] = useState('')
  const [checkedIds, setCheckedIds] = useState<Set<string>>(() => new Set())
  const [confirmBulk, setConfirmBulk] = useState(false)
  const [bulkBusy, setBulkBusy] = useState(false)
  const [importing, setImporting] = useState(false)
  const [csvRaw, setCsvRaw] = useState('')
  const [csvFileName, setCsvFileName] = useState('')
  const [importError, setImportError] = useState<string | null>(null)
  const [importNotice, setImportNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null)
  const [createError, setCreateError] = useState<string | null>(null)

  const [segment, setSegment] = useState('')
  const [qtyMode, setQtyMode] = useState<'auto' | 'custom'>('auto')
  const [customQty, setCustomQty] = useState('15')
  const [levels, setLevels] = useState('2')
  const [copied, setCopied] = useState(false)

  const dialogRef = useRef<HTMLDialogElement>(null)
  const detailDialogRef = useRef<HTMLDialogElement>(null)
  const importDialogRef = useRef<HTMLDialogElement>(null)
  const csvFileRef = useRef<HTMLInputElement>(null)

  const canCreate = hasPermission('categories.create')
  const canEdit = hasPermission('categories.edit')
  const canDelete = hasPermission('categories.delete')

  const parsedCategories = useMemo(() => parseCategoryCsv(csvRaw), [csvRaw])

  const previewRows = useMemo(() => {
    const existingList = rows ?? []
    const tempIds = new Set(parsedCategories.map((p) => p.tempId))
    return parsedCategories.map((item) => {
      const primary = item.nameEs || item.namePt
      const baseSlug = slugify(item.slug || primary)
      const parentMissing =
        (item.parentTempId && !tempIds.has(item.parentTempId)) ||
        (item.parentName &&
          !existingList.some(
            (c) =>
              c.name.toLowerCase() === item.parentName!.toLowerCase() ||
              c.slug.toLowerCase() === item.parentName!.toLowerCase(),
          ) &&
          !parsedCategories.some(
            (p) =>
              p.namePt.toLowerCase() === item.parentName!.toLowerCase() ||
              p.nameEs.toLowerCase() === item.parentName!.toLowerCase(),
          ))

      let status: 'new' | 'existing' | 'invalid' = 'new'
      if (!primary || !baseSlug || parentMissing) {
        status = 'invalid'
      } else {
        const exists = existingList.some(
          (c) =>
            c.slug === baseSlug ||
            c.name.toLowerCase() === primary.toLowerCase() ||
            c.translations?.['pt-BR']?.name.toLowerCase() === item.namePt.toLowerCase() ||
            c.translations?.es?.name.toLowerCase() === item.nameEs.toLowerCase(),
        )
        if (exists) status = 'existing'
      }
      return { item, status }
    })
  }, [parsedCategories, rows])

  const generatedPrompt = useMemo(() => {
    const seg = segment.trim() || t('categories.promptSegmentPlaceholder')
    const qtyLabel =
      qtyMode === 'auto'
        ? 'Automática (todas las categorías relevantes)'
        : `${Math.max(1, Math.min(200, Math.round(Number(customQty) || 10)))}`
    const lv = Math.max(1, Math.min(3, Math.round(Number(levels) || 2)))

    return `# INVESTIGACIÓN PROFESIONAL DE CATEGORÍAS COMERCIALES

Actúa como especialista en comercio electrónico, organización de catálogos y clasificación comercial de productos.

**Parámetros de investigación:**

- Segmento, marca o línea: ${seg}
- Cantidad de categorías: ${qtyLabel}
- Niveles jerárquicos: ${lv}

Realiza una investigación exhaustiva en internet para identificar las categorías y subcategorías correspondientes al segmento solicitado.

Consulta catálogos oficiales de fabricantes, distribuidores, tiendas especializadas y plataformas de comercio electrónico.

### Reglas de clasificación

- Identifica todas las familias relevantes de productos.
- Organiza las categorías y subcategorías de manera lógica, comercial y jerárquica.
- Utiliza nombres claros, profesionales y fáciles de comprender.
- Crea una estructura suficientemente completa para clasificar los productos del segmento.
- Evita categorías duplicadas o equivalentes.
- No utilices marcas como categorías.
- No utilices modelos individuales como categorías.
- No utilices colores, voltajes, tamaños, potencias o capacidades como categorías cuando deban funcionar como filtros o atributos.
- Adapta automáticamente la clasificación al segmento solicitado.
- Prioriza una estructura universal que permita incorporar diferentes marcas.
- No inventes familias de productos inexistentes.
- Si la cantidad solicitada es automática, identifica todas las categorías relevantes sin establecer un límite arbitrario.

### Formato obligatorio

Genera un único bloque de código CSV UTF-8, separado por comas, con el siguiente encabezado:

ID,Parent_ID,Nome_PT,Nome_ES,Nivel

Reglas:

- ID único y secuencial.
- Parent_ID vacío para categorías principales.
- Parent_ID correspondiente al ID de la categoría superior para subcategorías.
- Nome_PT en portugués brasileño.
- Nome_ES en español.
- Nivel 1 para categorías principales.
- Nivel 2 para subcategorías.
- Respeta la cantidad de niveles solicitada.
- Ordena las categorías superiores antes de sus subcategorías.
- No incluyas productos individuales.
- No agregues explicaciones fuera del CSV.
- Verifica que todos los vínculos jerárquicos sean válidos.`
  }, [segment, qtyMode, customQty, levels, t])

  useEffect(() => {
    api.categories
      .list()
      .then(setRows)
      .catch(() => setFailed(true))
  }, [])

  useEffect(() => {
    if (creating) dialogRef.current?.showModal()
    else dialogRef.current?.close()
  }, [creating])

  useEffect(() => {
    if (importing) importDialogRef.current?.showModal()
    else importDialogRef.current?.close()
  }, [importing])

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(generatedPrompt)
      setCopied(true)
      setTimeout(() => setCopied(false), 3000)
    } catch {
      setCopied(false)
    }
  }

  async function handleImportCategories(e: React.FormEvent) {
    e.preventDefault()
    if (busy || !parsedCategories.length) return
    setBusy(true)
    setImportError(null)
    try {
      const res = await api.importData.categories(parsedCategories)
      setRows((prev) => (prev ? [...prev, ...res.created] : res.created))
      setImportNotice(
        t('categories.importDone')
          .replace('{{imported}}', String(res.imported))
          .replace('{{existing}}', String(res.existingCount))
          .replace('{{rejected}}', String(res.rejectedCount)),
      )
      setCsvRaw('')
      setCsvFileName('')
      setImporting(false)
    } catch {
      setImportError(t('categories.importError'))
    } finally {
      setBusy(false)
    }
  }

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setCreateError(null)
    const form = new FormData(e.currentTarget)
    const namePt = String(form.get('namePt') ?? '').trim()
    const nameEs = String(form.get('nameEs') ?? '').trim()
    const rawSlug = String(form.get('slug') ?? '').trim()
    const parentId = String(form.get('parentId') ?? '').trim() || null
    const image = String(form.get('image') ?? '').trim() || null
    const active = form.get('active') === 'on'
    try {
      const created = await api.categories.create({
        name: nameEs || namePt,
        slug: rawSlug || slugify(nameEs || namePt),
        parentId,
        image,
        active,
        translations: {
          'pt-BR': { name: namePt || nameEs },
          es: { name: nameEs || namePt },
        },
      })
      setRows((prev) => (prev ? [...prev, created] : [created]))
      if (parentId) {
        setExpandedIds((prev) => {
          const next = new Set(prev)
          next.add(parentId)
          return next
        })
      }
      e.currentTarget.reset()
      setCreating(false)
      setCreatingParentId(null)
    } catch {
      setCreateError(t('categories.saveError'))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (detailCategory) detailDialogRef.current?.showModal()
    else detailDialogRef.current?.close()
  }, [detailCategory])

  const displayName = (c: Category) => c.translations?.[language]?.name || c.name
  const mainCategories = (rows ?? []).filter((c) => !c.parentId)
  const childrenByParent = useMemo(() => {
    const map = new Map<string, Category[]>()
    for (const c of rows ?? []) {
      if (c.parentId) {
        const list = map.get(c.parentId) ?? []
        list.push(c)
        map.set(c.parentId, list)
      }
    }
    return map
  }, [rows])

  const q = query.trim().toLowerCase()
  const filteredMains = useMemo(() => {
    if (!rows) return []
    const mains = rows.filter((c) => !c.parentId)
    if (!q) return mains
    return mains.filter((m) => {
      const mMatch =
        displayName(m).toLowerCase().includes(q) || m.slug.toLowerCase().includes(q)
      const kids = childrenByParent.get(m.id) ?? []
      const kMatch = kids.some(
        (k) => displayName(k).toLowerCase().includes(q) || k.slug.toLowerCase().includes(q),
      )
      return mMatch || kMatch
    })
  }, [rows, q, childrenByParent, language])

  const visibleRowIds = useMemo(() => {
    const ids: string[] = []
    for (const m of filteredMains) {
      ids.push(m.id)
      const kids = childrenByParent.get(m.id) ?? []
      const isExpanded = expandedIds.has(m.id) || Boolean(q)
      if (isExpanded) {
        for (const k of kids) ids.push(k.id)
      }
    }
    return ids
  }, [filteredMains, childrenByParent, expandedIds, q])

  const allVisibleChecked =
    visibleRowIds.length > 0 && visibleRowIds.every((id) => checkedIds.has(id))

  function toggleExpand(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleCheckOne(id: string) {
    setConfirmBulk(false)
    setCheckedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleCheckAll() {
    setConfirmBulk(false)
    setCheckedIds((prev) => {
      const next = new Set(prev)
      if (allVisibleChecked) visibleRowIds.forEach((id) => next.delete(id))
      else visibleRowIds.forEach((id) => next.add(id))
      return next
    })
  }

  async function runBulkDelete() {
    if (!checkedIds.size || bulkBusy) return
    setBulkBusy(true)
    setBulkFeedback(null)
    try {
      const res = await api.categories.bulkDelete(Array.from(checkedIds))
      const deleted = new Set(res.deletedIds)
      setRows((prev) => prev?.filter((c) => !deleted.has(c.id)))
      setCheckedIds(new Set())
      setConfirmBulk(false)
      if (res.blockedIds.length > 0) {
        setBulkFeedback(
          t('categories.bulkBlocked')
            .replace('{{deleted}}', String(res.deletedIds.length))
            .replace('{{blocked}}', String(res.blockedIds.length)),
        )
      }
    } finally {
      setBulkBusy(false)
    }
  }

  function openCreateCategory(parentId: string | null) {
    setCreatingParentId(parentId)
    setCreateError(null)
    setCreating(true)
  }

  return (
    <section className="dashboard-page mn-categories">
      <style>{`
.mn-categories .mn-mobile-select-all { display:none; }
.mn-categories .mn-prompt-chevron,.mn-categories .mn-prompt-short { display:none; }
@media (max-width:640px) {
.mn-categories .mn-category-detail-dialog { width:calc(100% - 24px); max-width:calc(100% - 24px); max-height:90dvh; box-sizing:border-box; padding:1rem; overflow:auto; }
.mn-category-detail-dialog .ds-form { gap:.85rem; }
.mn-category-detail-dialog .ds-form-grid { display:grid; grid-template-columns:minmax(0,1fr); gap:.65rem; }
.mn-category-detail-dialog .ds-field,.mn-category-detail-dialog .ds-field > div { min-width:0; }
.mn-category-detail-dialog .ds-field input,.mn-category-detail-dialog .ds-field select { max-width:100%; box-sizing:border-box; }
.mn-category-detail-image .ds-logo-row { display:flex; flex-wrap:wrap; align-items:center; gap:.5rem; }
.mn-category-detail-image .ds-logo-row input[type="url"] { flex:0 0 100%; width:100%; min-width:0; }
.mn-category-detail-image .ds-logo-file-chip { flex:0 0 100%; display:flex; align-items:center; gap:.5rem; min-width:0; }
.mn-category-detail-image .ds-logo-thumb { width:72px; height:72px; object-fit:contain; }
.mn-category-detail-image .ds-field > img { display:block; margin:.5rem auto; }
.mn-category-detail-image .ds-logo-upload { flex:1; width:auto !important; min-height:38px; }
.mn-category-detail-dialog .ds-form-actions { display:flex; flex-direction:column-reverse; gap:.65rem; align-items:stretch; }
.mn-category-detail-dialog .ds-form-actions button { width:100%; min-height:42px; }
.mn-category-detail-dialog .ds-form-actions .danger { background:transparent !important; color:var(--color-danger,#b42318) !important; border:1px solid currentColor; margin-top:.35rem; }

.mn-categories .ds-prompt-box summary { display:flex; align-items:center; cursor:pointer; }
.mn-categories .ds-prompt-box summary > span { flex:1; min-width:0; }
.mn-categories .mn-prompt-full { display:none; }
.mn-categories .mn-prompt-short { display:inline; white-space:nowrap; }
.mn-categories .mn-prompt-chevron { display:block; flex-shrink:0; margin-inline-start:auto; transition:transform .15s; }
.mn-categories .ds-prompt-box[open] .mn-prompt-chevron { transform:rotate(180deg); }
.mn-categories .ds-page-head { gap:.5rem; margin-bottom:.65rem; }
.mn-categories .ds-page-head > div { flex-wrap:nowrap !important; width:100%; }
.mn-categories .ds-page-head button { width:auto !important; flex:1; min-width:0; padding:.45rem .4rem; font-size:12px; min-height:38px; }
.mn-categories .ds-prompt-box { padding:.65rem !important; margin-bottom:.65rem !important; }
.mn-categories .ds-prompt-box summary { font-size:13px; gap:.4rem; }
.mn-categories .ds-prompt-box .ds-form { gap:.55rem; margin-top:.5rem !important; }
.mn-categories .ds-prompt-box .ds-form-grid { display:grid; grid-template-columns:minmax(0,1.5fr) minmax(0,1fr); gap:.5rem; }
.mn-categories .ds-prompt-box .ds-form-span { grid-column:1/-1; }
.mn-categories .ds-prompt-box .ds-form-grid { align-items:end; }
.mn-categories .ds-prompt-box .ds-form-grid > .ds-field { min-width:0; }
.mn-categories .ds-prompt-box .ds-form-grid > .ds-field > div { min-width:0; }
.mn-categories .ds-prompt-box label { font-size:12px; }
.mn-categories .ds-prompt-box input,.mn-categories .ds-prompt-box select { min-width:0; width:100%; font-size:13px; padding:.45rem; min-height:36px; }
.mn-categories #cat-prompt-output { height:90px; min-height:90px; font-size:12px; }
.mn-categories .ds-prompt-box .ds-form-actions { display:flex; flex-wrap:wrap; gap:.4rem; }
.mn-categories .ds-prompt-box .ds-form-actions button { width:auto !important; padding:.4rem; min-height:36px; font-size:12px; }
.mn-categories .mn-category-panel { background:transparent !important; border:0 !important; box-shadow:none !important; padding:0 !important; }
.mn-categories .mn-category-list { overflow:visible; background:transparent !important; border:0 !important; box-shadow:none !important; }
.mn-categories .mn-category-list tbody tr { background:var(--color-surface); }
.mn-categories .mn-category-list table,.mn-categories .mn-category-list tbody { display:block; width:100%; min-width:0 !important; }
.mn-categories .mn-category-list thead { display:none !important; }
.mn-categories .mn-category-panel > div:first-child { gap:.5rem !important; }
.mn-categories .mn-category-panel .ds-search { flex:0 0 100% !important; width:100%; box-sizing:border-box; min-width:0; order:-1; }
.mn-categories .mn-mobile-select-all { display:flex; align-items:center; gap:.35rem; flex:0 0 auto; font-size:12px; white-space:nowrap; cursor:pointer; margin:0 .15rem; }
.mn-categories .mn-mobile-select-all input { width:18px; height:18px; margin:0; flex-shrink:0; }
.mn-categories .mn-category-list thead tr { display:flex; }
.mn-categories .mn-category-list thead th { display:none; }
.mn-categories .mn-category-list thead th:has(input) { display:block; padding:.25rem .5rem; }
.mn-categories .mn-category-list tbody tr { display:grid; grid-template-columns: minmax(0,1fr) auto; gap:.3rem .5rem; position:relative; padding:.65rem; margin-bottom:.45rem; border:1px solid var(--color-border); border-radius:10px; }
.mn-categories .mn-category-list tbody td { display:block; min-width:0; padding:0 !important; border:0; white-space:normal !important; }
.mn-categories .mn-category-list tbody td:has(>input) { position:absolute; top:.35rem; left:.35rem; z-index:1; }
.mn-categories .mn-category-list .ds-name { display:flex; align-items:center; gap:.5rem; font-size:14px; white-space:normal; overflow-wrap:anywhere; }
.mn-categories .mn-category-list .ds-name img { width:52px !important; height:52px !important; object-fit:contain !important; }
.mn-categories .mn-category-list tbody td:nth-last-child(3) { display:none; }
.mn-categories .mn-category-list tbody td:nth-last-child(4) button { white-space:normal !important; }
.mn-categories .mn-category-list tbody td:last-child > div { flex-wrap:wrap !important; justify-content:flex-end; }
.mn-categories .mn-category-list tbody td:last-child button { white-space:normal !important; }
.mn-categories .mn-category-list tbody tr { grid-template-columns:minmax(0,1fr) auto; align-items:center; }
.mn-categories .mn-category-list tbody td:nth-last-child(5) { grid-column:1/-1; grid-row:1; padding-left:.7rem !important; }
.mn-categories .mn-category-list tbody tr:has(> td > input[type="checkbox"]) td:nth-last-child(5) { padding-left:1.2rem !important; }
.mn-categories .mn-category-list tbody td:nth-last-child(5) .ds-name { width:100%; max-width:none; word-break:normal; overflow-wrap:break-word; line-height:1.35; }
.mn-categories .mn-category-list tbody td:nth-last-child(5) .ds-name img { flex-shrink:0; }
.mn-categories .mn-category-list tbody td:nth-last-child(4) { grid-column:1; grid-row:2; }
.mn-categories .mn-category-list tbody td:nth-last-child(2) { grid-column:2; grid-row:2; justify-self:end; }
.mn-categories .mn-category-list tbody td:last-child { grid-column:1/-1; grid-row:3; justify-self:end; }
.mn-categories .mn-category-list tbody td:nth-last-child(4) button,.mn-categories .mn-category-list tbody td:last-child button { font-size:12px !important; min-height:32px; }
.mn-categories .mn-category-list tbody tr.mn-main-category td:last-child { grid-row:2; grid-column:1/-1; }
.mn-categories .mn-category-list tbody tr.mn-main-category td:nth-last-child(4) { grid-row:3; grid-column:1; }
.mn-categories .mn-category-list .mn-main-category button[aria-expanded="true"] { background:color-mix(in srgb, var(--color-surface) 92%, var(--color-primary) 8%) !important; color:var(--color-text, currentColor) !important; border:1px solid var(--color-border) !important; box-shadow:none; }
.mn-categories .mn-category-list tbody tr.mn-main-category td:nth-last-child(2) { grid-row:3; grid-column:2; }

}`}</style>
      <div className="ds-page-head">
        <h1>{t('categories.title')}</h1>
        {canCreate && (
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Button className="secondary" onClick={() => setImporting(true)}>
              <Upload size={17} />
              {t('categories.importCsv')}
            </Button>
            <Button onClick={() => openCreateCategory(null)}>
              <Plus size={17} />
              {t('categories.create')}
            </Button>
          </div>
        )}
      </div>

      {importNotice && <p className="ds-note">{importNotice}</p>}

      {canCreate && (
        <details className="card ds-prompt-box" style={{ marginBottom: '1rem' }}>
          <summary>
            <Sparkles size={18} />
            <span><span className="mn-prompt-full">{t('categories.promptTitle')}</span><span className="mn-prompt-short">{language.startsWith('pt') ? 'Gerar prompt IA' : 'Generar prompt IA'}</span></span>
            <ChevronDown className="mn-prompt-chevron" size={18} aria-hidden="true" />
          </summary>
          <div className="ds-form" style={{ marginTop: '0.875rem' }}>
            <div className="ds-form-grid">
              <div className="ds-form-span">
                <Field
                  id="cat-prompt-seg"
                  label={t('categories.promptSegment')}
                  placeholder={t('categories.promptSegmentPlaceholder')}
                  value={segment}
                  onChange={(e) => setSegment(e.target.value)}
                />
              </div>
              <div className="ds-field">
                <label htmlFor="cat-prompt-qty-mode">{t('categories.promptQtyMode')}</label>
                <div>
                  <select
                    id="cat-prompt-qty-mode"
                    value={qtyMode}
                    onChange={(e) => setQtyMode(e.target.value as 'auto' | 'custom')}
                  >
                    <option value="auto">{t('categories.promptQtyAuto')}</option>
                    <option value="custom">{t('categories.promptQtyCustom')}</option>
                  </select>
                </div>
              </div>
              {qtyMode === 'custom' && (
                <Field
                  id="cat-prompt-qty"
                  type="number"
                  min={1}
                  max={200}
                  label={t('import.promptQty')}
                  value={customQty}
                  onChange={(e) => setCustomQty(e.target.value)}
                />
              )}
              <Field
                id="cat-prompt-levels"
                type="number"
                min={1}
                max={3}
                label={t('categories.promptLevels')}
                value={levels}
                onChange={(e) => setLevels(e.target.value)}
              />
            </div>
            <div className="ds-field">
              <label htmlFor="cat-prompt-output">{t('categories.promptTitle')}</label>
              <div>
                <textarea id="cat-prompt-output" rows={6} readOnly value={generatedPrompt} />
              </div>
            </div>
            <div className="ds-form-actions" style={{ justifyContent: 'space-between' }}>
              <Button className="secondary" onClick={() => setImporting(true)}>
                <Upload size={16} />
                {t('categories.importCsv')}
              </Button>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                {copied && <span className="ds-note">{t('import.promptCopied')}</span>}
                <Button className="secondary" onClick={() => void copyPrompt()}>
                  {copied ? <Check size={17} /> : <Copy size={17} />}
                  {t('import.promptCopy')}
                </Button>
              </div>
            </div>
          </div>
        </details>
      )}

      {bulkFeedback && <p className="ds-note" role="status">{bulkFeedback}</p>}

      {failed ? (
        <p role="alert">{t('categories.loadError')}</p>
      ) : !rows ? (
        <p className="ds-note">{t('common.loading')}</p>
      ) : (
        <section className="ds-table mn-category-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.65rem' }}>
            {canDelete && <label className="mn-mobile-select-all"><input type="checkbox" checked={allVisibleChecked} onChange={toggleCheckAll} /><span>{t('common.selectAll')}</span></label>}
            <label className="ds-search" style={{ margin: 0, flex: '1 1 240px' }}>
              <Search size={18} />
              <input
                type="search"
                value={query}
                placeholder={t('common.search')}
                aria-label={t('common.search')}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            {canDelete && checkedIds.size > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                <small style={{ fontWeight: 650, color: 'var(--color-text-secondary)' }}>
                  {checkedIds.size} {t('common.selected')}
                </small>
                <Button
                  className="quiet"
                  style={{ padding: '0.32rem 0.65rem', fontSize: 'var(--text-xs)', minHeight: '32px' }}
                  disabled={bulkBusy}
                  onClick={() => {
                    setCheckedIds(new Set())
                    setConfirmBulk(false)
                  }}
                >
                  {t('common.clear')}
                </Button>
                {confirmBulk ? (
                  <>
                    <Button
                      className="danger"
                      style={{ padding: '0.32rem 0.7rem', fontSize: 'var(--text-xs)', minHeight: '32px' }}
                      disabled={bulkBusy}
                      onClick={() => void runBulkDelete()}
                    >
                      {t(bulkBusy ? 'common.loading' : 'common.confirmDelete')}
                    </Button>
                    <Button
                      className="secondary"
                      style={{ padding: '0.32rem 0.65rem', fontSize: 'var(--text-xs)', minHeight: '32px' }}
                      disabled={bulkBusy}
                      onClick={() => setConfirmBulk(false)}
                    >
                      {t('common.cancel')}
                    </Button>
                  </>
                ) : (
                  <Button
                    className="danger"
                    style={{ padding: '0.32rem 0.7rem', fontSize: 'var(--text-xs)', minHeight: '32px' }}
                    disabled={bulkBusy}
                    onClick={() => setConfirmBulk(true)}
                  >
                    {t('common.deleteSelected')}
                  </Button>
                )}
              </div>
            )}
          </div>

          <div className="ds-scroll mn-category-list">
            <table>
              <thead>
                <tr>
                  {canDelete && (
                    <th style={{ width: '38px' }}>
                      <input
                        type="checkbox"
                        aria-label={t('common.selectAll')}
                        checked={allVisibleChecked}
                        onChange={toggleCheckAll}
                      />
                    </th>
                  )}
                  <th>{t('categories.name')}</th>
                  <th>{t('categories.subcategoriesCol')}</th>
                  <th>{t('categories.slug')}</th>
                  <th>{t('products.status')}</th>
                  <th style={{ width: '1%', whiteSpace: 'nowrap' }}>{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredMains.map((m) => {
                  const allKids = childrenByParent.get(m.id) ?? []
                  const kids = q
                    ? allKids.filter(
                        (k) =>
                          displayName(k).toLowerCase().includes(q) ||
                          k.slug.toLowerCase().includes(q) ||
                          displayName(m).toLowerCase().includes(q),
                      )
                    : allKids
                  const isExpanded = expandedIds.has(m.id) || (Boolean(q) && kids.length > 0)

                  return (
                    <Fragment key={m.id}>
                      <tr className="mn-main-category">
                        {canDelete && (
                          <td>
                            <input
                              type="checkbox"
                              aria-label={displayName(m)}
                              checked={checkedIds.has(m.id)}
                              onChange={() => toggleCheckOne(m.id)}
                            />
                          </td>
                        )}
                        <td>
                          <strong className="ds-name">
                            {m.image ? <Thumb src={m.image} alt={displayName(m)} /> : <Tag size={16} />}
                            {displayName(m)}
                          </strong>
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {allKids.length > 0 ? (
                            <button
                              type="button"
                              className={`ds-btn ${isExpanded ? '' : 'secondary'}`}
                              style={{
                                padding: '0.28rem 0.65rem',
                                fontSize: 'var(--text-xs)',
                                minHeight: '30px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                whiteSpace: 'nowrap',
                              }}
                              aria-expanded={isExpanded}
                              onClick={() => toggleExpand(m.id)}
                            >
                              {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                              <span>
                                {allKids.length} {t('categories.subcategoriesCount')}
                              </span>
                            </button>
                          ) : (
                            <span style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-xs)' }}>
                              0 {t('categories.subcategoriesCount')}
                            </span>
                          )}
                        </td>
                        <td>{m.slug}</td>
                        <td>
                          <Badge status={m.active === false ? 'pending' : 'active'} />
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'inline-flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'nowrap' }}>
                            {canCreate && (
                              <Button
                                className="secondary"
                                style={{ padding: '0.3rem 0.65rem', fontSize: 'var(--text-xs)', minHeight: '32px', whiteSpace: 'nowrap' }}
                                onClick={() => openCreateCategory(m.id)}
                              >
                                <Plus size={14} />
                                {t('categories.addSubcategory')}
                              </Button>
                            )}
                            <Button
                              className="quiet"
                              style={{ padding: '0.3rem 0.65rem', fontSize: 'var(--text-xs)', minHeight: '32px', whiteSpace: 'nowrap' }}
                              onClick={() => setDetailCategory(m)}
                            >
                              {t('common.view')}
                            </Button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded &&
                        kids.map((sub) => (
                          <tr
                            key={sub.id}
                            style={{ background: 'color-mix(in srgb, var(--color-surface) 92%, var(--color-primary) 8%)' }}
                          >
                            {canDelete && (
                              <td>
                                <input
                                  type="checkbox"
                                  aria-label={displayName(sub)}
                                  checked={checkedIds.has(sub.id)}
                                  onChange={() => toggleCheckOne(sub.id)}
                                />
                              </td>
                            )}
                            <td>
                              <strong className="ds-name" style={{ paddingLeft: '1.5rem', fontWeight: 550 }}>
                                {sub.image ? <Thumb src={sub.image} alt={displayName(sub)} /> : <Tag size={15} />}
                                ↳ {displayName(sub)}
                              </strong>
                            </td>
                            <td>
                              <span className="ds-badge" style={{ whiteSpace: 'nowrap' }}>
                                {t('categories.subcategoryLevel')}
                              </span>
                            </td>
                            <td>{sub.slug}</td>
                            <td>
                              <Badge status={sub.active === false ? 'pending' : 'active'} />
                            </td>
                            <td style={{ whiteSpace: 'nowrap' }}>
                              <Button
                                className="quiet"
                                style={{ padding: '0.3rem 0.65rem', fontSize: 'var(--text-xs)', minHeight: '32px', whiteSpace: 'nowrap' }}
                                onClick={() => setDetailCategory(sub)}
                              >
                                {t('common.view')}
                              </Button>
                            </td>
                          </tr>
                        ))}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
          {!filteredMains.length && <p className="ds-empty">{t('ui.empty')}</p>}

          <dialog
            ref={detailDialogRef}
            className="mn-category-detail-dialog"
            aria-label={t('ui.details')}
            onClose={() => setDetailCategory(null)}
            onClick={(e) => {
              if (e.target === detailDialogRef.current) setDetailCategory(null)
            }}
          >
            <div className="ds-dialog-head">
              <h2>{t('ui.details')}</h2>
              <button
                type="button"
                className="ds-icon"
                aria-label={t('common.close')}
                onClick={() => setDetailCategory(null)}
              >
                <X size={18} />
              </button>
            </div>
            {detailCategory && (
              <CategoryDetails
                key={detailCategory.id}
                category={detailCategory}
                categories={rows ?? []}
                canEdit={canEdit}
                canDelete={canDelete}
                onUpdated={(updated) => {
                  setRows((prev) => prev?.map((item) => (item.id === updated.id ? updated : item)))
                  setDetailCategory(updated)
                }}
                onDeleted={(id) => {
                  setRows((prev) => prev?.filter((item) => item.id !== id))
                  setDetailCategory(null)
                }}
                onClose={() => setDetailCategory(null)}
              />
            )}
          </dialog>
        </section>
      )}

      {canCreate && (
        <dialog
          ref={dialogRef}
          className="ds-dialog mn-category-detail-dialog mn-category-create-dialog"
          aria-label={t(creatingParentId ? 'categories.createSubcategory' : 'categories.create')}
          onClose={() => setCreating(false)}
        >
          <div className="ds-dialog-head">
            <h2>{t(creatingParentId ? 'categories.createSubcategory' : 'categories.create')}</h2>
            <button
              type="button"
              className="ds-icon"
              aria-label={t('common.close')}
              onClick={() => setCreating(false)}
            >
              <X size={18} />
            </button>
          </div>
          <form className="ds-form" onSubmit={handleCreate}>
            {creatingParentId && (
              <div className="card" style={{ padding: '0.6rem 0.85rem' }}>
                <small style={{ color: 'var(--color-text-secondary)' }}>
                  {t('categories.parent')}:{' '}
                  <strong>
                    {(() => {
                      const p = mainCategories.find((c) => c.id === creatingParentId)
                      return p ? displayName(p) : '—'
                    })()}
                  </strong>
                </small>
                <input type="hidden" name="parentId" value={creatingParentId} />
              </div>
            )}
            <div className="ds-form-grid">
              <Field id="new-cat-pt" name="namePt" label={t('categories.namePt')} required />
              <Field id="new-cat-es" name="nameEs" label={t('categories.nameEs')} required />
              <Field id="new-cat-slug" name="slug" label={t('categories.slug')} />
            </div>
            <div className="mn-category-detail-image"><LogoInput id="new-cat-img" name="image" label={t('categories.imageLabel')} /></div>
            <label className="permission-item">
              <input type="checkbox" name="active" defaultChecked />
              <span>{t('categories.active')}</span>
            </label>
            {createError && <p role="alert">{createError}</p>}
            <div className="ds-form-actions">
              <Button className="quiet" onClick={() => setCreating(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={busy}>
                {t(busy ? 'common.loading' : 'common.create')}
              </Button>
            </div>
          </form>
        </dialog>
      )}

      {canCreate && (
        <dialog
          ref={importDialogRef}
          className="ds-dialog sf-editor-dialog"
          aria-label={t('categories.importCsv')}
          onClose={() => setImporting(false)}
        >
          <div className="ds-dialog-head">
            <h2>{t('categories.importCsv')}</h2>
            <button
              type="button"
              className="ds-icon"
              aria-label={t('common.close')}
              onClick={() => setImporting(false)}
            >
              <X size={18} />
            </button>
          </div>
          <form className="ds-form" onSubmit={handleImportCategories}>
            <p className="ds-note">{t('categories.importHint')}</p>
            <div>
              <input
                ref={csvFileRef}
                type="file"
                accept=".csv,text/csv"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  setCsvFileName(file.name)
                  setImportError(null)
                  file
                    .text()
                    .then(setCsvRaw)
                    .catch(() => setImportError(t('categories.importError')))
                }}
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', flexWrap: 'wrap' }}>
                <Button className="secondary" onClick={() => csvFileRef.current?.click()}>
                  <Upload size={16} />
                  {t('categories.importFile')}
                </Button>
                {csvFileName && <span className="sf-field-hint">{csvFileName}</span>}
              </div>
            </div>
            <div className="ds-field">
              <label htmlFor="cat-csv-raw">{t('categories.importPaste')}</label>
              <div>
                <textarea
                  id="cat-csv-raw"
                  rows={5}
                  placeholder={'ID,Parent_ID,Nome_PT,Nome_ES,Nivel\n1,,Ferramentas,Herramientas,1\n2,1,Furadeiras,Taladros,2'}
                  value={csvRaw}
                  onChange={(e) => {
                    setCsvRaw(e.target.value)
                    setImportError(null)
                  }}
                />
              </div>
            </div>

            {previewRows.length > 0 && (
              <div>
                <h4 style={{ marginBottom: '0.4rem' }}>
                  {t('categories.previewTitle')} (
                  {t('categories.importReady').replace('{{count}}', String(previewRows.length))})
                </h4>
                <div className="ds-scroll" style={{ maxHeight: '190px' }}>
                  <table>
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>{t('categories.namePt')}</th>
                        <th>{t('categories.nameEs')}</th>
                        <th>{t('categories.level')}</th>
                        <th>{t('products.status')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewRows.map(({ item, status }) => (
                        <tr key={item.tempId}>
                          <td>{item.tempId}</td>
                          <td>{item.namePt}</td>
                          <td>{item.nameEs}</td>
                          <td>
                            {item.level === 1
                              ? t('categories.mainCategory')
                              : `${t('categories.subcategoryLevel')} (→ ${item.parentTempId || item.parentName || '—'})`}
                          </td>
                          <td>
                            <Badge
                              status={
                                status === 'new'
                                  ? 'active'
                                  : status === 'existing'
                                    ? 'pending'
                                    : 'cancelled'
                              }
                            />{' '}
                            {status === 'new'
                              ? t('categories.statusNew')
                              : status === 'existing'
                                ? t('categories.statusExisting')
                                : t('categories.statusInvalid')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {importError && <p role="alert">{importError}</p>}
            <div className="ds-form-actions">
              <Button className="quiet" onClick={() => setImporting(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={busy || !parsedCategories.length}>
                {t(busy ? 'common.loading' : 'categories.confirmImport')}
              </Button>
            </div>
          </form>
        </dialog>
      )}
    </section>
  )
}
