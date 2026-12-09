import type { ReactNode } from 'react'
import { Card } from '../../../shared/ui/Card/Card'
import { Field, type FieldProps } from '../../../shared/ui/Field/Field'

interface ProjectsLayoutProps {
  search?: ReactNode
  children: ReactNode
}

export function ProjectsLayout({ search, children }: ProjectsLayoutProps) {
  return (
    <div className='flex flex-col gap-6'>
      <div className='flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between'>
        <div>
          <h1 className='text-2xl font-semibold tracking-tight text-fg'>Projects</h1>
          <p className='mt-1 text-sm text-fg-muted'>Delivery status across every client.</p>
        </div>
        {search && <div className='w-full sm:w-2xs'>{search}</div>}
      </div>
      {children}
    </div>
  )
}

function SearchIcon() {
  return (
    <svg aria-hidden viewBox='0 0 16 16' className='size-4' fill='none' stroke='currentColor'>
      <circle cx='7' cy='7' r='4.5' strokeWidth='1.5' />
      <path d='m10.5 10.5 3 3' strokeWidth='1.5' strokeLinecap='round' />
    </svg>
  )
}

export function SearchField(
  props: Omit<FieldProps, 'label' | 'hideLabel' | 'type' | 'placeholder'>
) {
  return (
    <Field
      {...props}
      label='Search projects'
      hideLabel
      type='search'
      placeholder='Search by project, client or owner'
      icon={<SearchIcon />}
    />
  )
}

export function Stats({ children }: { children: ReactNode }) {
  return <div className='grid grid-cols-3 gap-3 sm:gap-4'>{children}</div>
}

interface StatProps {
  title: string
  value: number
  hint: string
}

export function Stat({ title, value, hint }: StatProps) {
  return (
    <Card title={title}>
      <p className='text-2xl font-semibold tracking-tight text-fg tabular-nums sm:text-3xl'>
        {value}
      </p>
      <p className='mt-1 truncate text-sm text-fg-muted max-sm:hidden'>{hint}</p>
    </Card>
  )
}

export const STAT_TITLES = ['Active', 'On track', 'Behind'] as const
