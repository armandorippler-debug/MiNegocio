import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Check,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { api } from '../services/api'
import { Button, DataTable, Field, Thumb } from '../components/ui/System'
import { formatAmount } from '../../../shared/monetary'
import type { Category, Currency, Language } from '../../../shared/types'

interface ParsedRow {
  id: string
  name: string
  brand: string
  model: string
  description: string
  sku: string
  categoryId: string
  subcategoryId: string | null
  productUrl: string | null
  salePrice: number
  stock: number
  images: string[]
  translations?: Partial<Record<Language, { name?: string; description?: string }>>
}

// Stable internal reference, never presented as a manufacturer SKU.
function importSku(sku: string, brand: string, model: string, name: string) {
  if (sku.trim()) return sku.trim()
  const normalize = (value: string) => value.normalize('NFKC').trim().toUpperCase().replace(/\s+/g, ' ')
  const identity = JSON.stringify([normalize(brand), normalize(model), normalize(name)])
  let a = 2166136261
  let b = 5381
  for (let i = 0; i < identity.length; i++) {
    a = Math.imul(a ^ identity.charCodeAt(i), 16777619)
    b = Math.imul(b, 33) ^ identity.charCodeAt(i)
  }
  return 'MN-INT-' + (a >>> 0).toString(16).padStart(8, '0').toUpperCase() + (b >>> 0).toString(16).padStart(8, '0').toUpperCase()
}

function parseCsvLine(line: string, sep: ',' | ';'): string[] {
  const cells: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === sep && !inQuotes) {
      cells.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  cells.push(current.trim())
  return cells
}

