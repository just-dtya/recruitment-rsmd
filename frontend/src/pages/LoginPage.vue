<script setup lang="ts">
import { Eye, EyeOff, Loader2 } from 'lucide-vue-next'
import { useForm } from 'vee-validate'
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import AuthShell from '@/layouts/AuthShell.vue'
import { ApiError } from '@/lib/api'
import { loginFormSchema, type LoginForm } from '@/lib/schemas'
import { zodValidation } from '@/lib/validation'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const step = ref<'credentials' | 'two-factor'>('credentials')
const submitError = ref<string | null>(null)
const code = ref('')
const verifying = ref(false)
const showPassword = ref(false)

const { handleSubmit, errors, defineField, isSubmitting } = useForm<LoginForm>({
  validationSchema: zodValidation(loginFormSchema),
  initialValues: { email: '', password: '' },
})

const [email, emailAttrs] = defineField('email')
const [password, passwordAttrs] = defineField('password')

const redirectTarget = computed(() => {
  const redirect = route.query.redirect
  if (typeof redirect === 'string' && redirect.startsWith('/')) return redirect
  return auth.hasRole('admin', 'hrd', 'interviewer', 'pimpinan') ? '/admin' : '/akun'
})

const onSubmit = handleSubmit(async (values) => {
  submitError.value = null
  try {
    const result = await auth.login(values)
    if (result.twoFactorRequired) {
      step.value = 'two-factor'
      toast.info('Masukkan kode dari aplikasi autentikator Anda.')
      return
    }
    toast.success('Berhasil masuk.')
    await router.push(redirectTarget.value)
  } catch (caught) {
    submitError.value =
      caught instanceof ApiError ? caught.message : 'Tidak dapat terhubung ke server. Coba lagi.'
  }
})

async function submitTwoFactor() {
  submitError.value = null
  if (!/^\d{6}$/.test(code.value)) {
    submitError.value = 'Kode 2FA harus 6 digit.'
    return
  }

  verifying.value = true
  try {
    await auth.verifyTwoFactor(code.value)
    toast.success('Berhasil masuk.')
    await router.push(redirectTarget.value)
  } catch (caught) {
    submitError.value =
      caught instanceof ApiError ? caught.message : 'Tidak dapat memverifikasi kode. Coba lagi.'
  } finally {
    verifying.value = false
  }
}
</script>

<template>
  <AuthShell>
    <div v-if="step === 'credentials'">
      <p class="eyebrow">Masuk</p>
      <h1 class="mt-3 text-2xl font-semibold tracking-tight">Selamat datang kembali</h1>
      <p class="mt-2 text-sm leading-relaxed text-muted-foreground">
        Masuk untuk melanjutkan lamaran atau memantau status seleksi.
      </p>

      <Alert v-if="submitError" variant="destructive" class="mt-6">
        <AlertTitle>Tidak dapat masuk</AlertTitle>
        <AlertDescription>{{ submitError }}</AlertDescription>
      </Alert>

      <form class="mt-8 space-y-5" novalidate @submit="onSubmit">
        <div class="space-y-1.5">
          <Label for="email">Email</Label>
          <Input
            id="email"
            v-model="email"
            v-bind="emailAttrs"
            type="email"
            autocomplete="email"
            placeholder="nama@email.com"
            :aria-invalid="errors.email ? 'true' : undefined"
          />
          <p v-if="errors.email" class="text-xs text-destructive">{{ errors.email }}</p>
        </div>

        <div class="space-y-1.5">
          <Label for="password">Kata sandi</Label>
          <div class="relative">
            <Input
              id="password"
              v-model="password"
              v-bind="passwordAttrs"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="current-password"
              placeholder="Masukkan kata sandi"
              class="pr-12"
              :aria-invalid="errors.password ? 'true' : undefined"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              class="absolute right-0 top-1/2 size-11 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              :aria-label="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
              :aria-pressed="showPassword"
              @click="showPassword = !showPassword"
            >
              <EyeOff v-if="showPassword" class="size-4" />
              <Eye v-else class="size-4" />
            </Button>
          </div>
          <p v-if="errors.password" class="text-xs text-destructive">{{ errors.password }}</p>
        </div>

        <Button type="submit" class="w-full" size="lg" :disabled="isSubmitting">
          <Loader2 v-if="isSubmitting" class="animate-spin" />
          {{ isSubmitting ? 'Memproses…' : 'Masuk' }}
        </Button>
      </form>

      <p class="mt-6 text-sm text-muted-foreground">
        Belum punya akun?
        <RouterLink to="/daftar" class="font-medium text-primary hover:underline">
          Daftar sekarang
        </RouterLink>
      </p>
    </div>

    <div v-else>
      <p class="eyebrow">Verifikasi dua langkah</p>
      <h1 class="mt-3 text-2xl font-semibold tracking-tight">Masukkan kode 2FA</h1>
      <p class="mt-2 text-sm leading-relaxed text-muted-foreground">
        Buka aplikasi autentikator Anda dan masukkan kode 6 digit untuk akun
        <span class="font-medium text-foreground">{{ email }}</span>.
      </p>

      <Alert v-if="submitError" variant="destructive" class="mt-6">
        <AlertTitle>Verifikasi gagal</AlertTitle>
        <AlertDescription>{{ submitError }}</AlertDescription>
      </Alert>

      <form class="mt-6 space-y-4" novalidate @submit.prevent="submitTwoFactor">
        <div class="space-y-1.5">
          <Label for="code">Kode 6 digit</Label>
          <Input
            id="code"
            v-model="code"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="6"
            placeholder="000000"
            class="text-center text-lg tracking-[0.4em]"
          />
        </div>

        <Button type="submit" class="w-full" size="lg" :disabled="verifying">
          <Loader2 v-if="verifying" class="animate-spin" />
          {{ verifying ? 'Memverifikasi…' : 'Verifikasi dan masuk' }}
        </Button>
      </form>

      <Button variant="ghost" class="mt-2 w-full" @click="step = 'credentials'">
        Kembali ke halaman masuk
      </Button>
    </div>
  </AuthShell>
</template>
