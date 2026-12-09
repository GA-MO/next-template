import preview from '#storybook/preview'
import { useSearchParams } from '@storybook/nextjs-vite/navigation.mock'
import { ReadonlyURLSearchParams } from 'next/navigation'
import { useSyncExternalStore } from 'react'
import { expect, fn, waitFor } from 'storybook/test'
import { parseResponse } from '../../../shared/lib/fetchJson'
import { filterProjects } from './projects'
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

const LINK_FOLLOWED = 'storybook:link-followed'

function subscribeToUrl(onChange: () => void): () => void {
  window.addEventListener('popstate', onChange)
  window.addEventListener(LINK_FOLLOWED, onChange)
  return () => {
    window.removeEventListener('popstate', onChange)
    window.removeEventListener(LINK_FOLLOWED, onChange)
  }
}

function useBrowserSearchParams(): ReadonlyURLSearchParams {
  const search = useSyncExternalStore(subscribeToUrl, () => window.location.search)
  return new ReadonlyURLSearchParams(search)
}

function followLink(query: string) {
  const url = new URL(window.location.href)
  if (query) url.searchParams.set('q', query)
  else url.searchParams.delete('q')
  window.history.pushState(null, '', url)
  window.dispatchEvent(new Event(LINK_FOLLOWED))
}

function urlQuery(): string | null {
  return new URL(window.location.href).searchParams.get('q')
}

function countOf(query: string): string {
  return `${filterProjects(SAMPLE, query).length} of ${SAMPLE.length}`
}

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

export const FollowsTheUrl = meta.story({
  beforeEach: () => {
    const start = new URL(window.location.href)
    start.searchParams.delete('q')
    window.history.replaceState(null, '', start)
    useSearchParams.mockImplementation(useBrowserSearchParams)
    return () => {
      useSearchParams.mockRestore()
      window.history.replaceState(null, '', start)
    }
  },
  play: async ({ canvas, userEvent, step }) => {
    const search = canvas.getByRole<HTMLInputElement>('searchbox', { name: 'Search projects' })

    await step('typing writes the text to the URL', async () => {
      await userEvent.type(search, 'Atlas')
      await expect(search).toHaveValue('Atlas')
      await expect(urlQuery()).toBe('Atlas')
      await expect(canvas.getByText(countOf('Atlas'))).toBeVisible()
    })

    await step('a link to the page without ?q= clears the box', async () => {
      followLink('')
      await waitFor(() => expect(search).toHaveValue(''))
      await expect(canvas.getByText(countOf(''))).toBeVisible()
    })

    await step('Back brings the text back, Forward clears it again', async () => {
      window.history.back()
      await waitFor(() => expect(search).toHaveValue('Atlas'))
      await expect(canvas.getByText(countOf('Atlas'))).toBeVisible()
      window.history.forward()
      await waitFor(() => expect(search).toHaveValue(''))
    })

    await step('a link with ?q= fills the box', async () => {
      followLink('Harbor')
      await waitFor(() => expect(search).toHaveValue('Harbor'))
      await expect(canvas.getByText(countOf('Harbor'))).toBeVisible()
    })

    await step('typing in the middle of a word keeps the caret in place', async () => {
      await userEvent.click(search)
      search.setSelectionRange(3, 3)
      await userEvent.keyboard('xy')
      await expect(search).toHaveValue('Harxybor')
      await expect(search.selectionStart).toBe(5)
      await expect(urlQuery()).toBe('Harxybor')
    })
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
