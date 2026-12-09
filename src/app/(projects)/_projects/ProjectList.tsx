import { cx } from '../../../shared/lib/cx'
import { formatDueDate, PROJECT_STATUS } from './projects'
import type { Project } from './schema'

export const ROW_CLASS =
  'flex flex-col gap-2.5 px-5 py-4 md:grid md:grid-cols-12 md:items-center md:gap-6'

export const LIST_CLASS = '-mx-5 -mb-5 divide-y divide-border border-t border-border'

export function ProjectList({ projects }: { projects: readonly Project[] }) {
  return (
    <ul className={LIST_CLASS}>
      {projects.map((project) => (
        <li key={project.id} className={ROW_CLASS}>
          <div className='min-w-0 md:col-span-6'>
            <div className='flex min-w-0 items-center gap-2'>
              <p className='truncate text-sm font-medium text-fg' title={project.name}>
                {project.name}
              </p>
              <StatusBadge status={project.status} />
            </div>
            <p className='truncate text-sm text-fg-muted'>
              {project.client} · {project.owner}
            </p>
          </div>
          <div className='md:col-span-3'>
            <Progress value={project.progress} />
          </div>
          <p className='text-sm whitespace-nowrap text-fg-muted tabular-nums md:col-span-3 md:text-right'>
            Due {formatDueDate(project.dueDate)}
          </p>
        </li>
      ))}
    </ul>
  )
}

function Progress({ value }: { value: number }) {
  const rounded = Math.round(value)
  return (
    <div className='flex items-center gap-3'>
      <div aria-hidden className='h-1.5 flex-1 overflow-hidden rounded-full bg-surface-muted'>
        <div className='h-full rounded-full bg-accent' style={{ width: `${rounded}%` }} />
      </div>
      <span className='w-12 text-right text-sm text-fg-muted tabular-nums'>
        {rounded}% <span className='sr-only'>complete</span>
      </span>
    </div>
  )
}

function StatusBadge({ status }: { status: Project['status'] }) {
  const { label, tone } = PROJECT_STATUS[status]
  return (
    <span
      className={cx(
        'inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        tone
      )}
    >
      {label}
    </span>
  )
}
