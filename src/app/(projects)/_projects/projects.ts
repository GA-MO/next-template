import type { Project, ProjectStatus } from './schema'

export const PROJECT_STATUS = {
  on_track: { label: 'On track', tone: 'bg-success-soft text-success' },
  at_risk: { label: 'At risk', tone: 'bg-warning-soft text-warning' },
  blocked: { label: 'Blocked', tone: 'bg-danger-soft text-danger' },
  done: { label: 'Done', tone: 'bg-surface-muted text-fg-muted' }
} as const

export function filterProjects(projects: readonly Project[], query: string): Project[] {
  const needle = query.trim().toLocaleLowerCase()
  if (!needle) return [...projects]
  return projects.filter((project) =>
    [project.name, project.client, project.owner].some((text) =>
      text.toLocaleLowerCase().includes(needle)
    )
  )
}

export function summarizeProjects(projects: readonly Project[]) {
  const count = (statuses: readonly ProjectStatus[]) =>
    projects.filter((project) => statuses.includes(project.status)).length
  return {
    active: count(['on_track', 'at_risk', 'blocked']),
    onTrack: count(['on_track']),
    behind: count(['at_risk', 'blocked'])
  }
}

const DUE_DATE_FORMAT = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC'
})

export function formatDueDate(isoDate: string): string {
  return DUE_DATE_FORMAT.format(new Date(`${isoDate}T00:00:00Z`))
}
