<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Button } from './ui/button'
import MeetingAvailability from './MeetingAvailability.vue'
import { listMeetingTypes, type MeetingType } from '../api/generated'

type CatalogState = { status: 'loading' } | { status: 'error' } | { status: 'ready', types: MeetingType[] }
const state = ref<CatalogState>({ status: 'loading' })
const selectedType = ref<MeetingType>()
const typeMissing = ref(false)

function choose(type: MeetingType) {
  typeMissing.value = false
  selectedType.value = type
}

function returnToCatalog(missing = false) {
  selectedType.value = undefined
  typeMissing.value = missing
  return load()
}

function usable(item: MeetingType | null) {
  return item !== null && typeof item.id === 'string' && item.id.length > 0 &&
    typeof item.title === 'string' && item.title.trim().length > 0 &&
    typeof item.description === 'string' && item.description.trim().length > 0 &&
    [15, 30, 60].includes(item.durationMinutes)
}

async function load() {
  state.value = { status: 'loading' }
  try {
    const { response, data } = await listMeetingTypes({ throwOnError: true, redirect: 'error' })
    const mediaType = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
    if (response.status === 200 && mediaType === 'application/json' && Array.isArray(data) && data.every(usable)) {
      state.value = { status: 'ready', types: data }
      return
    }
  } catch {
    // Сеть и декодирование не дали достоверного каталога.
  }
  state.value = { status: 'error' }
}

onMounted(load)
</script>

<template>
  <div class="mt-6 w-full">
    <p v-if="typeMissing" role="status">Этот тип встречи недоступен. Выберите другой тип встречи.</p>
    <MeetingAvailability v-if="selectedType" :meeting-type="selectedType" @catalog="returnToCatalog()" @missing="returnToCatalog(true)" />
    <p v-else-if="state.status === 'loading'" role="status">Загружаем типы встреч…</p>
    <div v-else-if="state.status === 'error'">
      <p role="alert">Не удалось загрузить типы встреч</p>
      <Button class="mt-3" variant="outline" @click="load">Попробовать снова</Button>
    </div>
    <p v-else-if="!state.types.length" role="status">Пока нет типов встреч</p>
    <ul v-else class="grid gap-4 text-left">
      <li v-for="type in state.types" :key="type.id" class="rounded-xl border bg-card p-5">
        <h2 class="text-xl font-semibold whitespace-pre-wrap wrap-anywhere">{{ type.title }}</h2>
        <p class="my-2 whitespace-pre-wrap wrap-anywhere">{{ type.description }}</p>
        <p class="text-sm text-muted-foreground">{{ type.durationMinutes }} минут</p>
        <Button class="mt-3" @click="choose(type)">Выбрать</Button>
      </li>
    </ul>
  </div>
</template>
