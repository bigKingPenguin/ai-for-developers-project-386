<script setup lang="ts">
import { ref } from 'vue'
import MeetingCatalog from './MeetingCatalog.vue'
import PageContent from './PageContent.vue'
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
  <Tabs v-model="section" class="min-h-0 w-full flex-1 gap-0">
    <div class="page-container management-toolbar shrink-0 pt-4">
      <div class="flex flex-wrap items-end gap-2 border-b">
        <TabsList aria-label="Раздел управления" variant="line" class="min-w-min flex-[1_1_min-content]">
          <TabsTrigger value="types" class="max-sm:px-1">Форматы встреч</TabsTrigger>
          <TabsTrigger value="upcoming" class="max-sm:px-1">Предстоящие встречи</TabsTrigger>
        </TabsList>
        <Dialog v-if="section === 'types'" v-model:open="editing">
          <DialogTrigger as-child><Button class="mb-1.5 ml-auto h-9">Создать формат</Button></DialogTrigger>
          <CreateMeetingType v-if="editing" @close="editing = false" @created="created" />
        </Dialog>
      </div>
    </div>
    <PageContent :reset-on="section">
      <div class="page-container py-5">
        <TabsContent value="types" :tabindex="-1">
          <MeetingCatalog :key="revision" owner />
        </TabsContent>
        <TabsContent value="upcoming"><UpcomingAppointments /></TabsContent>
      </div>
    </PageContent>
  </Tabs>
</template>
