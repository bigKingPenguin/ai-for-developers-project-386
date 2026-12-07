<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { getMeetingTypeAvailability, type AvailabilityDay, type MeetingType, type Slot } from '../api/generated'
import { Button } from './ui/button'

const props = defineProps<{ meetingType: MeetingType }>()
const emit = defineEmits<{ catalog: [], missing: [] }>()
type AvailabilityState = { status: 'loading' } | { status: 'error' } | { status: 'ready', days: AvailabilityDay[] }
const state = ref<AvailabilityState>({ status: 'loading' })
const selectedDay = ref<AvailabilityDay>()
const selectedSlot = ref<Slot>()

function chooseDate(day: AvailabilityDay) {
  selectedDay.value = day
  selectedSlot.value = undefined
}

async function load() {
  state.value = { status: 'loading' }
  try {
    const { data, error, response } = await getMeetingTypeAvailability({
      path: { meetingTypeId: props.meetingType.id },
      redirect: 'error',
    })
    const mediaType = response?.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
    if (response?.status === 404 && mediaType === 'application/json' && error?.code === 'meeting_type_not_found') {
      emit('missing')
      return
    }
    if (response?.status === 200 && mediaType === 'application/json' &&
      Array.isArray(data?.days) && data.days.length === 14 && data.days.every(usableDay)) {
      state.value = { status: 'ready', days: data.days }
      return
    }
  } catch {
    // У ответа нет пригодных для выбора дат и слотов.
  }
  state.value = { status: 'error' }
}

const clockTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/
function usableDay(day: AvailabilityDay | null) {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day.date) || !Array.isArray(day.slots)) return false
  const date = new Date(`${day.date}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(day.date) &&
    day.slots.every(slot => slot && clockTime.test(slot.start) && clockTime.test(slot.end) && slot.start < slot.end)
}

onMounted(load)
</script>

<template>
  <section>
    <h2 class="text-xl font-semibold whitespace-pre-wrap wrap-anywhere">{{ meetingType.title }}</h2>
    <p class="whitespace-pre-wrap wrap-anywhere">{{ meetingType.description }}</p>
    <p>{{ meetingType.durationMinutes }} минут</p>
    <p class="my-4">Часовой пояс: МСК (UTC+3)</p>
    <p v-if="state.status === 'loading'" role="status">Загружаем доступное время…</p>
    <div v-else-if="state.status === 'error'">
      <p role="alert">Не удалось загрузить доступное время</p>
      <Button class="mt-3" @click="load">Попробовать снова</Button>
    </div>
    <template v-else>
      <p v-if="state.days.every(day => !day.slots.length)" role="status">Нет свободного времени для этого типа встречи. Выберите другой тип в каталоге.</p>
      <h3 v-else class="font-semibold">Выберите дату</h3>
      <div class="my-3 flex flex-wrap justify-center gap-2">
        <Button v-for="day in state.days" :key="day.date" :disabled="day.slots.length === 0"
          :aria-pressed="selectedDay?.date === day.date" :variant="selectedDay?.date === day.date ? 'default' : 'outline'"
          @click="chooseDate(day)">{{ day.date }}</Button>
      </div>
      <template v-if="selectedDay">
        <h3 class="font-semibold">Выберите время</h3>
        <div class="my-3 flex flex-wrap justify-center gap-2">
          <Button v-for="slot in selectedDay.slots" :key="slot.start" :aria-pressed="selectedSlot?.start === slot.start"
            :variant="selectedSlot?.start === slot.start ? 'default' : 'outline'"
            @click="selectedSlot = slot">{{ slot.start }}–{{ slot.end }}</Button>
        </div>
        <p v-if="selectedSlot" role="status">Выбрано: {{ selectedDay.date }}, {{ selectedSlot.start }}–{{ selectedSlot.end }}. Время ещё не забронировано.</p>
      </template>
    </template>
    <Button class="mt-4" variant="outline" @click="$emit('catalog')">В каталог</Button>
  </section>
</template>
