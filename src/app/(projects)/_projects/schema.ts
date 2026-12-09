import * as z from 'zod/mini'
import { previewStateSchema } from '../../../shared/lib/preview'

const projectStatusSchema = z.enum(['on_track', 'at_risk', 'blocked', 'done'])

const requiredText = z.string().check(z.trim(), z.minLength(1))

const projectSchema = z.object({
  id: requiredText,
  name: requiredText,
  client: requiredText,
  owner: requiredText,
  status: projectStatusSchema,
  progress: z.number().check(z.gte(0), z.lte(100)),
  dueDate: z.iso.date()
})

export const projectsResponseSchema = z.object({
  projects: z
    .array(projectSchema)
    .check(
      z.refine(
        (projects) => new Set(projects.map((project) => project.id)).size === projects.length,
        { message: 'Project ids must be unique' }
      )
    )
})

export type Project = z.output<typeof projectSchema>
export type ProjectStatus = z.infer<typeof projectStatusSchema>

export const projectsSearchSchema = z.object({
  state: z.catch(z.optional(previewStateSchema), undefined)
})
