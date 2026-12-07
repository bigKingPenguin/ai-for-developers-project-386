<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { createAppointment, getMeetingTypeAvailability, type Appointment, type CreateAppointmentInput, type AvailabilityDay, type MeetingType, type Slot } from '../api/generated'
import { Button } from './ui/button'
import GuestContactForm from './GuestContactForm.vue'
import { appointmentRecovery, usableAppointment } from '../lib/appointmentResult'
import type { Contacts, ContactErrors } from '../lib/guestContacts'
import { isJson } from '../meetingType'

const props = defineProps<{ meetingType: MeetingType }>()
const emit = defineEmits<{ catalog: [], missing: [] }>()
type AvailabilityState = { status: 'loading' } | { status: 'error' } | { status: 'ready', days: AvailabilityDay[] }
const state = ref<AvailabilityState>({ status: 'loading' })
const selectedDay = ref<AvailabilityDay>()
const selectedSlot = ref<Slot>()
const contacts = ref<Contacts>({ guestName: '', guestEmail: '' })
const contactErrors = ref<ContactErrors>({})
const notice = ref('')
const step = ref<'choose' | 'review' | 'pending' | 'unknown' | 'success'>('choose')
const appointment = ref<Appointment>()
const displayedType = computed(() => appointment.value?.meetingType ?? props.meetingType)
const summary = computed(() => appointment.value ?? { ...contacts.value, date: selectedDay.value?.date, ...selectedSlot.value })

async function confirm() {
  if (step.value !== 'review' || !selectedDay.value || !selectedSlot.value) return
  step.value = 'pending'
  try {
    const body: CreateAppointmentInput = {
      meetingTypeId: props.meetingType.id, date: selectedDay.value.date, start: selectedSlot.value.start, ...contacts.value,
    }
    const { response, data, error } = await createAppointment({ body, redirect: 'error' })
    if (response?.status === 201 && isJson(response) &&
      usableAppointment(data, body, selectedSlot.value, props.meetingType.durationMinutes)) {
      appointment.value = data
      step.value = 'success'
      return
    }
    if (isJson(response) && response && error) {
      const recovery = appointmentRecovery(response.status, error)
      if (recovery?.step === 'catalog') {
        emit('missing')
        return
      }
      if (recovery) {
        step.value = 'choose'
        notice.value = recovery.message
        contactErrors.value = recovery.errors ?? {}
        if (recovery.step === 'time') {
          selectedSlot.value = undefined
          if (recovery.resetDate) selectedDay.value = undefined
          await load()
        }
        return
      }
    }
  } catch {
    // Потеря ответа не означает, что записи нет.
  }
  step.value = 'unknown'
}

function chooseDate(day: AvailabilityDay) {
  notice.value = ''
  selectedDay.value = day
  selectedSlot.value = undefined
}

function review() {
  notice.value = ''
  step.value = 'review'
}

async function load() {
  state.value = { status: 'loading' }
  try {
    const { data, error, response } = await getMeetingTypeAvailability({
      path: { meetingTypeId: props.meetingType.id },
      redirect: 'error',
    })
    if (response?.status === 404 && isJson(response) && error?.code === 'meeting_type_not_found') {
      emit('missing')
      return
    }
    if (response?.status === 200 && isJson(response) &&
      Array.isArray(data?.days) && data.days.length === 14 && data.days.every(usableDay)) {
      state.value = { status: 'ready', days: data.days }
      selectedDay.value = data.days.find(day => day.date === selectedDay.value?.date && day.slots.length > 0)
      return
    }
  } catch {
    // У ответа нет пригодных для выбора дат и слотов.
  }
  state.value = { status: 'error' }
}

const clockTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/
function minutesSinceMidnight(time: unknown) {
  if (typeof time !== 'string' || !clockTime.test(time)) return NaN
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

function usableSlot(slot: Slot | null, index: number, slots: Slot[]) {
  if (!slot) return false
  const duration = minutesSinceMidnight(slot.end) - minutesSinceMidnight(slot.start)
  return duration === props.meetingType.durationMinutes && (index === 0 || slot.start > slots[index - 1].start)
}

function usableDay(day: AvailabilityDay | null, index: number, days: AvailabilityDay[]) {
  if (!day || typeof day.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day.date) || !Array.isArray(day.slots)) return false
  const date = new Date(`${day.date}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(day.date) &&
    (index === 0 || date.getTime() - Date.parse(days[index - 1].date) === 86_400_000) &&
    day.slots.every(usableSlot)
}

onMounted(load)
</script>

<template>
  <section>
    <h2 v-if="step === 'success'" role="status" class="text-xl font-semibold">Вы записаны</h2>
    <h2 class="text-xl font-semibold whitespace-pre-wrap wrap-anywhere">{{ displayedType.title }}</h2>
    <p class="whitespace-pre-wrap wrap-anywhere">{{ displayedType.description }}</p>
    <p>{{ displayedType.durationMinutes }} минут</p>
    <p class="my-4">Часовой пояс: МСК (UTC+3)</p>
    <p v-if="notice && step === 'choose'" role="alert">{{ notice }}</p>
    <div v-if="step !== 'choose'" class="grid justify-items-center gap-3 wrap-anywhere">
      <p v-if="step === 'unknown'" role="alert">Не удалось подтвердить результат бронирования. Возможно, запись уже создана. Обратитесь к владельцу календаря, чтобы уточнить результат.</p>
      <p>{{ summary.date }}, {{ summary.start }}–{{ summary.end }}</p>
      <p class="whitespace-pre-wrap">Имя: {{ summary.guestName }}</p>
      <p>Email: {{ summary.guestEmail }}</p>
      <template v-if="step === 'review' || step === 'pending'">
        <Button v-if="step === 'review'" variant="outline" @click="step = 'choose'">Исправить контакты</Button>
        <p v-else role="status">Подтверждаем бронирование…</p>
        <Button :disabled="step === 'pending'" @click="confirm">Подтвердить бронирование</Button>
      </template>
    </div>
    <p v-else-if="state.status === 'loading'" role="status">Загружаем доступное время…</p>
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
        <GuestContactForm v-if="selectedSlot" v-model="contacts" v-model:errors="contactErrors" @review="review" />
      </template>
    </template>
    <Button v-if="step !== 'pending'" class="mt-4" variant="outline" @click="$emit('catalog')">В каталог</Button>
  </section>
</template>
