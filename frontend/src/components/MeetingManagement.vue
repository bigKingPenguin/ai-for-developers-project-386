<script setup lang="ts">
import { ref } from 'vue'
import MeetingCatalog from './MeetingCatalog.vue'
import UpcomingAppointments from './UpcomingAppointments.vue'
import CreateMeetingType from './CreateMeetingType.vue'
import { Button } from './ui/button'

const section = ref<'types' | 'upcoming'>('types')
const editing = ref(false)
const revision = ref(0)

function created() {
  editing.value = false
  revision.value++
}
</script>

<template>
  <div class="mt-6 w-full">
    <div class="flex flex-wrap justify-center gap-2" role="group" aria-label="Раздел управления">
      <Button :variant="section === 'types' ? 'default' : 'outline'" :aria-pressed="section === 'types'" @click="section = 'types'">Типы встреч</Button>
      <Button :variant="section === 'upcoming' ? 'default' : 'outline'" :aria-pressed="section === 'upcoming'" @click="section = 'upcoming'">Предстоящие встречи</Button>
    </div>
    <template v-if="section === 'types'">
      <Button class="mt-5" @click="editing = true">Создать тип</Button>
      <p v-if="revision" class="mt-3" role="status">Тип встречи создан</p>
      <MeetingCatalog :key="revision" owner />
      <CreateMeetingType v-if="editing" @close="editing = false" @created="created" />
    </template>
    <UpcomingAppointments v-else />
  </div>
</template>
