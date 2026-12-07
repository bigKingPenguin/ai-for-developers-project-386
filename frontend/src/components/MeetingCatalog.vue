<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Button } from './ui/button'
import { Card } from './ui/card'
import MeetingAvailability from './MeetingAvailability.vue'
import { listMeetingTypes, type MeetingType } from '../api/generated'
import { usableMeetingType } from '../meetingType'
import { useList } from '../lib/useList'
import { timePath } from '../sectionPaths'
import type { SubmissionState } from '../lib/pageNavigation'

const props = defineProps<{ owner?: boolean, id?: string, confirming?: boolean }>()
const emit = defineEmits<{ navigate: [path: string, replace?: boolean], submission: [state: SubmissionState] }>()

const { state, load } = useList<MeetingType>(listMeetingTypes, usableMeetingType)
const selectedType = computed(() => state.value.status === 'ready' ? state.value.items.find(type => type.id === props.id) : undefined)
const typeMissing = ref(false)
const draftCacheKey = ref(0)

function choose(type: MeetingType) {
  typeMissing.value = false
  draftCacheKey.value++
  emit('navigate', timePath(type.id))
}

function returnToCatalog(missing = false) {
  draftCacheKey.value++
  typeMissing.value = missing
  emit('submission', 'idle')
  emit('navigate', '/book', true)
}

watch(() => props.id, (id, was) => {
  if (!id && was) load()
})
watch([() => props.id, state], () => {
  if (props.id && state.value.status === 'ready' && !selectedType.value) returnToCatalog(true)
})
</script>

<template>
  <div class="w-full" :class="{ 'mt-6': !owner }">
    <p v-if="!id && typeMissing" role="status">Этот формат встречи недоступен. Выберите другой формат встречи.</p>
    <KeepAlive :key="draftCacheKey" :max="1">
      <MeetingAvailability v-if="selectedType" :key="selectedType.id" :meeting-type="selectedType" :confirming="!!confirming"
        @navigate="(path, replace) => emit('navigate', path, replace)" @submission="emit('submission', $event)"
        @completed="returnToCatalog()" @missing="returnToCatalog(true)" />
    </KeepAlive>
    <p v-if="state.status === 'loading'" class="list-state text-muted-foreground" role="status">Загружаем форматы встреч…</p>
    <div v-else-if="state.status === 'error'" class="list-state">
      <p role="alert">Не удалось загрузить форматы встреч</p>
      <Button class="mt-3" variant="outline" @click="load">Попробовать снова</Button>
    </div>
    <div v-else-if="!id && !state.items.length" class="list-state" role="status">
      <p class="text-base font-semibold">{{ owner ? 'Вы ещё не создали ни одного формата встречи' : 'Пока нет форматов встреч' }}</p>
      <p class="max-w-md text-sm text-muted-foreground">{{ owner ? 'Нажмите «Создать формат», чтобы добавить в каталог первую встречу для гостей.' : 'Когда владелец добавит форматы встреч, здесь можно будет выбрать время для записи.' }}</p>
    </div>
    <ul v-else-if="!id" class="space-y-3">
      <li v-for="type in state.items" :key="type.id">
        <Card class="gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div class="min-w-0">
            <h2 class="text-xl font-semibold whitespace-pre-wrap wrap-anywhere">{{ type.title }}</h2>
            <p class="mt-1 whitespace-pre-wrap wrap-anywhere">{{ type.description }}</p>
          </div>
          <div class="flex shrink-0 items-center justify-between gap-5">
            <p class="text-sm text-muted-foreground">{{ type.durationMinutes }} минут</p>
            <Button v-if="!owner" :aria-label="`Выбрать: ${type.title}, ${type.description}, ${type.durationMinutes} минут`" @click="choose(type)">Выбрать</Button>
          </div>
        </Card>
      </li>
    </ul>
  </div>
</template>
