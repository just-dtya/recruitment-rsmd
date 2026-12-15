<script setup lang="ts">
import { KeyRound, Loader2, Mail, Phone, User } from 'lucide-vue-next'
import { useForm } from 'vee-validate'
import { ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import AuthShell from '@/layouts/AuthShell.vue'
import { ApiError } from '@/lib/api'
import { registerFormSchema, type RegisterForm } from '@/lib/schemas'
import { zodValidation } from '@/lib/validation'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const submitError = ref<string | null>(null)

const { handleSubmit, errors, defineField, isSubmitting } = useForm<RegisterForm>({
  validationSchema: zodValidation(registerFormSchema),
  initialValues: {
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    consent: false,
  },
})

const [name, nameAttrs] = defineField('name')
const [email, emailAttrs] = defineField('email')
const [phone, phoneAttrs] = defineField('phone')
const [password, passwordAttrs] = defineField('password')
const [confirmPassword, confirmPasswordAttrs] = defineField('confirmPassword')
const [consent, consentAttrs] = defineField('consent')

const onSubmit = handleSubmit(async (values) => {
  submitError.value = null
  try {
    await auth.register({
      name: values.name,
      email: values.email,
      password: values.password,
      phone: values.phone?.trim() || undefined,
      consent: values.consent,
    })
    toast.success('Akun berhasil dibuat.')
    await router.push('/akun')
  } catch (caught) {
    submitError.value =
      caught instanceof ApiError ? caught.message : 'Tidak dapat terhubung ke server. Coba lagi.'
  }
})
</script>

<template>
  <AuthShell>
    <div>
      <p class="eyebrow">Buat akun</p>
      <h1 class="mt-3 text-2xl font-semibold tracking-tight">Mulai lamaran Anda</h1>
      <p class="mt-2 text-sm leading-relaxed text-muted-foreground">
        Satu akun untuk melamar, mengunggah dokumen, dan memantau status seleksi.
      </p>

      <Alert v-if="submitError" variant="destructive" class="mt-6">
        <AlertTitle>Tidak dapat mendaftar</AlertTitle>
        <AlertDescription>{{ submitError }}</AlertDescription>
      </Alert>

      <form class="mt-6 space-y-4" novalidate @submit="onSubmit">
        <div class="space-y-1.5">
          <Label for="name">Nama lengkap</Label>
          <div class="relative">
            <User class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="name"
              v-model="name"
              v-bind="nameAttrs"
              autocomplete="name"
              placeholder="Nama sesuai identitas"
              class="pl-9"
              :aria-invalid="errors.name ? 'true' : undefined"
            />
          </div>
          <p v-if="errors.name" class="text-xs text-destructive">{{ errors.name }}</p>
        </div>

        <div class="space-y-1.5">
          <Label for="email">Email</Label>
          <div class="relative">
            <Mail class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="email"
              v-model="email"
              v-bind="emailAttrs"
              type="email"
              autocomplete="email"
              placeholder="nama@email.com"
              class="pl-9"
              :aria-invalid="errors.email ? 'true' : undefined"
            />
          </div>
          <p v-if="errors.email" class="text-xs text-destructive">{{ errors.email }}</p>
        </div>

        <div class="space-y-1.5">
          <Label for="phone">Nomor telepon <span class="font-normal text-muted-foreground">(opsional)</span></Label>
          <div class="relative">
            <Phone class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="phone"
              v-model="phone"
              v-bind="phoneAttrs"
              type="tel"
              autocomplete="tel"
              placeholder="08xxxxxxxxxx"
              class="pl-9"
              :aria-invalid="errors.phone ? 'true' : undefined"
            />
          </div>
          <p v-if="errors.phone" class="text-xs text-destructive">{{ errors.phone }}</p>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <div class="space-y-1.5">
            <Label for="password">Kata sandi</Label>
            <div class="relative">
              <KeyRound class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="password"
                v-model="password"
                v-bind="passwordAttrs"
                type="password"
                autocomplete="new-password"
                placeholder="Minimal 10 karakter"
                class="pl-9"
                :aria-invalid="errors.password ? 'true' : undefined"
              />
            </div>
            <p v-if="errors.password" class="text-xs text-destructive">{{ errors.password }}</p>
          </div>

          <div class="space-y-1.5">
            <Label for="confirm-password">Ulangi kata sandi</Label>
            <Input
              id="confirm-password"
              v-model="confirmPassword"
              v-bind="confirmPasswordAttrs"
              type="password"
              autocomplete="new-password"
              placeholder="Ulangi kata sandi"
              :aria-invalid="errors.confirmPassword ? 'true' : undefined"
            />
            <p v-if="errors.confirmPassword" class="text-xs text-destructive">
              {{ errors.confirmPassword }}
            </p>
          </div>
        </div>

        <div class="space-y-2">
          <div class="flex min-h-11 items-start gap-2.5 py-1">
            <Checkbox
              id="consent"
              v-model="consent"
              v-bind="consentAttrs"
              class="mt-0.5"
              :aria-invalid="errors.consent ? 'true' : undefined"
            />
            <Label for="consent" class="text-sm font-normal leading-relaxed">
              Saya menyetujui pemrosesan data pribadi dan dokumen untuk keperluan seleksi sesuai
              kebijakan privasi instansi.
            </Label>
          </div>
          <p v-if="errors.consent" class="text-xs text-destructive">{{ errors.consent }}</p>
        </div>

        <Button type="submit" class="w-full" size="lg" :disabled="isSubmitting">
          <Loader2 v-if="isSubmitting" class="animate-spin" />
          {{ isSubmitting ? 'Membuat akun…' : 'Buat akun' }}
        </Button>
      </form>

      <p class="mt-6 text-sm text-muted-foreground">
        Sudah punya akun?
        <RouterLink to="/masuk" class="font-medium text-primary hover:underline">Masuk</RouterLink>
      </p>
    </div>
  </AuthShell>
</template>
