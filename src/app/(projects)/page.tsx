import type { Metadata } from 'next'
import { loadProjects } from './_projects/loadProjects'
import { projectsSearchSchema } from './_projects/schema'
import { ProjectsNoAccess } from './_projects/ProjectsStates'
import { ProjectsView } from './_projects/ProjectsView'

export const metadata: Metadata = { title: 'Projects' }

export default async function ProjectsPage({ searchParams }: PageProps<'/'>) {
  const { state } = projectsSearchSchema.parse(await searchParams)
  const result = await loadProjects(state)
  if (result.kind === 'denied') return <ProjectsNoAccess />
  return <ProjectsView projects={result.projects} />
}
