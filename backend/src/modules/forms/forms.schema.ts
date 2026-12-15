import { z } from 'zod';

export const formFieldSchema = z.object({
  key: z
    .string()
    .trim()
    .regex(/^[a-z][a-z0-9_]*$/, 'Kunci field harus huruf kecil, angka, atau garis bawah.')
    .max(80),
  label: z.string().trim().min(1, 'Label wajib diisi.').max(150),
  type: z.enum([
    'text',
    'textarea',
    'number',
    'date',
    'datetime',
    'email',
    'phone',
    'url',
    'currency',
    'select',
    'radio',
    'multi_select',
    'checkbox',
    'file',
  ]),
  required: z.boolean().default(false),
  help: z.string().trim().max(300).optional(),
  options: z.array(z.string().trim().min(1)).optional(),
  documentTypeId: z.number().int().positive().optional(),
  accept: z.array(z.string()).optional(),
  maxMb: z.number().positive().max(50).optional(),
});

export const formSchemaSchema = z
  .object({
    sections: z
      .array(
        z.object({
          key: z.string().trim().min(1).max(80),
          title: z.string().trim().min(1, 'Judul bagian wajib diisi.').max(150),
          description: z.string().trim().max(500).optional(),
          fields: z.array(formFieldSchema).min(1, 'Bagian minimal berisi satu field.'),
        }),
      )
      .min(1, 'Form minimal berisi satu bagian.'),
  })
  .superRefine((schema, ctx) => {
    const seen = new Set<string>();
    for (const section of schema.sections) {
      for (const field of section.fields) {
        if (seen.has(field.key)) {
          ctx.addIssue({
            code: 'custom',
            message: `Kunci field "${field.key}" dipakai lebih dari sekali.`,
            path: ['sections'],
          });
        }
        seen.add(field.key);
        if (
          ['select', 'radio', 'multi_select'].includes(field.type) &&
          (!field.options || field.options.length < 2)
        ) {
          ctx.addIssue({
            code: 'custom',
            message: `Field pilihan "${field.key}" minimal memiliki dua opsi.`,
            path: ['sections'],
          });
        }
      }
    }
  });

export const createFormTemplateSchema = z.object({
  name: z.string().trim().min(3, 'Nama minimal 3 karakter.').max(150),
  description: z.string().trim().max(1000).optional(),
});

export const saveFormVersionSchema = z.object({
  schema: formSchemaSchema,
});

export type FormField = z.infer<typeof formFieldSchema>;
export type FormSection = z.infer<(typeof formSchemaSchema)['shape']['sections']>[number];
export type FormSchema = z.infer<typeof formSchemaSchema>;
export type CreateFormTemplateInput = z.infer<typeof createFormTemplateSchema>;
