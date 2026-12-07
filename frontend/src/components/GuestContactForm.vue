<script setup lang="ts">
import { computed, watch } from 'vue'
import { contactMessage, validateContacts, type Contacts, type ContactErrors } from '../lib/guestContacts'
import { trimMeetingText } from '../meetingType'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'

const contacts = defineModel<Contacts>({ required: true })
const errors = defineModel<ContactErrors>('errors', { required: true })
const emit = defineEmits<{ review: [] }>()
const normalized = computed(() => ({
  guestName: trimMeetingText(contacts.value.guestName),
  guestEmail: trimMeetingText(contacts.value.guestEmail),
}))
for (const field of ['guestName', 'guestEmail'] as const) {
  watch(() => contacts.value[field], () => {
    if (errors.value[field]) errors.value = { ...errors.value, [field]: validateContacts(normalized.value)[field] }
  }, { flush: 'sync' })
}
function review() {
  const validation = validateContacts(normalized.value)
  errors.value = validation
  if (validation.guestName || validation.guestEmail) return
  contacts.value = normalized.value
  emit('review')
}
</script>

<template>
  <form class="mt-5 grid w-full max-w-md gap-2" @submit.prevent="review">
    <p class="mb-2 text-sm text-muted-foreground">Укажите тестовые контакты: имя и email будут видны в публичном разделе управления.</p>
    <Label for="guestName">Имя</Label>
    <Input id="guestName" v-model="contacts.guestName" name="guestName" autocomplete="name"
      @multiline-paste="errors.guestName = contactMessage('guestName', 'must_be_single_line')"
      aria-required="true" :aria-invalid="!!errors.guestName" :aria-describedby="errors.guestName ? 'name-error' : undefined" />
    <div id="name-error" class="field-feedback"><span v-if="errors.guestName" role="alert">{{ errors.guestName }}</span></div>
    <Label for="guestEmail">Email</Label>
    <Input id="guestEmail" v-model="contacts.guestEmail" name="guestEmail" inputmode="email" autocomplete="email"
      @multiline-paste="errors.guestEmail = contactMessage('guestEmail', 'invalid_email')"
      aria-required="true" :aria-invalid="!!errors.guestEmail" :aria-describedby="errors.guestEmail ? 'email-error' : undefined" />
    <div id="email-error" class="field-feedback"><span v-if="errors.guestEmail" role="alert">{{ errors.guestEmail }}</span></div>
    <Button class="justify-self-start" type="submit">Перейти к подтверждению</Button>
  </form>
</template>
