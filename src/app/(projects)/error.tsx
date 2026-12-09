'use client'

import { useTransition } from 'react'
import { ProjectsFailed } from './_projects/ProjectsStates'

interface ProjectsErrorProps {
  error: unknown
  retry: () => void
}

export default function ProjectsError({ retry }: ProjectsErrorProps) {
  const [retrying, startRetry] = useTransition()
  return <ProjectsFailed onRetry={() => startRetry(retry)} retrying={retrying} />
}