function normalizeHeader(h: string) {
  return h
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

export default function ImportPage() {
  const { user, hasPermission } = useAuth()
  const { t, language } = useI18n()
  const [raw, setRaw] = useState('')
  const [fileName, setFileName] = useState('')
  const [publish, setPublish] = useState(true)
  const [storeLocally, setStoreLocally] = useState(true)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [topic, setTopic] = useState('')
  const [qty, setQty] = useState('5')
  const [photos, setPhotos] = useState('3')
  const [currency, setCurrency] = useState<Currency>('PYG')
  const [copied, setCopied] = useState(false)
  const [categories, setCategories] = useState<Category[]>([])
  const [categoryOverrides, setCategoryOverrides] = useState<
    Record<string, { categoryId: string; subcategoryId: string }>
  >({})
  const [rowMedia, setRowMedia] = useState<
    Record<
      string,
      {
        images: string[]
        sources: Array<{ url: string; originalUrl?: string; source?: string }>
        loading: boolean
        blocked: boolean
      }
    >
  >({})
  const [manualUrlDrafts, setManualUrlDrafts] = useState<Record<string, string>>({})
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (user?.companyId && hasPermission('settings.view')) {
      api.companies
        .get(user.companyId)
        .then((c) => setCurrency(c.currency))
        .catch(() => undefined)
    }
    if (hasPermission('categories.view')) {
      api.categories
        .list()
        .then(setCategories)
        .catch(() => setCategories([]))
    }
  }, [user?.companyId, hasPermission])

  const categoryCatalogText = useMemo(() => {
    const active = categories.filter((c) => c.active !== false)
    const mains = active.filter((c) => !c.parentId)
    if (!mains.length) {
      return '- No hay categorías registradas aún. Deja Categoria_ID y Subcategoria_ID vacíos.'
    }
    const lines: string[] = []
    for (const m of mains) {
      const mPt = m.translations?.['pt-BR']?.name || m.name
      const mEs = m.translations?.es?.name || m.name
      lines.push(`- Categoria_ID: ${m.id} | Nome_PT: ${mPt} | Nome_ES: ${mEs}`)
      const subs = active.filter((s) => s.parentId === m.id)
      for (const s of subs) {
        const sPt = s.translations?.['pt-BR']?.name || s.name
        const sEs = s.translations?.es?.name || s.name
        lines.push(
          `  - Subcategoria_ID: ${s.id} | Categoria_ID: ${m.id} | Nome_PT: ${sPt} | Nome_ES: ${sEs}`,
        )
      }
    }
    return lines.join('\n')
  }, [categories])

  const generatedPrompt = useMemo(() => {
    const count = Math.max(1, Math.min(50, Math.round(Number(qty) || 1)))
    const photoCount = Math.max(1, Math.min(3, Math.round(Number(photos) || 3)))
    const subject = topic.trim() || t('import.promptTopicPlaceholder')
    return `# INVESTIGACIÓN PROFESIONAL DE PRODUCTOS

Actúa como un especialista en investigación de productos, comercio electrónico y creación de catálogos comerciales.

Realiza una investigación exhaustiva en internet utilizando todas las herramientas de búsqueda, navegación, inspección y búsqueda de imágenes que tengas disponibles.

## 1. Parámetros de investigación

- Producto, marca o línea: ${subject}
- Cantidad de productos: ${count}
- Fotografías por producto: ${photoCount}
- Moneda: ${currency}

## 2. Identificación de productos

Identifica productos reales, preferentemente comercializados actualmente.

Investiga y confirma, cuando corresponda:

- Nombre comercial.
- Marca.
- Modelo exacto.
- Categoría y subcategoría.
- Código del fabricante.
- SKU.
- Código de barras EAN, GTIN o UPC.
- Versiones y variantes.
- Fabricante.

No dupliques productos ni mezcles características de modelos diferentes.

## 3. Características técnicas y comerciales

Investiga la mayor cantidad posible de información relevante para cada producto:

- Descripción comercial.
- Características técnicas.
- Dimensiones: altura, ancho, profundidad y longitud.
- Peso.
- Colores disponibles.
- Materiales y composición.
- Capacidad y volumen.
- Potencia.
- Voltaje.
- Consumo energético.
- Tipo de alimentación.
- Batería y autonomía.
- Funciones y tecnologías.
- Compatibilidad.
- Accesorios incluidos.
- Contenido del embalaje.
- Aplicaciones y usos recomendados.
- Garantía, cuando esté confirmada.
- Beneficios y características diferenciales.

Adapta la investigación automáticamente a la categoría del producto.

Por ejemplo, para perfumes investiga volumen, concentración, familia olfativa y notas aromáticas. Para herramientas investiga potencia, voltaje, torque, velocidad, batería y accesorios. Para ropa investiga materiales, tallas, colores y medidas.

Incluye únicamente características aplicables y verificadas. No inventes información.

Organiza estas características dentro de las descripciones en portugués brasileño y español, utilizando un lenguaje comercial, claro y profesional.

## 4. Investigación de precios

Busca precios reales publicados en el mercado correspondiente a la moneda seleccionada.

- PYG: Paraguay.
- BRL: Brasil.
- USD: precios publicados en dólares, priorizando el mercado paraguayo cuando corresponda.

Prioriza fabricantes, distribuidores autorizados y comercios confiables.

Cuando sea posible, compara diferentes comercios para identificar un precio representativo del mercado.

No confundas precios de productos individuales con kits, accesorios o variantes.

No inventes precios ni cantidades de inventario.

Deja vacíos los valores que no puedas confirmar.

## 5. Investigación prioritaria de fotografías

Las fotografías son una parte fundamental del resultado.

Prioriza encontrar al menos una fotografía válida de cada producto antes de buscar fotografías adicionales.

Utiliza progresivamente los métodos disponibles:

1. Búsqueda por marca y modelo exacto.
2. Búsqueda por SKU, EAN, GTIN o código del fabricante.
3. Buscadores especializados de imágenes.
4. Sitio oficial del fabricante.
5. Catálogos oficiales.
6. Distribuidores autorizados.
7. Comercios nacionales e internacionales.
8. Navegación por las páginas originales de los productos.
9. Inspección de galerías y código HTML.
10. Extracción de imágenes mediante etiquetas img, src, srcset, data-src, Open Graph y JSON-LD.
11. Navegación automatizada o DevTools, cuando estén disponibles.

Si una fuente no proporciona fotografías válidas, continúa buscando en otras fuentes.

Los precios y las fotografías pueden proceder de diferentes sitios web, siempre que correspondan exactamente al mismo modelo y variante.

## 6. Selección de fotografías

Cuando se soliciten varias fotografías, prioriza:

- Fotografía 1: vista principal del producto.
- Fotografía 2: vista lateral, posterior o desde otro ángulo.
- Fotografía 3: detalles, accesorios, embalaje o presentación del producto.

Acepta cualquier resolución o proporción.

Prioriza fotografías oficiales, nítidas, sin marcas de agua y autorizadas para uso comercial.

No utilices fotografías generadas por inteligencia artificial ni fotografías de productos similares.

No repitas la misma fotografía en diferentes columnas.

## 7. Validación de URLs y URL_Produto

- Investiga y entrega SIEMPRE URL_Produto (dirección directa de la página original del producto en fabricante, distribuidor o comercio), independientemente de la disponibilidad de fotografías.
- Cada URL_Foto_1..3 debe dirigir directamente a un archivo de imagen real (JPG, JPEG, PNG o WebP, incluyendo URLs de CDN o sin extensión explícita que devuelvan una imagen válida).
- Abre o solicita cada URL utilizando las herramientas disponibles y comprueba que carga correctamente, corresponde al producto exacto y no devuelve HTML, error, imagen genérica ni duplicada.
- Nunca inventes, reconstruyas ni estimes direcciones URL.
- Si después de utilizar los métodos disponibles no puedes confirmar una fotografía, deja su campo URL_Foto vacío preservando siempre URL_Produto.

## 8. Clasificación en categorías y subcategorías existentes

Clasifica cada producto utilizando EXCLUSIVAMENTE los identificadores reales disponibles en el catálogo de la empresa:

${categoryCatalogText}

Reglas de clasificación:

- Utiliza exclusivamente los Categoria_ID y Subcategoria_ID listados arriba.
- Nunca inventes categorías, subcategorías ni identificadores.
- Verifica que Subcategoria_ID pertenezca al Categoria_ID elegido.
- Si no existe una categoría o subcategoría adecuada, deja Categoria_ID y/o Subcategoria_ID vacíos.

## 9. Formato obligatorio del resultado

Genera exactamente la cantidad de productos solicitada, siempre que existan suficientes productos reales y verificables.

Entrega exclusivamente un bloque de código CSV UTF-8, separado por comas, utilizando exactamente este encabezado:

ID,Nome_PT,Nome_ES,Marca,Modelo,SKU,Preco,Estoque,Descricao_PT,Descricao_ES,Categoria_ID,Subcategoria_ID,URL_Produto,URL_Foto_1,URL_Foto_2,URL_Foto_3

Reglas:

- ID secuencial únicamente para numerar las filas del CSV; no es un identificador del catálogo.
- SKU OBLIGATORIO: antes de seleccionar cada producto, investiga y verifica su código comercial real (SKU del fabricante, número de pieza MPN, referencia oficial o código de modelo exacto si identifica inequívocamente la variante). Si no encuentras un código verificable, busca otro producto. No entregues filas con SKU vacío, repetido, genérico, inventado ni derivado del ID secuencial. Conserva letras, guiones y ceros iniciales del código original. Si dos variantes comparten un código, busca una referencia oficial que las distinga.
- Nome_PT y Descricao_PT en portugués brasileño.
- Nome_ES y Descricao_ES en español.
- Descripciones completas con características técnicas y comerciales verificadas.
- Precios PYG expresados en números enteros.
- Precios BRL y USD expresados en centavos enteros.
- Sin símbolos monetarios ni separadores de miles.
- Inventario vacío cuando no esté confirmado.
- Categoria_ID y Subcategoria_ID exactos del catálogo (o vacíos si no aplica).
- URL_Produto con la página original del producto (obligatoria siempre que exista).
- Textos y URLs que contengan comas entre comillas dobles.
- Escapa las comillas internas según el estándar CSV.
- Mantén siempre las tres columnas de fotografías.
- No agregues columnas adicionales.
- No incluyas explicaciones fuera del CSV.
- No inventes productos para completar la cantidad solicitada.

## 10. Revisión final obligatoria

Antes de entregar el resultado, comprueba:

- Cantidad de productos.
- Ausencia de duplicados y presencia de un SKU real, verificable, no vacío y distinto en cada fila.
- Exactitud de marcas y modelos.
- Características técnicas.
- Medidas, colores y variantes.
- Precios y moneda.
- Clasificación correcta con Categoria_ID y Subcategoria_ID existentes.
- Presencia de URL_Produto.
- Correspondencia de las fotografías.
- Validez de las URLs.
- Traducciones.
- Estructura de las 16 columnas del CSV.`
  }, [topic, qty, photos, currency, categoryCatalogText, t])

  useEffect(() => {
    setCopied(false)
  }, [generatedPrompt])

  useEffect(() => {
    if (!copied) return
    const checkClipboard = async () => {
      if (!navigator.clipboard?.readText) return
      try {
        const permission = await navigator.permissions.query({ name: 'clipboard-read' as PermissionName })
        if (permission.state !== 'granted') return
        const text = await navigator.clipboard.readText()
        if (text !== generatedPrompt) setCopied(false)
      } catch {
        // Clipboard access is restricted on some browsers and local HTTP.
      }
    }
    window.addEventListener('focus', checkClipboard)
    return () => window.removeEventListener('focus', checkClipboard)
  }, [copied, generatedPrompt])

  async function copyPrompt() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(generatedPrompt)
      } else {
        const field = document.createElement('textarea')
        field.value = generatedPrompt
        field.style.position = 'fixed'
        field.style.opacity = '0'
        document.body.appendChild(field)
        try {
          field.select()
          field.setSelectionRange(0, field.value.length)
          if (!document.execCommand('copy')) throw new Error('Copy failed')
        } finally {
          field.remove()
        }
      }
      setCopied(true)

    } catch {
      setCopied(false)
    }
  }

  const parsedRows = useMemo<ParsedRow[]>(() => {
    const lines = raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)

    if (!lines.length) return []
    const sep: ',' | ';' = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ','
    const firstCells = parseCsvLine(lines[0], sep).map(normalizeHeader)

    const hasHeader = firstCells.some((c) =>
      [
        'name',
        'nome',
        'nombre',
        'nome_pt',
        'nome_es',
        'preco',
        'preco_pyg',
        'preco_brl',
        'price',
        'precio',
      ].includes(c),
    )

    if (!hasHeader) {
      return lines
        .map((line, index) => {
          const [name = '', brand = '', sku = '', price = '0', stock = '0', imagesCell = ''] =
            parseCsvLine(line, sep)
          const images = imagesCell
            .split('|')
            .map((u) => u.trim())
            .filter((u) => /^https?:\/\//i.test(u))
          return {
            id: String(index + 1),
            name,
            brand,
            model: '',
            description: '',
            sku: importSku(sku, brand, '', name),
            categoryId: '',
            subcategoryId: null,
            productUrl: null,
            salePrice: Math.max(0, Math.round(Number(price) || 0)),
            stock: Math.max(0, Math.round(Number(stock) || 0)),
            images,
          }
        })
        .filter((r) => r.name.length > 0)
    }

    const findCol = (...candidates: string[]) =>
      firstCells.findIndex((c) => candidates.some((k) => c === k || c.startsWith(k + '_')))

    const idxNamePt = findCol('nome_pt', 'name_pt')
    const idxNameEs = findCol('nome_es', 'name_es', 'nombre_es')
    const idxName = findCol('nome', 'name', 'nombre')
    const idxCat = firstCells.findIndex((c) => ['categoria_id', 'category_id'].includes(c))
    const idxSubcat = firstCells.findIndex((c) => ['subcategoria_id', 'subcategory_id'].includes(c))
    const idxBrand =
      findCol('marca', 'brand') >= 0
        ? findCol('marca', 'brand')
        : idxCat < 0
          ? findCol('categoria', 'category')
          : -1
    const idxModel = findCol('volume', 'modelo', 'model')
    const idxDescPt = findCol('descricao_pt', 'description_pt')
    const idxDescEs = findCol('descricao_es', 'description_es', 'descripcion_es')
    const idxDesc = findCol('descricao', 'description', 'descripcion')
    const idxSku = findCol('sku', 'codigo')
    const idxPrice = findCol('preco', 'price', 'precio')
    const idxStock = findCol('stock', 'estoque', 'cantidad')
    const idxProductUrl = firstCells.findIndex((c) =>
      ['url_produto', 'product_url', 'url_referencia', 'link_produto', 'url_product'].includes(c),
    )
    const idxImages = firstCells
      .map((c, idx) => ({ c, idx }))
      .filter(
        ({ c }) =>
          c.startsWith('url_foto') ||
          c.startsWith('foto') ||
          c.startsWith('image') ||
          c.startsWith('imagem') ||
          c.startsWith('imagen'),
      )
      .map(({ idx }) => idx)

    return lines
      .slice(1)
      .map((line, index) => {
        const cells = parseCsvLine(line, sep)
        const images = idxImages
          .flatMap((idx) => (cells[idx] ?? '').split('|'))
          .map((u) => u.trim())
          .filter((u) => /^https?:\/\//i.test(u))

        const rawPrice = idxPrice >= 0 ? (cells[idxPrice] ?? '0').replace(/[^\d.-]/g, '') : '0'
        const rawStock = idxStock >= 0 ? (cells[idxStock] ?? '0').replace(/[^\d.-]/g, '') : '0'

        const namePt = idxNamePt >= 0 ? (cells[idxNamePt] ?? '') : ''
        const nameEs = idxNameEs >= 0 ? (cells[idxNameEs] ?? '') : ''
        const fallbackName = idxName >= 0 ? (cells[idxName] ?? '') : ''
        const mainName =
          (language === 'es' ? nameEs || namePt : namePt || nameEs) || fallbackName

        const descPt = idxDescPt >= 0 ? (cells[idxDescPt] ?? '') : ''
        const descEs = idxDescEs >= 0 ? (cells[idxDescEs] ?? '') : ''
        const fallbackDesc = idxDesc >= 0 ? (cells[idxDesc] ?? '') : ''
        const mainDesc =
          (language === 'es' ? descEs || descPt : descPt || descEs) || fallbackDesc

        const translations: Partial<Record<Language, { name?: string; description?: string }>> = {}
        if (namePt || descPt) {
          translations['pt-BR'] = {
            ...(namePt ? { name: namePt } : {}),
            ...(descPt ? { description: descPt } : {}),
          }
        }
        if (nameEs || descEs) {
          translations.es = {
            ...(nameEs ? { name: nameEs } : {}),
            ...(descEs ? { description: descEs } : {}),
          }
        }

        const rawCat = idxCat >= 0 ? (cells[idxCat] ?? '').trim() : ''
        const rawSub = idxSubcat >= 0 ? (cells[idxSubcat] ?? '').trim() : ''
        let validCatId = ''
        let validSubId: string | null = null
        if (rawCat) {
          const foundCat = categories.find((c) => c.id === rawCat && c.active !== false)
          if (foundCat) {
            if (!foundCat.parentId) validCatId = foundCat.id
            else {
              validCatId = foundCat.parentId
              validSubId = foundCat.id
            }
          }
        }
        if (rawSub && validCatId) {
          const foundSub = categories.find(
            (c) => c.id === rawSub && c.parentId === validCatId && c.active !== false,
          )
          if (foundSub) validSubId = foundSub.id
        }

        const rawProdUrl = idxProductUrl >= 0 ? (cells[idxProductUrl] ?? '').trim() : ''
        const productUrl = /^https?:\/\//i.test(rawProdUrl) ? rawProdUrl : null

        return {
          id: String(index + 1),
          name: mainName,
          brand: idxBrand >= 0 ? (cells[idxBrand] ?? '') : '',
          model: idxModel >= 0 ? (cells[idxModel] ?? '') : '',
          description: mainDesc,
          sku: importSku(idxSku >= 0 ? (cells[idxSku] ?? '') : '', idxBrand >= 0 ? (cells[idxBrand] ?? '') : '', idxModel >= 0 ? (cells[idxModel] ?? '') : '', namePt || nameEs || fallbackName),
          categoryId: validCatId,
          subcategoryId: validSubId,
          productUrl,
          salePrice: Math.max(0, Math.round(Number(rawPrice) || 0)),
          stock: Math.max(0, Math.round(Number(rawStock) || 0)),
          images,
          ...(Object.keys(translations).length ? { translations } : {}),
        }
      })
      .filter((r) => r.name.length > 0)
  }, [raw, language, categories])

  async function resolveRowImages(row: ParsedRow, forceExtract = false) {
    if (!row.productUrl && row.images.length === 0) return
    setRowMedia((prev) => ({
      ...prev,
      [row.id]: {
        images: prev[row.id]?.images ?? row.images,
        sources: prev[row.id]?.sources ?? [],
        loading: true,
        blocked: false,
      },
    }))
    try {
      const res = await api.importData.resolveImages({
        productUrl: row.productUrl,
        imageUrls: row.images,
        storeLocally: false,
        forceExtract,
      })
      setRowMedia((prev) => ({
        ...prev,
        [row.id]: {
          images: res.images.map((i) => i.url),
          sources: res.images.map((i) => ({
            url: i.url,
            originalUrl: i.originalUrl,
            source: i.source,
          })),
          loading: false,
          blocked: res.blocked,
        },
      }))
    } catch {
      setRowMedia((prev) => ({
        ...prev,
        [row.id]: {
          images: prev[row.id]?.images ?? row.images,
          sources: prev[row.id]?.sources ?? [],
          loading: false,
          blocked: false,
        },
      }))
    }
  }

  useEffect(() => {
    setRowMedia({})
    for (const row of parsedRows) {
      if (row.productUrl || row.images.length > 0) {
        void resolveRowImages(row, false)
      }
    }
  }, [parsedRows])

  async function uploadRowPhoto(rowId: string, file: File) {
    if (!file.type.startsWith('image/')) return
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject())
      reader.onerror = () => reject()
      reader.readAsDataURL(file)
    })
    const { url } = await api.importData.uploadImage(dataUrl)
    setRowMedia((prev) => {
      const cur = prev[rowId] ?? { images: [], sources: [], loading: false, blocked: false }
      return {
        ...prev,
        [rowId]: {
          ...cur,
          images: [url, ...cur.images],
          sources: [{ url, source: 'upload' }, ...cur.sources],
        },
      }
    })
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    setFileName(file.name)
    setRaw(text)
    setCategoryOverrides({})
    setResult(null)
    setError(null)
  }

  async function submit() {
    if (!parsedRows.length || busy) return
    setBusy(true)
    setResult(null)
    setError(null)
    try {
      const res = await api.importData.products(
        parsedRows.map((row) => {
          const ov = categoryOverrides[row.id]
          const effCat = ov ? ov.categoryId : row.categoryId
          const effSub = ov ? ov.subcategoryId || null : row.subcategoryId
          const media = rowMedia[row.id]
          const effImages = media ? media.images : row.images
          return {
            name: row.name,
            brand: row.brand,
            model: row.model,
            description: row.description,
            sku: row.sku,
            categoryId: effCat,
            subcategoryId: effSub,
            productUrl: row.productUrl,
            salePrice: row.salePrice,
            stock: row.stock,
            images: effImages,
            ...(media?.sources.length ? { imageSources: media.sources } : {}),
            ...(row.translations ? { translations: row.translations } : {}),
          }
        }),
        publish,
        storeLocally,
      )
      setResult(
        t('import.result')
          .replace('{{imported}}', String(res.imported))
          .replace('{{skipped}}', String(res.skipped)),
      )
      setRaw('')
      setFileName('')
      setCategoryOverrides({})
      if (fileInputRef.current) fileInputRef.current.value = ''
    } catch {
      setError(t('import.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="dashboard-page mn-import">
      <style>{`
@media(max-width:640px){
.mn-import{min-width:0;gap:.75rem}
.mn-import .ds-page-head{gap:.5rem;flex-wrap:wrap}
.mn-import .ds-page-head h1{font-size:1.2rem}
.mn-import .ds-page-head .ds-btn{font-size:.8rem;padding:.45rem .65rem}
.mn-import .card{padding:.75rem;min-width:0}
.mn-import .ds-prompt-box summary{display:flex;align-items:center;gap:.5rem;cursor:pointer}
.mn-import .ds-prompt-box summary::after{content:'+';margin-inline-start:auto}
.mn-import .ds-prompt-box[open] summary::after{content:'−'}
.mn-import .mn-prompt-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:.5rem!important}
.mn-import .mn-prompt-grid > :first-child{grid-column:1/-1}
.mn-import .ds-field,.mn-import textarea{min-width:0;width:100%;box-sizing:border-box}
.mn-import .ds-file-row,.mn-import .ds-logo-row{flex-wrap:wrap;gap:.5rem}
.mn-import .ds-file-name{overflow-wrap:anywhere;min-width:0}
.mn-import .mn-import-preview{min-width:0;max-width:100%}
.mn-import .mn-import-preview .ds-table,.mn-import .mn-import-preview .ds-scroll{border:0!important;background:transparent!important;box-shadow:none!important;padding:0!important;border-radius:0!important}
.mn-import .mn-import-preview tbody tr{background:var(--color-surface,Canvas)}
.mn-import .mn-import-preview .mn-category-fields{display:grid!important;grid-template-columns:minmax(0,1fr);gap:.5rem!important}
.mn-import .mn-import-preview .mn-category-fields select{font:inherit!important;font-size:.875rem!important;border:1px solid var(--color-border,#cbd5e1);border-radius:12px;background:var(--color-surface,Canvas);color:var(--color-text,CanvasText);padding:.65rem .75rem;min-height:44px;box-sizing:border-box}
.mn-import .mn-import-preview .mn-category-fields select:focus-visible{outline:2px solid var(--color-primary,currentColor);outline-offset:2px}

.mn-import .mn-import-preview .ds-table,.mn-import .mn-import-preview .ds-scroll{min-width:0;max-width:100%;overflow:visible}
.mn-import .mn-import-preview table{display:block;width:100%;min-width:0!important}
.mn-import .mn-import-preview thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.mn-import .mn-import-preview tbody{display:grid;gap:.75rem;width:100%}
.mn-import .mn-import-preview tbody tr{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:.65rem;padding:.75rem;border:1px solid var(--color-border);border-radius:12px;min-width:0}
.mn-import .mn-import-preview tbody td{display:block;min-width:0;max-width:100%;padding:0!important;border:0;white-space:normal!important;overflow-wrap:anywhere}
.mn-import .mn-import-preview tbody td::before{display:block;font-size:.75rem;opacity:.75;margin-bottom:.25rem}
.mn-import .mn-import-preview tbody td:nth-child(1)::before{content:${JSON.stringify(t('products.name'))}}
.mn-import .mn-import-preview tbody td:nth-child(2)::before{content:${JSON.stringify(t('products.brand'))}}
.mn-import .mn-import-preview tbody td:nth-child(3)::before{content:${JSON.stringify(t('products.category'))}}
.mn-import .mn-import-preview tbody td:nth-child(4)::before{content:${JSON.stringify(t('products.sku'))}}
.mn-import .mn-import-preview tbody td:nth-child(5)::before{content:${JSON.stringify(t('products.price'))}}
.mn-import .mn-import-preview tbody td:nth-child(6)::before{content:${JSON.stringify(t('products.stock'))}}
.mn-import .mn-import-preview tbody td:nth-child(7)::before{content:${JSON.stringify(t('import.imagesCount'))}}
.mn-import .mn-import-preview tbody td:nth-child(8)::before{content:${JSON.stringify(t('common.actions'))}}
.mn-import .mn-import-preview tbody td:first-child,.mn-import .mn-import-preview tbody td:nth-child(3),.mn-import .mn-import-preview tbody td:last-child{grid-column:1/-1}
.mn-import .mn-import-preview .ds-name{display:flex;align-items:center;gap:.5rem;white-space:normal;min-width:0;overflow-wrap:anywhere}
.mn-import .mn-import-preview select{width:100%;max-width:100%!important;min-width:0;min-height:40px}
.mn-import .mn-import-preview tbody td:last-child button{width:100%}
.mn-import .mn-import-preview dialog{max-width:calc(100vw - 24px);box-sizing:border-box;overflow-wrap:anywhere}
.mn-import .mn-import-preview .ds-logo-row>*{min-width:0;max-width:100%}
.mn-import .mn-import-actions{display:grid!important;gap:.75rem!important}
.mn-import .mn-import-actions > div{display:grid!important;gap:.5rem!important}
.mn-import .mn-import-actions > button{width:100%;justify-content:center}
.mn-import .mn-import-actions.is-empty{display:none!important}
.mn-import .ds-note{font-size:.8rem}
}
`}</style>
      <div className="ds-page-head">
        <h1>{t('import.title')}</h1>
        <Link className="ds-btn quiet" to="/products">
          {t('products.title')}
          <ArrowUpRight size={17} />
        </Link>
      </div>

      {/* Passo 1: Gerador de prompt opcional */}
      <details className="card ds-prompt-box">
        <summary>
          <Sparkles size={18} />
          <span>{t('import.promptTitle')}</span>
        </summary>
        <div className="ds-form" style={{ marginTop: '0.875rem' }}>
          <div
            className="mn-prompt-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '0.75rem',
            }}
          >
            <Field
              id="prompt-topic"
              label={t('import.promptTopic')}
              placeholder={t('import.promptTopicPlaceholder')}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
            <Field
              id="prompt-qty"
              type="number"
              min={1}
              max={50}
              label={t('import.promptQty')}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
            <Field
              id="prompt-photos"
              type="number"
              min={1}
              max={3}
              label={t('import.promptPhotos')}
              value={photos}
              onChange={(e) => setPhotos(e.target.value)}
            />
            <div className="ds-field">
              <label htmlFor="prompt-curr">{t('plans.currency')}</label>
              <div>
                <select
                  id="prompt-curr"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as Currency)}
                >
                  <option value="PYG">PYG</option>
                  <option value="BRL">BRL</option>
                  <option value="USD">USD</option>
                </select>
              </div>
            </div>
          </div>
          <div className="ds-field">
            <label htmlFor="prompt-output">{t('import.promptTitle')}</label>
            <div>
              <textarea id="prompt-output" rows={6} readOnly value={generatedPrompt} />
            </div>
          </div>
          <div
            className="ds-form-actions"
            style={{ justifyContent: 'space-between', alignItems: 'center' }}
          >
            <span />
            <Button className="secondary" style={copied ? { background: '#15803d', borderColor: '#15803d', color: '#fff' } : undefined} onClick={() => void copyPrompt()}>
              {copied ? <Check size={17} /> : <Copy size={17} />}
              {copied ? t('import.promptCopied') : t('import.promptCopy')}
            </Button>
          </div>
        </div>
      </details>

      {/* Passo 2: Carregar CSV */}
      <div className="card ds-form">
        <p className="ds-note">{language === 'es' ? 'Elige un archivo CSV o pega su contenido abajo.' : 'Escolha um arquivo CSV ou cole seu conteúdo abaixo.'}</p>

        <div className="ds-file-row">
          <input
            ref={fileInputRef}
            id="csv-file"
            className="sr-only"
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => void handleFile(e)}
          />
          <Button className="secondary" onClick={() => fileInputRef.current?.click()}>
            <FileSpreadsheet size={17} />
            {t('import.fileLabel')}
          </Button>
          {fileName && <span className="ds-file-name">{fileName}</span>}
        </div>

        <div className="ds-field">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '.5rem', flexWrap: 'wrap' }}>
            <label htmlFor="csv-input">{language === 'es' ? 'Pegar CSV' : 'Colar CSV'}</label>
            <Button
              type="button"
              className="quiet"
              disabled={busy || (!raw && !fileName)}
              onClick={() => {
                setRaw('')
                setFileName('')
                setCategoryOverrides({})
                setRowMedia({})
                setManualUrlDrafts({})
                setResult(null)
                setError(null)
                if (fileInputRef.current) fileInputRef.current.value = ''
              }}
            >
              <X size={16} />
              {language === 'es' ? 'Limpiar CSV' : 'Limpar CSV'}
            </Button>
          </div>
          <div>
            <textarea
              id="csv-input"
              rows={4}
              placeholder={language === 'es' ? 'Pega aquí el contenido del CSV' : 'Cole aqui o conteúdo do CSV'}
              value={raw}
              onChange={(e) => {
                setRaw(e.target.value)
                setResult(null)
                setError(null)
              }}
            />
          </div>
        </div>
      </div>

      {raw.trim() && <div className="card ds-form" role="status" style={{padding:'.75rem',gap:'.35rem'}}>
        <strong>{parsedRows.length} {language === 'es' ? 'productos reconocidos' : 'produtos reconhecidos'}</strong>
        {parsedRows.length === 0 && <p>{language === 'es' ? 'Revisa el formato CSV y los nombres de productos.' : 'Revise o formato CSV e os nomes dos produtos.'}</p>}
        {parsedRows.length > 0 && (() => {
          const pending = parsedRows.filter(r => !(categoryOverrides[r.id]?.categoryId ?? r.categoryId) || !r.salePrice || !(rowMedia[r.id]?.images ?? r.images).length).length
          return pending > 0 ? <small>{pending} {language === 'es' ? 'productos para revisar: categoría, precio o imágenes.' : 'produtos para revisar: categoria, preço ou imagens.'}</small> : null
        })()}
      </div>}
      {/* Passo 3: Pré-visualização do CSV e ação de importar */}
      {parsedRows.length > 0 && (
        <>
          <h2>
            {t('import.preview')} ({parsedRows.length})
          </h2>
          <div className="mn-import-preview"><DataTable
            rows={parsedRows}
            columns={[
              [
                'products.name',
                (r) => {
                  const imgs = rowMedia[r.id]?.images ?? r.images
                  return (
                    <strong className="ds-name">
                      <Thumb src={imgs[0]} alt={r.name} />
                      {r.name}
                    </strong>
                  )
                },
              ],
              ['products.brand', (r) => r.brand || '—'],
              [
                'products.category',
                (r) => {
                  const ov = categoryOverrides[r.id]
                  const effCat = ov ? ov.categoryId : r.categoryId
                  const effSub = ov ? ov.subcategoryId : (r.subcategoryId ?? '')
                  const mainCats = categories.filter((c) => !c.parentId && c.active !== false)
                  const subCats = categories.filter(
                    (c) => c.parentId === effCat && c.active !== false,
                  )
                  const catLabel = (c: Category) => c.translations?.[language]?.name || c.name
                  return (
                    <div
                      className="mn-category-fields"
                      style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        aria-label={t('products.category')}
                        value={effCat}
                        onChange={(e) =>
                          setCategoryOverrides((prev) => ({
                            ...prev,
                            [r.id]: { categoryId: e.target.value, subcategoryId: '' },
                          }))
                        }
                        style={{ maxWidth: '140px', fontSize: '0.78rem' }}
                      >
                        <option value="">{t('import.pendingCategory')}</option>
                        {mainCats.map((c) => (
                          <option key={c.id} value={c.id}>
                            {catLabel(c)}
                          </option>
                        ))}
                      </select>
                      {effCat && (
                        <select
                          aria-label={t('products.subcategory')}
                          value={effSub}
                          onChange={(e) =>
                            setCategoryOverrides((prev) => ({
                              ...prev,
                              [r.id]: { categoryId: effCat, subcategoryId: e.target.value },
                            }))
                          }
                          style={{ maxWidth: '140px', fontSize: '0.78rem' }}
                        >
                          <option value="">—</option>
                          {subCats.map((s) => (
                            <option key={s.id} value={s.id}>
                              {catLabel(s)}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )
                },
              ],
              ['products.sku', (r) => r.sku || '—'],
              [
                'products.price',
                (r) => formatAmount(r.salePrice, currency, language === 'es' ? 'es-PY' : 'pt-BR'),
              ],
              ['products.stock', (r) => r.stock],
              [
                'import.imagesCount',
                (r) => {
                  const media = rowMedia[r.id]
                  const imgs = media?.images ?? r.images
                  return (
                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span>
                        {media?.loading
                          ? t('import.resolving')
                          : media?.blocked && !imgs.length
                            ? t('import.blockedNotice')
                            : imgs.length || t('import.noImagesFound')}
                      </span>
                      {r.productUrl && (
                        <>
                          <button
                            type="button"
                            className="ds-icon"
                            title={t('import.resolveAgain')}
                            aria-label={t('import.resolveAgain')}
                            disabled={media?.loading}
                            onClick={() => void resolveRowImages(r, true)}
                          >
                            <RefreshCw size={14} />
                          </button>
                          <a
                            className="ds-icon"
                            href={r.productUrl}
                            target="_blank"
                            rel="noreferrer"
                            title={t('import.openPage')}
                            aria-label={t('import.openPage')}
                          >
                            <ExternalLink size={14} />
                          </a>
                        </>
                      )}
                    </div>
                  )
                },
              ],
            ]}
            details={(r) => {
              const media = rowMedia[r.id]
              const imgs = media?.images ?? r.images
              const draftUrl = manualUrlDrafts[r.id] ?? ''
              return (
                <div className="ds-form">
                  <h3>{r.name}</h3>
                  <p>
                    {r.brand} {r.model ? `· ${r.model}` : ''}
                  </p>
                  <p>{r.description}</p>
                  {r.productUrl && (
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <a
                        className="ds-btn quiet"
                        href={r.productUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ExternalLink size={15} />
                        {t('import.openPage')}
                      </a>
                      <Button
                        className="secondary"
                        disabled={media?.loading}
                        onClick={() => void resolveRowImages(r, true)}
                      >
                        <RefreshCw size={15} />
                        {t('import.resolveAgain')}
                      </Button>
                    </div>
                  )}
                  <div className="sf-import-thumbs">
                    {imgs.map((url, idx) => (
                      <div key={`${url}-${idx}`} className="sf-import-thumb-card">
                        <img src={url} alt={`${r.name} ${idx + 1}`} />
                        <div className="sf-import-thumb-actions">
                          <button
                            type="button"
                            className={idx === 0 ? 'is-primary' : ''}
                            onClick={() =>
                              setRowMedia((prev) => {
                                const cur = prev[r.id] ?? {
                                  images: imgs,
                                  sources: [],
                                  loading: false,
                                  blocked: false,
                                }
                                const nextImgs = [url, ...cur.images.filter((_, i) => i !== idx)]
                                return { ...prev, [r.id]: { ...cur, images: nextImgs } }
                              })
                            }
                          >
                            {t('import.setPrimary')}
                          </button>
                          <button
                            type="button"
                            aria-label={t('common.delete')}
                            onClick={() =>
                              setRowMedia((prev) => {
                                const cur = prev[r.id] ?? {
                                  images: imgs,
                                  sources: [],
                                  loading: false,
                                  blocked: false,
                                }
                                return {
                                  ...prev,
                                  [r.id]: {
                                    ...cur,
                                    images: cur.images.filter((_, i) => i !== idx),
                                  },
                                }
                              })
                            }
                          >
                            <X size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="ds-logo-row">
                    <div className="ds-field" style={{ flex: 1 }}>
                      <label htmlFor={`manual-img-${r.id}`}>{t('import.addImageUrl')}</label>
                      <div>
                        <input
                          id={`manual-img-${r.id}`}
                          type="url"
                          placeholder="https://..."
                          value={draftUrl}
                          onChange={(e) =>
                            setManualUrlDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))
                          }
                        />
                      </div>
                    </div>
                    <Button
                      className="secondary"
                      disabled={!/^https?:\/\//i.test(draftUrl.trim())}
                      onClick={() => {
                        const clean = draftUrl.trim()
                        if (!clean) return
                        setRowMedia((prev) => {
                          const cur = prev[r.id] ?? {
                            images: imgs,
                            sources: [],
                            loading: false,
                            blocked: false,
                          }
                          return {
                            ...prev,
                            [r.id]: {
                              ...cur,
                              images: [...cur.images, clean],
                              sources: [...cur.sources, { url: clean, originalUrl: clean, source: 'direct' }],
                            },
                          }
                        })
                        setManualUrlDrafts((prev) => ({ ...prev, [r.id]: '' }))
                      }}
                    >
                      <Plus size={15} />
                      {t('import.addImageUrl')}
                    </Button>
                    <label className="ds-btn quiet" style={{ cursor: 'pointer' }}>
                      <Upload size={15} />
                      <span>{t('import.uploadPhoto')}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          e.target.value = ''
                          if (f) void uploadRowPhoto(r.id, f)
                        }}
                      />
                    </label>
                  </div>
                </div>
              )
            }}
          /></div>
        </>
      )}

      <div
        className={'card mn-import-actions' + (!parsedRows.length ? ' is-empty' : '')}
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
          <label className="permission-item">
            <input
              type="checkbox"
              checked={publish}
              onChange={(e) => setPublish(e.target.checked)}
            />
            <span>{t('import.publishOnImport')}</span>
          </label>
          <label className="permission-item">
            <input
              type="checkbox"
              checked={storeLocally}
              onChange={(e) => setStoreLocally(e.target.checked)}
            />
            <span>{t('import.storeLocally')}</span>
          </label>
        </div>
        <Button disabled={busy || !parsedRows.length} onClick={() => void submit()}>
          <Upload size={17} />
          {t(busy ? 'common.loading' : 'import.submit')}{!busy && parsedRows.length > 0 ? ' (' + parsedRows.length + ')' : ''}
        </Button>
      </div>

      {error && <p role="alert">{error}</p>}
      {result && (
        <div
          className="ds-note"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            borderColor: 'var(--color-success)',
            color: 'var(--color-success)',
            background: 'var(--color-success-soft)',
          }}
        >
          <strong>{result}</strong>
          <Link className="ds-btn quiet" to="/products">
            {t('products.title')}
            <ArrowUpRight size={16} />
          </Link>
        </div>
      )}
    </section>
  )
}
