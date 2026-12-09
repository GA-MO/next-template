'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Button } from '../../../shared/ui/Button/Button'
import { Card, type CardState } from '../../../shared/ui/Card/Card'
import { ProjectList } from './ProjectList'
import { ProjectsLayout, SearchField, Stat, Stats } from './ProjectsLayout'
import { filterProjects, summarizeProjects } from './projects'
import type { Project } from './schema'

export function ProjectsView({ projects }: { projects: readonly Project[] }) {
  const searchParams = useSearchParams()
  const [query, setQuery] = useState(() => searchParams.get('q') ?? '')
  useEffect(() => followNavigations(setQuery), [])
  const visible = filterProjects(projects, query)
  const summary = summarizeProjects(projects)

  const search = (value: string) => {
    setQuery(value)
    writeQueryToUrl(value)
  }

  return (
    <ProjectsLayout
      search={<SearchField value={query} onChange={(event) => search(event.target.value)} />}
    >
      <Stats>
        <Stat title='Active' value={summary.active} hint={`${projects.length} in total`} />
        <Stat title='On track' value={summary.onTrack} hint={onTrackHint(summary)} />
        <Stat title='Behind' value={summary.behind} hint='At risk or blocked' />
      </Stats>
      <Card
        title='All projects'
        description={projects.length > 0 ? `${visible.length} of ${projects.length}` : undefined}
        state={listState(projects.length, visible.length, query, () => search(''))}
      >
        <ProjectList projects={visible} />
      </Card>
    </ProjectsLayout>
  )
}

function followNavigations(setQuery: (value: string) => void): () => void {
  const sync = (event: NavigateEvent) => {
    if (event.navigationType === 'replace') return
    const query = new URL(event.destination.url).searchParams.get('q') ?? ''
    queueMicrotask(() => setQuery(query))
  }
  navigation.addEventListener('navigate', sync)
  return () => navigation.removeEventListener('navigate', sync)
}

function writeQueryToUrl(value: string) {
  const url = new URL(window.location.href)
  if (value) url.searchParams.set('q', value)
  else url.searchParams.delete('q')
  window.history.replaceState(null, '', url)
}

function onTrackHint({ active, onTrack }: { active: number; onTrack: number }): string {
  if (active === 0) return 'Nothing active'
  return `${Math.round((onTrack / active) * 100)}% of active`
}

function listState(
  total: number,
  visible: number,
  query: string,
  clearQuery: () => void
): CardState | undefined {
  if (total === 0)
    return {
      kind: 'empty',
      title: 'No projects yet',
      description: 'Projects your team creates show up here.'
    }
  if (visible === 0)
    return {
      kind: 'empty',
      title: `No projects match “${query.trim()}”`,
      description: 'Try a client or owner name instead.',
      action: (
        <Button variant='secondary' size='sm' onClick={clearQuery}>
          Clear search
        </Button>
      )
    }
  return undefined
}
