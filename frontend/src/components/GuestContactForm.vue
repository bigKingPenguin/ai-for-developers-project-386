<script setup lang="ts">
import { validateContacts, type Contacts, type ContactErrors } from '../lib/guestContacts'
import { trimMeetingText } from '../meetingType'
import { Button } from './ui/button'

const contacts = defineModel<Contacts>({ required: true })
const errors = defineModel<ContactErrors>('errors', { required: true })
const emit = defineEmits<{ review: [] }>()
function review() {
  const normalized = {
    guestName: trimMeetingText(contacts.value.guestName),
    guestEmail: trimMeetingText(contacts.value.guestEmail),
  }
  const validation = validateContacts(normalized)
  errors.value = validation
  if (validation.guestName || validation.guestEmail) return
  contacts.value = normalized
  emit('review')
}
</script>

<template>
  <form class="mx-auto mt-4 grid max-w-sm gap-2 text-left" @submit.prevent="review">
    <p>Укажите тестовые контакты: имя и email будут видны в публичном разделе управления.</p>
    <label for="guestName">Имя</label>
    <textarea id="guestName" v-model="contacts.guestName" name="guestName" rows="1" class="rounded-md border p-2"
      aria-required="true" :aria-invalid="!!errors.guestName" :aria-describedby="errors.guestName ? 'name-error' : undefined" />
    <p v-if="errors.guestName" id="name-error" role="alert">{{ errors.guestName }}</p>
    <label for="guestEmail">Email</label>
    <textarea id="guestEmail" v-model="contacts.guestEmail" name="guestEmail" inputmode="email" rows="1" class="rounded-md border p-2"
      aria-required="true" :aria-invalid="!!errors.guestEmail" :aria-describedby="errors.guestEmail ? 'email-error' : undefined" />
    <p v-if="errors.guestEmail" id="email-error" role="alert">{{ errors.guestEmail }}</p>
    <Button type="submit">Проверить данные</Button>
  </form>
</template>
