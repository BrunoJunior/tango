<script setup lang="ts">
import { ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import {
  BACKUP_MAX_BYTES,
  exportBackup,
  importBackup,
  recordExport,
  type BackupFile,
} from '../../application/backup.ts'
import { InvalidFileError } from '../../application/imported-file.ts'
import AppButton from '../shared/AppButton.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import { applyTheme } from '../shared/apply-theme.ts'

/** Local: no session runs while this screen shows, so nothing else needs to know (D85). */
const busy = ref(false)
/** Outcome of the last export or restore. */
const fileStatus = ref<string | null>(null)
const fileError = ref<string | null>(null)

// Leaving during a restore would drop its outcome unseen: header icons and Android back wait (D86).
onBeforeRouteLeave(() => !busy.value)

const OVERWRITE_QUESTION = 'Données déjà existantes, êtes-vous sûr de vouloir les écraser ?'

async function onBackupFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // Cleared so that picking the same file again still fires a change.
  input.value = ''
  if (!file) return
  // Checked before reading: a huge file would freeze or crash the tab; a gzip one's content is
  // checked again while it decompresses (D146).
  if (file.size > BACKUP_MAX_BYTES) {
    fileStatus.value = null
    fileError.value = `Fichier trop volumineux : ${BACKUP_MAX_BYTES / 1024 / 1024} Mo au plus. Rien n’a été importé.`
    return
  }
  await runFileAction('Impossible d’importer le fichier. Rien n’a été importé.', async () => {
    try {
      const restored = await importBackup(file, () => window.confirm(OVERWRITE_QUESTION))
      if (!restored) return
      // A version 4 or 5 file has no theme: the stored one, shown, stays (D107).
      if (restored.settings?.theme) applyTheme(restored.settings.theme)
      const parts = [
        count(restored.cards.length, 'carte'),
        count(restored.reviews.length, 'révision'),
        count(restored.notes.length, 'note'),
        count(restored.sessions.length, 'session'),
        // The personal list is always restored, empty for a file before version 9 (D131).
        `${count(restored.studyList.length, 'carte')} dans ta liste`,
        // Only a version 4 or later file carries settings; an older one leaves them as they are (D91).
        ...(restored.settings ? ['les paramètres'] : []),
      ]
      fileStatus.value = `Sauvegarde restaurée : ${parts.slice(0, -1).join(', ')} et ${parts.at(-1) ?? ''}.`
    } catch (cause) {
      if (!(cause instanceof InvalidFileError)) throw cause
      console.error(cause)
      fileError.value = `Fichier de sauvegarde invalide : ${cause.message}. Rien n’a été importé.`
    }
  })
}

async function onExport(): Promise<void> {
  if (busy.value) return
  await runFileAction('Impossible d’exporter la sauvegarde.', async () => {
    const now = new Date()
    const file = await exportBackup(now)
    download(file)
    // Only an export resets the home reminder, never a restore (D137).
    recordExport(now)
    fileStatus.value = `Sauvegarde exportée : ${file.name}.`
  })
}

function download({ name, content }: BackupFile): void {
  const url = URL.createObjectURL(content)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // Revoking at once can cancel the download on some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** Runs a file action with buttons disabled; on failure, shows the message on this screen. */
async function runFileAction(failure: string, action: () => Promise<void>): Promise<void> {
  fileStatus.value = null
  fileError.value = null
  busy.value = true
  try {
    await action()
  } catch (cause) {
    console.error(cause)
    fileError.value = failure
  } finally {
    busy.value = false
  }
}

function count(value: number, noun: string): string {
  return `${value} ${noun}${value > 1 ? 's' : ''}`
}
</script>

<template>
  <HeaderScreen title="Sauvegarde">
    <!-- Not disabled while busy: the focus would fall back to the page (D145). -->
    <AppButton type="button" :aria-disabled="busy" @click="onExport">
      Exporter une sauvegarde
    </AppButton>
    <label>
      Restaurer une sauvegarde
      <input
        type="file"
        accept="application/json,.json,application/gzip,application/x-gzip,.gz"
        class="border-dashed"
        :disabled="busy"
        @change="onBackupFile"
      />
    </label>
    <p role="status" class="empty:sr-only">{{ fileStatus }}</p>
    <p v-if="fileError" role="alert" class="text-error">{{ fileError }}</p>
  </HeaderScreen>
</template>
