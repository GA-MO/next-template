import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'
import '../styles.css'

export const metadata: Metadata = {
  title: { default: 'Workspace', template: '%s · Workspace' }
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang='en'>
      <body className='min-h-dvh'>
        <header className='border-b border-border bg-surface'>
          <div className='mx-auto flex h-14 max-w-5xl items-center px-4 sm:px-6'>
            <Link href='/' className='text-sm font-semibold text-fg'>
              Workspace
            </Link>
          </div>
        </header>
        <main className='mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10'>{children}</main>
      </body>
    </html>
  )
}
