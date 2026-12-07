<script setup lang="ts">
import { listUpcomingAppointments, type UpcomingAppointment } from '../api/generated'
import { trimMeetingText, usableMeetingType } from '../meetingType'
import { useList } from '../lib/useList'
import { calendarDateMillis, displayDate, isWorkday, isWorkingSlot } from '../lib/calendarTime'
import { validateContacts } from '../lib/guestContacts'
import { Button } from './ui/button'
import { Card } from './ui/card'
import { CalendarDays, User } from '@lucide/vue'
import MeetingTypeInfo from './MeetingTypeInfo.vue'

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
    <ol v-else class="space-y-3">
      <li v-for="appointment in state.items" :key="appointment.id">
        <Card class="gap-4 p-5">
          <MeetingTypeInfo :meeting-type="appointment.meetingType" />
          <div class="space-y-2 border-t pt-4 text-sm">
            <p class="flex items-start gap-2">
              <CalendarDays class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>{{ displayDate(appointment.date) }} · <span class="whitespace-nowrap">{{ appointment.start }}–{{ appointment.end }}</span> <span class="whitespace-nowrap text-muted-foreground">МСК (UTC+3)</span>
                <strong v-if="appointment.isCurrent" class="ml-1">Сейчас</strong>
              </span>
            </p>
            <p class="flex items-start gap-2">
              <User class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span class="min-w-0 wrap-anywhere"><span class="whitespace-pre-wrap">{{ appointment.guestName }}</span> · <span class="text-muted-foreground">{{ appointment.guestEmail }}</span></span>
            </p>
          </div>
        </Card>
      </li>
    </ol>
  </section>
</template>
