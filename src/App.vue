<script setup lang="ts">
import { computed } from 'vue'
import EnergySelector from './components/EnergySelector.vue'
import EncourageButton from './components/EncourageButton.vue'
import ToughLoveButton from './components/ToughLoveButton.vue'
import ToastNotification from './components/ToastNotification.vue'
import EnergyFilterToggle from './components/EnergyFilterToggle.vue'
import NowNextLaterBoard from './components/NowNextLaterBoard.vue'
import AddTaskButton from './components/AddTaskButton.vue'
import AddTaskModal from './components/AddTaskModal.vue'
import TaskDetailModal from './components/TaskDetailModal.vue'
import CompletedButton from './components/CompletedButton.vue'
import CompletedTasksPanel from './components/CompletedTasksPanel.vue'
import CelebrationNotification from './components/CelebrationNotification.vue'
import ConfettiLayer from './components/ConfettiLayer.vue'
import { useAddTaskModal } from './composables/useAddTaskModal'
import { useTaskDetail } from './composables/useTaskDetail'
import { useCompletedPanel } from './composables/useCompletedPanel'

const { isOpen: isAddTaskModalOpen } = useAddTaskModal()
const { isOpen: isTaskDetailOpen } = useTaskDetail()

const { isOpen: isCompletedPanelOpen } = useCompletedPanel()

const isAnyModalOpen = computed(
  () => isAddTaskModalOpen.value || isTaskDetailOpen.value || isCompletedPanelOpen.value
)
</script>

<template>
  <main tabindex="-1">
    <div
      class="app-background"
      :inert="isAnyModalOpen ? true : undefined"
      :aria-hidden="isAnyModalOpen ? 'true' : undefined"
    >
      <header id="app-header" class="brand">
        <div class="brand-text">
          <div class="logo">
            <svg class="logo-icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
              <path
                d="M4 16c0-2.5 2-4.5 4.5-4.5S13 13.5 13 16s-2 4.5-4.5 4.5S4 18.5 4 16z"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
              />
              <path
                d="M13 16h15"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
              />
            </svg>
            <h1>Untangle</h1>
            <AddTaskButton />
          </div>
          <p class="tagline">Space to think</p>
        </div>
        <div class="header-actions">
          <EnergySelector />
          <div class="header-buttons">
            <EncourageButton />
            <ToughLoveButton />
            <CompletedButton />
          </div>
        </div>
      </header>
      <EnergyFilterToggle />
      <NowNextLaterBoard />
      <ToastNotification />
    </div>
    <AddTaskModal v-if="isAddTaskModalOpen" />
    <CompletedTasksPanel v-if="isCompletedPanelOpen" />
    <TaskDetailModal v-if="isTaskDetailOpen" />
    <CelebrationNotification />
    <ConfettiLayer />
  </main>
</template>

<style scoped>
.app-background {
  display: contents;
}

.brand {
  /* In flow (not absolute) so the board always clears it, even when wrapped. The
     -8px margins cancel body's default 8px margin so content stays at x=24,y=24. */
  position: static;
  margin: -8px -8px 0;
  padding: 1.5rem 1.5rem 0;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  font-family:
    system-ui,
    -apple-system,
    sans-serif;
}

.logo {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.logo-icon {
  width: 1.75rem;
  height: 1.75rem;
  color: #1a1a1a;
  flex-shrink: 0;
}

h1 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: #1a1a1a;
}

.tagline {
  margin: 0.25rem 0 0 2.25rem;
  font-size: 0.85rem;
  font-weight: 400;
  color: #767676;
}

.header-buttons {
  display: contents;
}

.header-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.5rem;
  min-width: 0;
}

@media (max-width: 640px) {
  .brand {
    position: static;
    margin: 0;
    flex-direction: column;
    align-items: stretch;
    padding: 1.5rem 1.5rem 1rem;
  }

  .header-actions {
    width: 100%;
    flex-wrap: wrap;
    margin-top: 0.75rem;
  }

  .header-buttons {
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    gap: 0.25rem;
    flex: 0 0 auto;
    width: calc(100% + 2rem);
    margin-inline: -1rem;
  }
}
</style>
