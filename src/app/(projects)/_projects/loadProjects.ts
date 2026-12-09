import { env } from '../../../env'
import { fetchJson, isAccessDenied, parseResponse } from '../../../shared/lib/fetchJson'
import { simulatePreview, type PreviewState } from '../../../shared/lib/preview'
import { projectsResponseSchema, type Project } from './schema'
import sample from './sample.json'

export type ProjectsResult = { kind: 'ready'; projects: Project[] } | { kind: 'denied' }

export const PROJECTS_REVALIDATE_SECONDS = 30

export async function loadProjects(preview: PreviewState | undefined): Promise<ProjectsResult> {
  try {
    return { kind: 'ready', projects: await fetchProjects(preview) }
  } catch (error) {
    if (isAccessDenied(error)) return { kind: 'denied' }
    throw error
  }
}

async function fetchProjects(preview: PreviewState | undefined): Promise<Project[]> {
  if (preview && env.NODE_ENV === 'development') return simulatePreview(preview, [])
  const { projects } = env.PROJECTS_API_URL
    ? await fetchJson(env.PROJECTS_API_URL, projectsResponseSchema, {
        next: { revalidate: PROJECTS_REVALIDATE_SECONDS }
      })
    : parseResponse(projectsResponseSchema, sample)
  return projects
}
