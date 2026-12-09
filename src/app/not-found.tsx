import type { Metadata } from 'next'
import Link from 'next/link'
import { Card } from '../shared/ui/Card/Card'

export const metadata: Metadata = { title: 'Page not found' }

export default function NotFound() {
  return (
    <Card
      title='Page not found'
      state={{
        kind: 'empty',
        title: 'This page does not exist',
        description: 'The link may be old or mistyped.',
        action: (
          <Link
            href='/'
            className='text-sm font-medium text-accent hover:text-accent-hover hover:underline'
          >
            Go to projects
          </Link>
        )
      }}
    />
  )
}
