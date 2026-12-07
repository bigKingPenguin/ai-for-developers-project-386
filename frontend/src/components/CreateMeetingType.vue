<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { createMeetingType, type FieldError, type MeetingTypeInput } from '../api/generated'
import { durationOptions, isJson, trimMeetingText, usableMeetingType } from '../meetingType'
import { Button } from './ui/button'

const emit = defineEmits<{ close: [], created: [] }>()
const dialog = ref<HTMLDialogElement>()
const form = reactive<MeetingTypeInput>({ title: '', description: '', durationMinutes: 30 })
const saving = ref(false)
const message = ref('')
type Field = Extract<FieldError['field'], 'title' | 'description' | 'durationMinutes'>
const errors = ref<Partial<Record<Field, string>>>({})
const required = 'Заполните поле'
const invalidType = 'Проверьте значение поля'
const hints: Record<Field, Partial<Record<FieldError['code'], string>>> = {
  title: { required, invalid_type: invalidType, too_long: 'Введите не более 100 символов', must_be_single_line: 'Введите название в одну строку' },
  description: { required, invalid_type: invalidType, too_long: 'Введите не более 500 символов' },
  durationMinutes: { required, invalid_type: invalidType, unsupported_duration: 'Выберите 15, 30 или 60 минут' },
}
onMounted(() => dialog.value?.showModal())

function cancel() {
  if (saving.value) return
  dialog.value?.close()
  emit('close')
}

function isMeetingField(field: FieldError['field']): field is Field {
  return Object.hasOwn(hints, field)
}

function showFieldErrors(fields: FieldError[]) {
  if (!Array.isArray(fields) || !fields.length) return false
  const messages: Partial<Record<Field, string>> = {}
  for (const entry of fields) {
    if (!entry || !isMeetingField(entry.field) || !Object.hasOwn(hints[entry.field], entry.code) || messages[entry.field]) return false
    messages[entry.field] = hints[entry.field][entry.code]
  }
  errors.value = messages
  return true
}

async function submit() {
  if (saving.value) return
  const body = { ...form, title: trimMeetingText(form.title), description: trimMeetingText(form.description) }
  message.value = ''
  errors.value = {}
  for (const [field, limit] of [['title', 100], ['description', 500]] as const) {
    if (!body[field]) errors.value[field] = required
    else if ([...body[field]].length > limit) errors.value[field] = hints[field].too_long
    else if (field === 'title' && /[\r\n\v\f\u0085\u2028\u2029]/u.test(body.title)) errors.value.title = hints.title.must_be_single_line
  }
  if (Object.keys(errors.value).length) return
  saving.value = true
  try {
    const { response, data, error } = await createMeetingType({ body, redirect: 'error' })
    if (response?.status === 201 && isJson(response) && data && usableMeetingType(data) &&
      data.title === body.title && data.description === body.description && data.durationMinutes === body.durationMinutes) {
      dialog.value?.close()
      emit('created')
      return
    }
    if (isJson(response) && response?.status === 409 && error?.code === 'duplicate_meeting_type' && !Object.hasOwn(error, 'fields')) {
      message.value = 'Тип встречи с таким названием, описанием и длительностью уже существует'
      return
    }
    if (isJson(response) && response?.status === 422 && error?.code === 'validation_failed' && showFieldErrors(error.fields)) return
  } catch {
    // Потеря ответа не подтверждает создание.
  } finally {
    saving.value = false
  }
  message.value = 'Не удалось создать тип встречи. Попробуйте ещё раз'
}
</script>

<template>
  <dialog ref="dialog" aria-labelledby="create-heading" class="m-auto w-11/12 max-w-md rounded-xl border bg-background p-6 text-left text-foreground backdrop:bg-black/50"
    @cancel.prevent="cancel">
    <h2 id="create-heading" class="text-xl font-semibold">Создать тип встречи</h2>
    <form class="mt-4 grid gap-4" @submit.prevent="submit">
      <label class="grid gap-1">Название
        <textarea v-model="form.title" name="title" rows="1" class="rounded-md border p-2" :disabled="saving"
          :aria-invalid="!!errors.title" :aria-describedby="errors.title ? 'title-error' : undefined" />
        <span v-if="errors.title" id="title-error" role="alert">{{ errors.title }}</span>
      </label>
      <label class="grid gap-1">Описание
        <textarea v-model="form.description" name="description" rows="4" class="rounded-md border p-2" :disabled="saving"
          :aria-invalid="!!errors.description" :aria-describedby="errors.description ? 'description-error' : undefined" />
        <span v-if="errors.description" id="description-error" role="alert">{{ errors.description }}</span>
      </label>
      <label class="grid gap-1">Длительность
        <select v-model="form.durationMinutes" name="durationMinutes" class="rounded-md border p-2" :disabled="saving"
          :aria-invalid="!!errors.durationMinutes" :aria-describedby="errors.durationMinutes ? 'duration-error' : undefined">
          <option v-for="minutes in durationOptions" :key="minutes" :value="minutes">{{ minutes }} минут</option>
        </select>
        <span v-if="errors.durationMinutes" id="duration-error" role="alert">{{ errors.durationMinutes }}</span>
      </label>
      <p v-if="message" role="alert">{{ message }}</p>
      <div class="flex gap-2">
        <Button type="submit" :disabled="saving">{{ saving ? 'Сохраняем…' : 'Сохранить' }}</Button>
        <Button type="button" variant="outline" :disabled="saving" @click="cancel">Отмена</Button>
      </div>
    </form>
  </dialog>
</template>
