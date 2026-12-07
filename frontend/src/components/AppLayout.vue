<template>
  <div class="grid h-dvh grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] overflow-clip">
    <header class="border-b">
      <div class="page-container flex items-center gap-3 py-4">
        <img src="/bao-dial.svg" width="32" height="32" alt="" />
        <span class="font-serif text-lg font-semibold">By Appointment Only</span>
      </div>
    </header>

    <main class="flex min-h-0 flex-col">
      <slot name="heading" />
      <slot />
    </main>

    <footer class="border-t px-6 py-5 text-center font-serif text-sm italic text-muted-foreground">
      Exclusively by appointment.
    </footer>
  </div>
</template>
