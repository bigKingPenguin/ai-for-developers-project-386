<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { listUpcomingAppointments, type UpcomingAppointment } from '../api/generated'
import { isJson, trimMeetingText, usableMeetingType } from '../meetingType'
import { calendarDateMillis, minutesSinceMidnight } from '../lib/calendarTime'
import { validateContacts } from '../lib/guestContacts'
import { Button } from './ui/button'

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready', appointments: UpcomingAppointment[] }
const state = ref<State>({ status: 'loading' })

function usableUpcoming(item: UpcomingAppointment | null) {
  if (!item || typeof item.id !== 'string' || !item.id || !usableMeetingType(item.meetingType) ||
    typeof item.isCurrent !== 'boolean' || !Number.isFinite(calendarDateMillis(item.date))) return false
  if (typeof item.guestName !== 'string' || !trimMeetingText(item.guestName) || typeof item.guestEmail !== 'string') return false
  const errors = validateContacts(item)
  return !errors.guestName && !errors.guestEmail &&
    minutesSinceMidnight(item.end) - minutesSinceMidnight(item.start) === item.meetingType.durationMinutes
}

async function load() {
  state.value = { status: 'loading' }
  try {
    const { response, data } = await listUpcomingAppointments({ redirect: 'error', throwOnError: true })
    if (response.status === 200 && isJson(response) && Array.isArray(data) && data.every(usableUpcoming)) {
      state.value = { status: 'ready', appointments: data }
      return
    }
  } catch {
    // Сбой чтения не означает, что встреч нет.
  }
  state.value = { status: 'error' }
}

onMounted(load)
</script>

<template>
  <section class="mt-6">
    <p v-if="state.status === 'loading'" role="status">Загружаем предстоящие встречи…</p>
    <div v-else-if="state.status === 'error'">
      <p role="alert">Не удалось загрузить предстоящие встречи</p>
      <Button class="mt-3" variant="outline" @click="load">Попробовать снова</Button>
    </div>
    <p v-else-if="!state.appointments.length" role="status">Предстоящих встреч нет</p>
    <template v-else>
      <p class="mb-4">Часовой пояс: МСК (UTC+3)</p>
      <ol class="grid gap-4 text-left">
        <li v-for="appointment in state.appointments" :key="appointment.id" class="rounded-xl border bg-card p-5 wrap-anywhere">
          <strong v-if="appointment.isCurrent">Сейчас</strong>
          <p>{{ appointment.date }}, {{ appointment.start }}–{{ appointment.end }}</p>
          <h2 class="text-xl font-semibold whitespace-pre-wrap">{{ appointment.meetingType.title }}</h2>
          <p class="my-2 whitespace-pre-wrap">{{ appointment.meetingType.description }}</p>
          <p class="whitespace-pre-wrap">Имя: {{ appointment.guestName }}</p>
          <p>Email: {{ appointment.guestEmail }}</p>
        </li>
      </ol>
    </template>
  </section>
</template>
