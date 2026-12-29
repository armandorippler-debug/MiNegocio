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
}: {
  available: Permission[]
  selected: string[]
  disabled?: boolean
  onToggle?: (p: Permission) => void
}) {
  const { t } = useI18n()

  const grouped = GROUP_ORDER.map((group) => ({
    group,
    items: available.filter((p) => classifyPermission(p) === group),
  })).filter((g) => g.items.length > 0)

  return (
    <div className="ds-perm-sections">
      {grouped.map(({ group, items }) => (
        <div key={group}>
          <h5 className="ds-perm-section-title">
            <span>{t(`rights.${group}`)}</span>
            <span>({items.length})</span>
          </h5>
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
                  <span>{t('rights.' + p.replaceAll('.', '_'))}</span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
