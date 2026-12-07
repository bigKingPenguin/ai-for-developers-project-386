<script setup lang="ts">
import { ArrowLeft, CalendarDays, SlidersHorizontal } from '@lucide/vue'
import { Button } from './components/ui/button'
import { Card } from './components/ui/card'
import MeetingCatalog from './components/MeetingCatalog.vue'
import MeetingManagement from './components/MeetingManagement.vue'
import { matchSectionPath, sectionPaths } from './sectionPaths'

const sections = [
  {
    path: sectionPaths.catalog,
    title: 'Запись на встречу',
    sectionTitle: 'Каталог типов встреч',
    description: 'Выберите тип встречи и забронируйте удобное время.',
    action: 'Записаться',
    variant: 'default',
    icon: CalendarDays,
  },
  {
    path: sectionPaths.management,
    title: 'Управление встречами',
    sectionTitle: 'Управление встречами',
    description: 'Создавайте типы встреч и просматривайте предстоящие записи.',
    action: 'Управление',
    variant: 'outline',
    icon: SlidersHorizontal,
  },
] as const

const currentPath = matchSectionPath(window.location.pathname)
const currentSection = sections.find(section => section.path === currentPath)
document.title = currentSection ? `${currentSection.sectionTitle} — By Appointment Only` : 'By Appointment Only'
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
      <Button as="a" href="/" variant="ghost" class="-ml-2.5 mb-4 text-muted-foreground">
        <ArrowLeft aria-hidden="true" /> На главную
      </Button>
      <h1 class="flex items-center gap-3 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
        <component :is="currentSection.icon" class="size-6 shrink-0 text-primary sm:size-8" aria-hidden="true" />
        <span>{{ currentSection.sectionTitle }}</span>
      </h1>
      <p class="mt-2 text-muted-foreground">{{ currentSection.description }}</p>
      <MeetingCatalog v-if="currentSection.path === sectionPaths.catalog" />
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
          <Button as="a" :href="section.path" :variant="section.variant" size="lg" class="mt-auto">
            {{ section.action }}
          </Button>
        </Card>
      </div>
    </main>

    <footer class="border-t px-6 py-5 text-center font-serif text-sm italic text-muted-foreground">
      Exclusively by appointment.
    </footer>
  </div>
</template>
