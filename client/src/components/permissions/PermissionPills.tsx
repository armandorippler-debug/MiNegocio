import { Check } from 'lucide-react'
import { useI18n } from '../../contexts/I18nContext'
import type { Permission } from '../../../../shared/types'

type GroupKey = 'group_view' | 'group_create' | 'group_edit' | 'group_delete'

const GROUP_ORDER: GroupKey[] = ['group_view', 'group_create', 'group_edit', 'group_delete']

function classifyPermission(key: string): GroupKey {
  if (key.endsWith('.view')) return 'group_view'
  if (key.endsWith('.create') || key.endsWith('.import')) return 'group_create'
  if (
    key.endsWith('.edit') ||
    key.endsWith('.publish') ||
    key.endsWith('.configure') ||
    key.endsWith('.approve') ||
    key.endsWith('.apply') ||
    key.endsWith('.set') ||
    key.endsWith('.move') ||
    key.endsWith('.manage')
  ) {
    return 'group_edit'
  }
  return 'group_delete'
}

export function PermissionPills({
  available,
  selected,
  disabled,
  onToggle,
  collapsible = false,
}: {
  available: Permission[]
  selected: string[]
  disabled?: boolean
  collapsible?: boolean
  onToggle?: (p: Permission) => void
}) {
  const { t, language } = useI18n()

  const grouped = GROUP_ORDER.map((group) => ({
    group,
    items: available.filter((p) => classifyPermission(p) === group),
  })).filter((g) => g.items.length > 0)

  return (
    <div className="ds-perm-sections">
      {grouped.map(({ group, items }) => {
        const Wrapper = collapsible ? "details" : "div"
        const Heading = collapsible ? "summary" : "h5"
        return <Wrapper key={group}>
          <Heading className="ds-perm-section-title">
            <span>{t(`rights.${group}`)}</span>
            <span>({collapsible ? `${items.filter(p => selected.includes(p)).length}/${items.length}` : items.length})</span>
          </Heading>
          <div className="ds-perm-pills">
            {items.map((p) => {
              const granted = selected.includes(p)
              return (
                <button
                  key={p}
                  type="button"
                  disabled={disabled}
                  aria-pressed={granted}
                  className={`ds-perm-pill${granted ? ' is-granted' : ''}`}
                  onClick={() => onToggle?.(p)}
                >
                  {granted && <Check size={12} />}
                  <span>{(() => {
                    const key = 'rights.' + p.replaceAll('.', '_')
                    const label = t(key)
                    if (!collapsible || (label !== key && label !== p && label !== key.slice(7))) return label
                    const [module, action] = p.split('.')
                    const actions: Record<string, string> = language === 'es' ? {view:'Ver',create:'Crear',edit:'Editar',delete:'Eliminar',import:'Importar',configure:'Configurar',manage:'Administrar',publish:'Publicar',approve:'Aprobar',deactivate:'Desactivar'} : {view:'Ver',create:'Criar',edit:'Editar',delete:'Excluir',import:'Importar',configure:'Configurar',manage:'Gerenciar',publish:'Publicar',approve:'Aprovar',deactivate:'Desativar'}
                    const moduleLabel = t(module + '.title')
                    return (actions[action] ?? action) + ' · ' + (moduleLabel === module + '.title' ? module.replaceAll('_',' ') : moduleLabel)
                  })()}</span>
                </button>
              )
            })}
          </div>
        </Wrapper>
      })}
    </div>
  )
}
