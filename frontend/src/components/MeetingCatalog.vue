<script setup lang="ts">
import { ref } from 'vue'
import { Button } from './ui/button'
import { Card } from './ui/card'
import MeetingAvailability from './MeetingAvailability.vue'
import { listMeetingTypes, type MeetingType } from '../api/generated'
import { usableMeetingType } from '../meetingType'
import { useList } from '../lib/useList'

defineProps<{ owner?: boolean }>()

const { state, load } = useList<MeetingType>(listMeetingTypes, usableMeetingType)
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
    <p v-else-if="!state.items.length" role="status">{{ owner ? 'Вы ещё не создали ни одного типа встречи' : 'Пока нет типов встреч' }}</p>
    <ul v-else class="grid gap-4 text-left">
      <li v-for="type in state.items" :key="type.id">
        <Card class="items-start gap-0 p-5">
          <h2 class="text-xl font-semibold whitespace-pre-wrap wrap-anywhere">{{ type.title }}</h2>
          <p class="my-2 whitespace-pre-wrap wrap-anywhere">{{ type.description }}</p>
          <p class="text-sm text-muted-foreground">{{ type.durationMinutes }} минут</p>
          <Button v-if="!owner" class="mt-3" :aria-label="`Выбрать: ${type.title}, ${type.description}, ${type.durationMinutes} минут`" @click="choose(type)">Выбрать</Button>
        </Card>
      </li>
    </ul>
  </div>
</template>
