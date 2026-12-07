<script setup lang="ts">
import { ref } from 'vue'
import MeetingCatalog from './MeetingCatalog.vue'
import UpcomingAppointments from './UpcomingAppointments.vue'
import CreateMeetingType from './CreateMeetingType.vue'
import { Button } from './ui/button'
import { Dialog, DialogTrigger } from './ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'

const editing = ref(false)
const section = ref('types')
const revision = ref(0)

function created() {
  editing.value = false
  section.value = 'types'
  revision.value++
}
</script>

<template>
  <Tabs v-model="section" class="mt-6 w-full gap-5">
    <div class="flex items-end justify-between gap-2 border-b">
      <TabsList variant="line" aria-label="Раздел управления">
        <TabsTrigger value="types">Типы встреч</TabsTrigger>
        <TabsTrigger value="upcoming">Предстоящие встречи</TabsTrigger>
      </TabsList>
      <Dialog v-model:open="editing">
        <DialogTrigger as-child><Button class="mb-1.5 h-9">Создать тип</Button></DialogTrigger>
        <CreateMeetingType v-if="editing" @close="editing = false" @created="created" />
      </Dialog>
    </div>
    <TabsContent value="types" :tabindex="-1">
      <p v-if="revision" class="mb-3" role="status">Тип встречи создан</p>
      <MeetingCatalog :key="revision" owner />
    </TabsContent>
    <TabsContent value="upcoming"><UpcomingAppointments /></TabsContent>
  </Tabs>
</template>
