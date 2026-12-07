<script setup lang="ts">
import { ref } from 'vue'
import MeetingCatalog from './MeetingCatalog.vue'
import UpcomingAppointments from './UpcomingAppointments.vue'
import CreateMeetingType from './CreateMeetingType.vue'
import { Button } from './ui/button'
import { Dialog, DialogTrigger } from './ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'

const editing = ref(false)
const revision = ref(0)

function created() {
  editing.value = false
  revision.value++
}
</script>

<template>
  <Tabs default-value="types" class="mt-6 w-full">
    <TabsList aria-label="Раздел управления" class="mx-auto">
      <TabsTrigger value="types">Типы встреч</TabsTrigger>
      <TabsTrigger value="upcoming">Предстоящие встречи</TabsTrigger>
    </TabsList>
    <TabsContent value="types" :tabindex="-1">
      <Dialog v-model:open="editing">
        <DialogTrigger as-child><Button class="mt-4">Создать тип</Button></DialogTrigger>
        <CreateMeetingType v-if="editing" @close="editing = false" @created="created" />
      </Dialog>
      <p v-if="revision" class="mt-3" role="status">Тип встречи создан</p>
      <MeetingCatalog :key="revision" owner />
    </TabsContent>
    <TabsContent value="upcoming"><UpcomingAppointments /></TabsContent>
  </Tabs>
</template>
