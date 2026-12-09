import { cx } from '../../../shared/lib/cx'
import { Card } from '../../../shared/ui/Card/Card'
import { LIST_CLASS, ROW_CLASS } from './ProjectList'
import { ProjectsLayout, SearchField, STAT_TITLES, Stats } from './ProjectsLayout'

const SKELETON_ROWS = 6

export function ProjectsSkeleton() {
  return (
    <ProjectsLayout search={<SearchField disabled />}>
      <Stats>
        {STAT_TITLES.map((title) => (
          <Card key={title} title={title} state={{ kind: 'loading', skeleton: <StatSkeleton /> }} />
        ))}
      </Stats>
      <Card
        title='All projects'
        description='Loading projects'
        state={{ kind: 'loading', skeleton: <ProjectListSkeleton /> }}
      />
    </ProjectsLayout>
  )
}

interface ProjectsFailedProps {
  onRetry: () => void
  retrying: boolean
}

export function ProjectsFailed({ onRetry, retrying }: ProjectsFailedProps) {
  return (
    <ProjectsLayout search={<SearchField disabled />}>
      <Card
        title='All projects'
        state={{
          kind: 'error',
          title: 'Could not load projects',
          description:
            'The project service did not answer as expected. Try again, and tell the team if it keeps happening.',
          onRetry,
          retrying
        }}
      />
    </ProjectsLayout>
  )
}

export function ProjectsNoAccess() {
  return (
    <ProjectsLayout search={<SearchField disabled />}>
      <Card
        title='All projects'
        state={{
          kind: 'empty',
          title: 'You do not have access to projects',
          description: 'Ask a workspace admin to add you to the projects team.'
        }}
      />
    </ProjectsLayout>
  )
}

function StatSkeleton() {
  return (
    <div>
      <BoneLine height='h-8 sm:h-9' bone='h-6 w-10 sm:h-7' />
      <BoneLine height='mt-1 h-5 max-sm:hidden' bone='h-3 w-3/4' />
    </div>
  )
}

function ProjectListSkeleton() {
  return (
    <ul className={LIST_CLASS}>
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <li key={index} className={ROW_CLASS}>
          <div className='md:col-span-6'>
            <BoneLine height='h-5' bone='h-3 w-1/2' />
            <BoneLine height='h-5' bone='h-3 w-2/3' />
          </div>
          <BoneLine height='h-5 md:col-span-3' bone='h-1.5 w-full' />
          <BoneLine height='h-5 md:col-span-3 md:justify-end' bone='h-3 w-28' />
        </li>
      ))}
    </ul>
  )
}

interface BoneLineProps {
  height: string
  bone: string
}

function BoneLine({ height, bone }: BoneLineProps) {
  return (
    <div className={cx('flex items-center', height)}>
      <div className={cx('rounded-full bg-surface-muted motion-safe:animate-pulse', bone)} />
    </div>
  )
}
