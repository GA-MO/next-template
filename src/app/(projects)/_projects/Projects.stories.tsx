import preview from '#storybook/preview'
import { expect, fn } from 'storybook/test'
import { parseResponse } from '../../../shared/lib/fetchJson'
import { projectsResponseSchema, type Project } from './schema'
import { ProjectsFailed, ProjectsNoAccess, ProjectsSkeleton } from './ProjectsStates'
import { ProjectsView } from './ProjectsView'
import sample from './sample.json'

const { projects: SAMPLE } = parseResponse(projectsResponseSchema, sample)

const LONG_TEXT: Project[] = [
  {
    id: 'long_th',
    name: 'ระบบบริหารจัดการเอกสารสัญญาและใบแจ้งหนี้สำหรับฝ่ายจัดซื้อจัดจ้างทุกสาขาทั่วประเทศ',
    client: 'บริษัท ตัวอย่างการค้าระหว่างประเทศ จำกัด (มหาชน)',
    owner: 'สมชาย ใจดีมากเป็นพิเศษ',
    status: 'blocked',
    progress: 12.5,
    dueDate: '2027-03-31'
  },
  {
    id: 'long_en',
    name: 'Consolidated procurement, invoicing and contract lifecycle management for every regional branch',
    client: 'International Trading and Distribution Holdings Public Company Limited',
    owner: 'Alexandra Montgomery-Fitzgerald',
    status: 'on_track',
    progress: 99.6,
    dueDate: '2026-12-31'
  }
]

const onRetry = fn()

const meta = preview.meta({
  title: 'Pages/Projects',
  component: ProjectsView,
  args: { projects: SAMPLE },
  parameters: { layout: 'padded' }
})

export const Ready = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { name: 'Projects' })).toBeVisible()
    await expect(canvas.getByText(`${SAMPLE.length} of ${SAMPLE.length}`)).toBeVisible()
  }
})

export const Search = meta.story({
  play: async ({ canvas, userEvent }) => {
    const search = canvas.getByRole<HTMLInputElement>('searchbox', { name: 'Search projects' })
    await userEvent.type(search, 'Hrbor')
    await expect(canvas.getByText(`0 of ${SAMPLE.length}`)).toBeVisible()
    await userEvent.click(search)
    search.setSelectionRange(1, 1)
    await userEvent.keyboard('a')
    await expect(search).toHaveValue('Harbor')
    await expect(search.selectionStart).toBe(2)
    await expect(canvas.getByText(`1 of ${SAMPLE.length}`)).toBeVisible()
    await expect(canvas.getByText('Harbor customer portal')).toBeVisible()
  }
})

export const NoProjects = meta.story({
  args: { projects: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('No projects yet')).toBeVisible()
  }
})

export const NoMatch = meta.story({
  parameters: { nextjs: { navigation: { query: { q: 'zzz' } } } },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText('No projects match “zzz”')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Clear search' }))
    await expect(canvas.getByRole('searchbox', { name: 'Search projects' })).toHaveValue('')
    await expect(canvas.getByText(`${SAMPLE.length} of ${SAMPLE.length}`)).toBeVisible()
  }
})

export const LongText = meta.story({ args: { projects: LONG_TEXT } })

export const Loading = meta.story({
  render: () => <ProjectsSkeleton />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Loading projects')).toBeVisible()
    await expect(canvas.getByRole('searchbox', { name: 'Search projects' })).toBeDisabled()
  }
})

export const Failed = meta.story({
  render: () => <ProjectsFailed onRetry={onRetry} retrying={false} />,
  play: async ({ canvas, userEvent }) => {
    onRetry.mockClear()
    await expect(canvas.getByRole('alert')).toHaveTextContent('Could not load projects')
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }))
    await expect(onRetry).toHaveBeenCalledOnce()
  }
})

export const Retrying = meta.story({
  render: () => <ProjectsFailed onRetry={onRetry} retrying />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Retrying' })).toBeDisabled()
  }
})

export const NoAccess = meta.story({
  render: () => <ProjectsNoAccess />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText('You do not have access to projects')).toBeVisible()
    await expect(canvas.queryByRole('button')).not.toBeInTheDocument()
  }
})
