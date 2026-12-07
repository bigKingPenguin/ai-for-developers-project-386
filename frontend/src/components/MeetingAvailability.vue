<script setup lang="ts">
import { nextTick, onActivated, onDeactivated, onMounted, ref, watch } from 'vue'
import { parseDate } from '@internationalized/date'
import { toast } from 'vue-sonner'
import { Calendar } from './ui/calendar'
import { Card } from './ui/card'
import { timePath } from '../sectionPaths'
import type { SubmissionState } from '../lib/pageNavigation'
import { createAppointment, getMeetingTypeAvailability, type CreateAppointmentInput, type AvailabilityDay, type MeetingType, type Slot } from '../api/generated'
import { Button } from './ui/button'
import GuestContactForm from './GuestContactForm.vue'
import { appointmentRecovery, usableAppointment } from '../lib/appointmentResult'
import type { Contacts, ContactErrors } from '../lib/guestContacts'
import { isCodeOnly, isJson } from '../meetingType'
import { calendarDateMillis, displayDate, isWorkday, isWorkingSlot } from '../lib/calendarTime'

const props = defineProps<{ meetingType: MeetingType, confirming: boolean }>()
const emit = defineEmits<{ completed: [], missing: [], navigate: [path: string, replace?: boolean], submission: [state: SubmissionState] }>()
type AvailabilityState = { status: 'loading' } | { status: 'error' } | { status: 'ready', days: AvailabilityDay[] }
const state = ref<AvailabilityState>({ status: 'loading' })
const selectedDay = ref<AvailabilityDay>()
const selectedSlot = ref<Slot>()
const contacts = ref<Contacts>({ guestName: '', guestEmail: '' })
const contactErrors = ref<ContactErrors>({})
const result = ref<SubmissionState>('idle')
watch(result, value => emit('submission', value), { flush: 'sync' })
const reviewed = ref(false)
const path = timePath(props.meetingType.id)
let active = true
function guardStep() {
  if (!active) return
  if (result.value === 'unknown' && !props.confirming) emit('navigate', `${path}/confirm`, true)
  else if (props.confirming && !reviewed.value) emit('navigate', path, true)
}
watch(() => props.confirming, guardStep)
watch([contacts, selectedSlot], () => { reviewed.value = false }, { deep: true, flush: 'sync' })
onDeactivated(() => { active = false })
onActivated(() => {
  active = true
  emit('submission', result.value)
  guardStep()
})

