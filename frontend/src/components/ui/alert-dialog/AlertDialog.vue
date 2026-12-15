<script setup lang="ts">
import {
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogRoot,
  AlertDialogTitle,
} from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const props = withDefaults(
  defineProps<{
    title?: string
    description?: string
    class?: HTMLAttributes['class']
    confirmLabel?: string
    cancelLabel?: string
    loading?: boolean
  }>(),
  {
    confirmLabel: 'Ya, hapus',
    cancelLabel: 'Batal',
    loading: false,
  },
)

const emit = defineEmits<{ confirm: [] }>()
const open = defineModel<boolean>('open', { default: false })

function handleOpenChange(value: boolean) {
  if (!value && props.loading) return
  open.value = value
}
</script>

<template>
  <AlertDialogRoot :open="open" @update:open="handleOpenChange">
    <AlertDialogPortal>
      <AlertDialogOverlay
        class="fixed inset-0 z-50 bg-foreground/25 backdrop-blur-[2px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0"
      />
      <AlertDialogContent
        :class="
          cn(
            'fixed left-1/2 top-1/2 z-50 flex w-[min(28rem,calc(100vw-1rem))] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-md border border-border bg-background p-4 shadow-xl data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 sm:p-5',
            props.class,
          )
        "
      >
        <div class="min-w-0">
          <AlertDialogTitle v-if="props.title" class="text-base font-semibold">
            {{ props.title }}
          </AlertDialogTitle>
          <AlertDialogDescription v-if="props.description" class="mt-1 text-sm text-muted-foreground">
            {{ props.description }}
          </AlertDialogDescription>
        </div>
        <slot />
        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            class="min-h-11"
            :disabled="loading"
            @click="handleOpenChange(false)"
          >
            {{ props.cancelLabel }}
          </Button>
          <Button
            type="button"
            variant="destructive"
            class="min-h-11"
            :disabled="loading"
            @click="emit('confirm')"
          >
            {{ loading ? 'Memproses…' : props.confirmLabel }}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialogPortal>
  </AlertDialogRoot>
</template>
