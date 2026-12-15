import type { ZodType } from 'zod'

export function zodValidation<T>(schema: ZodType<T>) {
  return (values: unknown): Record<string, string> => {
    const result = schema.safeParse(values)
    if (result.success) return {}

    const errors: Record<string, string> = {}
    for (const issue of result.error.issues) {
      const key = issue.path.length > 0 ? issue.path.join('.') : 'form'
      if (!errors[key]) errors[key] = issue.message
    }
    return errors
  }
}
