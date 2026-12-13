<script setup lang="ts">
import { RouterLink } from 'vue-router'
import type { BackupReminder } from '../../application/backup.ts'
import { subScreenState } from '../router.ts'
import AppTile from '../shared/AppTile.vue'
import TileChevron from '../shared/TileChevron.vue'

/** The « Sauvegarde à faire » tile of home, opening the backup screen (D137). */
defineProps<{ reminder: BackupReminder }>()

const exportDate = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

// Read when the tile shows, on home's history entry (D98).
const backupState = subScreenState()
</script>

<template>
  <section aria-labelledby="backup-reminder">
    <AppTile
      :as="RouterLink"
      :to="{ name: 'backup', state: backupState }"
      class="flex items-center gap-3 text-ink no-underline"
    >
      <div class="flex-1">
        <h2 id="backup-reminder" class="text-lg font-bold">Sauvegarde à faire</h2>
        <p class="text-muted">
          <template v-if="reminder.lastExport">
            Dernière sauvegarde le {{ exportDate.format(reminder.lastExport) }}
          </template>
          <template v-else>Jamais sauvegardé</template>
        </p>
        <p>Exporte ta progression pour ne pas la perdre.</p>
      </div>
      <TileChevron />
    </AppTile>
  </section>
</template>
