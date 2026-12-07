<script setup lang="ts">
import { listUpcomingAppointments, type UpcomingAppointment } from '../api/generated'
import { trimMeetingText, usableMeetingType } from '../meetingType'
import { useList } from '../lib/useList'
import { calendarDateMillis, isWorkday, isWorkingSlot } from '../lib/calendarTime'
import { validateContacts } from '../lib/guestContacts'
import { Button } from './ui/button'
import { Card } from './ui/card'

const { state, load } = useList<UpcomingAppointment>(listUpcomingAppointments, usableUpcoming)

function usableUpcoming(item: UpcomingAppointment | null) {
  if (!item || typeof item.id !== 'string' || !item.id || !usableMeetingType(item.meetingType) ||
    typeof item.isCurrent !== 'boolean' || !isWorkday(calendarDateMillis(item.date))) return false
  if (typeof item.guestName !== 'string' || !trimMeetingText(item.guestName) || typeof item.guestEmail !== 'string') return false
  const errors = validateContacts(item)
  return !errors.guestName && !errors.guestEmail &&
    isWorkingSlot(item, item.meetingType.durationMinutes)
}

</script>

<template>
  <section>
    <p v-if="state.status === 'loading'" class="list-state text-muted-foreground" role="status">Загружаем предстоящие встречи…</p>
    <div v-else-if="state.status === 'error'" class="list-state">
      <p role="alert">Не удалось загрузить предстоящие встречи</p>
      <Button class="mt-3" variant="outline" @click="load">Попробовать снова</Button>
    </div>
    <div v-else-if="!state.items.length" class="list-state" role="status">
      <p class="text-base font-semibold">Предстоящих встреч нет</p>
      <p class="text-sm text-muted-foreground">Здесь появятся встречи, на которые запишутся гости.</p>
    </div>
    <template v-else>
      <p class="mb-4">Часовой пояс: МСК (UTC+3)</p>
      <ol class="grid gap-4 text-left">
        <li v-for="appointment in state.items" :key="appointment.id">
          <Card class="gap-1 p-5 wrap-anywhere">
            <strong v-if="appointment.isCurrent">Сейчас</strong>
            <p>{{ appointment.date }}, {{ appointment.start }}–{{ appointment.end }}</p>
            <h2 class="text-xl font-semibold whitespace-pre-wrap">{{ appointment.meetingType.title }}</h2>
            <p class="my-2 whitespace-pre-wrap">{{ appointment.meetingType.description }}</p>
            <p class="whitespace-pre-wrap">Имя: {{ appointment.guestName }}</p>
            <p>Email: {{ appointment.guestEmail }}</p>
          </Card>
        </li>
      </ol>
    </template>
  </section>
</template>
