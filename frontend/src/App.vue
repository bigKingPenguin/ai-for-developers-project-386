<script setup lang="ts">
import { ArrowLeft, CalendarDays, SlidersHorizontal } from '@lucide/vue'
import { computed, ref, watch, watchEffect } from 'vue'
import { usePageNavigation, type SubmissionState } from './lib/pageNavigation'
import { Toaster } from './components/ui/sonner'
import { Button } from './components/ui/button'
import { Card } from './components/ui/card'
import MeetingCatalog from './components/MeetingCatalog.vue'
import MeetingManagement from './components/MeetingManagement.vue'
import { sectionPaths, timePath } from './sectionPaths'

const sections = [
  {
    path: sectionPaths.catalog,
    title: 'Забронировать встречу',
    sectionTitle: 'Забронировать встречу',
    description: 'Выберите формат встречи и удобное время',
    action: 'Записаться',
    variant: 'default',
    icon: CalendarDays,
  },
  {
    path: sectionPaths.management,
    title: 'Управление встречами',
    sectionTitle: 'Управление встречами',
    description: 'Настройте форматы встреч и посмотрите, кто записался.',
    action: 'Управление',
    variant: 'outline',
    icon: SlidersHorizontal,
  },
] as const

const submission = ref<SubmissionState>('idle')
const { route, navigate, follow } = usePageNavigation(submission)
const currentSection = computed(() => sections.find(section => section.path === route.value?.root))
const title = computed(() => route.value?.confirm ? 'Подтверждение бронирования'
  : route.value?.id ? 'Выберите дату и время' : currentSection.value?.sectionTitle)
const heading = ref<HTMLElement>()
const back = computed(() => route.value?.confirm && route.value.id && submission.value !== 'unknown'
  ? { href: timePath(route.value.id), text: 'К дате и времени' }
  : route.value?.id ? { href: '/book', text: 'К форматам встреч' } : { href: '/', text: 'На главную' })

watch(route, () => {
  heading.value?.focus({ preventScroll: true })
  window.scrollTo(0, 0)
}, { flush: 'post' })
watchEffect(() => { document.title = title.value ? `${title.value} — By Appointment Only` : 'By Appointment Only' })
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <header class="border-b">
      <div class="page-container flex items-center gap-3 py-4">
        <img src="/bao-dial.svg" width="32" height="32" alt="" />
        <span class="font-serif text-lg font-semibold">By Appointment Only</span>
      </div>
    </header>

    <main v-if="currentSection" class="page-container flex-1 py-5 sm:py-8">
      <Button as="a" :href="back.href" variant="ghost" class="-ml-2.5 mb-4 text-muted-foreground" :aria-disabled="submission === 'pending'" @click="follow($event, back.href)">
        <ArrowLeft aria-hidden="true" /> {{ back.text }}
      </Button>
      <h1 ref="heading" tabindex="-1" class="flex items-center gap-3 font-serif text-3xl font-semibold tracking-tight outline-none sm:text-4xl">
        <component :is="currentSection.icon" class="size-6 shrink-0 text-primary sm:size-8" aria-hidden="true" />
        <span>{{ title }}</span>
      </h1>
      <p v-if="!route?.id" class="mt-2 text-muted-foreground">{{ currentSection.description }}</p>
      <MeetingCatalog v-if="currentSection.path === sectionPaths.catalog" :id="route?.id" :confirming="route?.confirm"
        @navigate="navigate" @submission="submission = $event" />
      <MeetingManagement v-else />
    </main>
    <main v-else class="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-6 py-12 md:py-16">
      <div class="text-center">
        <img src="/bao-dial.svg" width="96" height="96" class="mx-auto mb-6" alt="" />
        <h1 class="font-serif text-4xl font-semibold tracking-tight sm:text-6xl">By Appointment Only</h1>
        <p class="mt-4 text-pretty leading-relaxed text-muted-foreground sm:text-lg">
          У важных людей нет свободного времени. У них есть слоты.
        </p>
      </div>

      <div class="mt-10 grid auto-rows-fr gap-5 md:grid-cols-2">
        <Card v-for="section in sections" :key="section.path" class="items-start gap-0 p-6 ring-border sm:p-8">
          <component :is="section.icon" class="mb-5 size-6 text-primary" aria-hidden="true" />
          <h2 class="text-xl font-semibold">{{ section.title }}</h2>
          <p class="mt-2 mb-6 text-base leading-relaxed text-muted-foreground">{{ section.description }}</p>
          <Button as="a" :href="section.path" :variant="section.variant" size="lg" class="mt-auto" @click="follow($event, section.path)">
            {{ section.action }}
          </Button>
        </Card>
      </div>
    </main>

    <footer class="border-t px-6 py-5 text-center font-serif text-sm italic text-muted-foreground">
      Exclusively by appointment.
    </footer>
    <Toaster position="top-right" theme="light" :duration="4500" />
  </div>
</template>