async function confirm() {
  if (result.value !== 'idle' || !props.confirming || !reviewed.value || !selectedDay.value || !selectedSlot.value) return
  result.value = 'pending'
  try {
    const body: CreateAppointmentInput = {
      meetingTypeId: props.meetingType.id, date: selectedDay.value.date, start: selectedSlot.value.start, ...contacts.value,
    }
    const { response, data, error } = await createAppointment({ body, redirect: 'error' })
    if (response?.status === 201 && isJson(response) &&
      usableAppointment(data, body, selectedSlot.value, props.meetingType.durationMinutes)) {
      reviewed.value = false
      toast.success('Встреча забронирована', { description: `${displayDate(data.date)} · ${data.start}–${data.end} МСК` })
      emit('completed')
      return
    }
    if (isJson(response) && response && error) {
      const recovery = appointmentRecovery(response.status, error)
      if (recovery?.step === 'catalog') {
        toast.error('Формат встречи недоступен')
        emit('missing')
        return
      }
      if (recovery) {
        result.value = 'idle'
        reviewed.value = false
        toast.error(recovery.message)
        emit('navigate', path, true)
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
  result.value = 'unknown'
  toast.error('Не удалось подтвердить результат бронирования')
}

function chooseDate(date?: string) {
  if (state.value.status !== 'ready' || selectedDay.value?.date === date) return
  selectedDay.value = state.value.days.find(day => day.date === date && day.slots.length)
  selectedSlot.value = undefined
}

function review() {
  reviewed.value = true
  emit('navigate', `${path}/confirm`)
}

async function editContacts() {
  emit('navigate', path)
  await nextTick()
  document.getElementById('guestName')?.focus()
}

async function load() {
  state.value = { status: 'loading' }
  try {
    const { data, error, response } = await getMeetingTypeAvailability({
      path: { meetingTypeId: props.meetingType.id },
      redirect: 'error',
    })
    if (response?.status === 404 && isJson(response) && error?.code === 'meeting_type_not_found' && isCodeOnly(error)) {
      if (active) emit('missing')
      else state.value = { status: 'error' }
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

function usableSlot(slot: Slot | null, index: number, slots: Slot[]) {
  return !!slot && isWorkingSlot(slot, props.meetingType.durationMinutes) &&
    (index === 0 || slot.start > slots[index - 1].start)
}

function usableDay(day: AvailabilityDay | null, index: number, days: AvailabilityDay[]) {
  if (!day || !Array.isArray(day.slots)) return false
  const date = calendarDateMillis(day.date)
  return Number.isFinite(date) &&
    (index === 0 || date - Date.parse(days[index - 1].date) === 86_400_000) &&
    (day.slots.length === 0 || (isWorkday(date) && day.slots.every(usableSlot)))
}

onMounted(load)
</script>

<template>
  <section class="space-y-5">
    <Card class="gap-2 p-5 wrap-anywhere">
      <p class="text-sm text-muted-foreground">Формат встречи</p>
      <h2 class="text-xl font-semibold whitespace-pre-wrap">{{ meetingType.title }}</h2>
      <p class="whitespace-pre-wrap">{{ meetingType.description }}</p>
      <p class="text-sm text-muted-foreground">{{ meetingType.durationMinutes }} минут</p>
      <p class="text-sm text-muted-foreground">Часовой пояс: МСК (UTC+3)</p>
      <template v-if="confirming && selectedDay && selectedSlot">
        <div class="mt-2 grid gap-5 border-t pt-4 sm:grid-cols-2">
          <div>
            <h3 class="mb-1 text-sm text-muted-foreground">Дата и время</h3>
            <p class="font-medium">{{ displayDate(selectedDay.date) }}</p>
            <p>{{ selectedSlot.start }}–{{ selectedSlot.end }}</p>
          </div>
          <div>
            <h3 class="mb-1 text-sm text-muted-foreground">Контакты гостя</h3>
            <p class="whitespace-pre-wrap">{{ contacts.guestName }}</p>
            <p>{{ contacts.guestEmail }}</p>
          </div>
        </div>
        <p v-if="result === 'unknown'" role="alert" class="mt-4 rounded-lg border border-destructive p-3">Не удалось подтвердить результат бронирования. Возможно, запись уже создана. Обратитесь к владельцу календаря, чтобы уточнить результат.</p>
        <div v-else class="mt-4 flex flex-wrap items-center gap-3">
          <Button :disabled="result === 'pending'" @click="confirm">{{ result === 'pending' ? 'Подтверждаем бронирование…' : 'Подтвердить бронирование' }}</Button>
          <Button variant="ghost" :disabled="result === 'pending'" @click="editContacts">Изменить данные</Button>
        </div>
      </template>
    </Card>
    <template v-if="!confirming">
      <p v-if="state.status === 'loading'" role="status" class="list-state">Загружаем доступное время…</p>
      <div v-else-if="state.status === 'error'" class="list-state">
        <p role="alert">Не удалось загрузить доступное время</p>
        <Button variant="outline" @click="load">Попробовать снова</Button>
      </div>
      <Card v-else class="grid gap-6 p-4 sm:grid-cols-[minmax(15rem,19rem)_minmax(0,1fr)] sm:p-6">
        <div class="min-w-0">
          <h2 class="mb-5 text-lg font-semibold">Выберите дату</h2>
          <Calendar locale="ru-RU" weekday-format="short" :week-starts-on="1" prevent-deselect
            :default-placeholder="parseDate(selectedDay?.date ?? state.days[0].date)"
            :min-value="parseDate(state.days[0].date)" :max-value="parseDate(state.days[state.days.length - 1].date)"
            :is-date-disabled="date => state.status !== 'ready' || !state.days.some(day => day.date === date.toString() && day.slots.length)"
            :model-value="selectedDay ? parseDate(selectedDay.date) : undefined" @update:model-value="date => chooseDate(date?.toString())" />
        </div>
        <div class="border-t pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
          <h2 class="mb-2 text-lg font-semibold">{{ selectedDay ? displayDate(selectedDay.date) : 'Доступное время' }}</h2>
          <p v-if="state.days.every(day => !day.slots.length)" role="status" class="text-muted-foreground">Нет свободного времени. Выберите другой формат встречи.</p>
          <p v-else-if="!selectedDay" class="text-muted-foreground">Выберите дату, чтобы увидеть свободное время.</p>
          <template v-else>
            <p class="mb-3 text-sm text-muted-foreground">Начало встречи · МСК</p>
            <div class="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2">
              <Button v-for="slot in selectedDay.slots" :key="slot.start" :aria-pressed="selectedSlot?.start === slot.start"
                :variant="selectedSlot?.start === slot.start ? 'default' : 'outline'" @click="selectedSlot = slot">{{ slot.start }}</Button>
            </div>
          </template>
        </div>
      </Card>
      <Card v-if="selectedDay && selectedSlot" class="gap-1 p-5">
        <h2 class="text-lg font-semibold">Ваши контакты</h2>
        <p role="status">{{ displayDate(selectedDay.date) }} · {{ selectedSlot.start }}–{{ selectedSlot.end }} МСК. Время ещё не забронировано.</p>
        <GuestContactForm v-model="contacts" v-model:errors="contactErrors" @review="review" />
      </Card>
    </template>
  </section>
</template>
