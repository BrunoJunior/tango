<script setup lang="ts">
import { ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { exportBackup, importBackup, type BackupFile } from '../../application/backup.ts'
import { InvalidFileError } from '../../application/imported-file.ts'
import { importLegacyProgress } from '../../application/legacy-import.ts'
import AppButton from '../shared/AppButton.vue'
import HeaderScreen from '../shared/HeaderScreen.vue'
import { applyTheme } from '../shared/apply-theme.ts'

/** Local: no session runs while this screen shows, so nothing else needs to know (D85). */
const busy = ref(false)
/** Outcome of the last export or import. */
const fileStatus = ref<string | null>(null)
const fileError = ref<string | null>(null)

// Leaving during an import would drop its outcome unseen: header icons and Android back wait (D86).
onBeforeRouteLeave(() => !busy.value)

const OVERWRITE_QUESTION = 'Données déjà existantes, êtes-vous sûr de vouloir les écraser ?'

function onLegacyFile(event: Event): Promise<void> {
  return importPickedFile(event, 'Fichier de suivi invalide', async (content, confirmOverwrite) => {
    const imported = await importLegacyProgress(content, confirmOverwrite)
    return (
      imported &&
      `Import réussi : ${imported.kanji} kanji, ${imported.words} mots et ${imported.notes} notes.`
    )
  })
}

function onBackupFile(event: Event): Promise<void> {
  return importPickedFile(
    event,
    'Fichier de sauvegarde invalide',
    async (content, confirmOverwrite) => {
      const restored = await importBackup(content, confirmOverwrite)
      if (!restored) return null
      // A version 4 or 5 file has no theme: the stored one, shown, stays (D107).
      if (restored.settings?.theme) applyTheme(restored.settings.theme)
      const parts = [
        count(restored.cards.length, 'carte'),
        count(restored.reviews.length, 'révision'),
        count(restored.notes.length, 'note'),
        count(restored.sessions.length, 'session'),
        // Only a version 4, 5 or 6 file carries settings; an older one leaves them as they are (D91).
        ...(restored.settings ? ['les paramètres'] : []),
      ]
      return `Sauvegarde restaurée : ${parts.slice(0, -1).join(', ')} et ${parts.at(-1) ?? ''}.`
    },
  )
}

/** Imports the picked file; `importFile` gives the success message, or null when declined. */
async function importPickedFile(
  event: Event,
  invalidFile: string,
  importFile: (content: string, confirmOverwrite: () => boolean) => Promise<string | null>,
): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // Cleared so that picking the same file again still fires a change.
  input.value = ''
  if (!file) return
  await runFileAction('Impossible d’importer le fichier. Rien n’a été importé.', async () => {
    try {
      fileStatus.value = await importFile(await file.text(), () =>
        window.confirm(OVERWRITE_QUESTION),
      )
    } catch (cause) {
      if (!(cause instanceof InvalidFileError)) throw cause
      console.error(cause)
      fileError.value = `${invalidFile} : ${cause.message}. Rien n’a été importé.`
    }
  })
}

function onExport(): Promise<void> {
  return runFileAction('Impossible d’exporter la sauvegarde.', async () => {
    const file = await exportBackup(new Date())
    download(file)
    fileStatus.value = `Sauvegarde exportée : ${file.name}.`
  })
}

function download({ name, content }: BackupFile): void {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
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
    <AppButton type="button" :disabled="busy" @click="onExport">Exporter une sauvegarde</AppButton>
    <label>
      Restaurer une sauvegarde
      <input
        type="file"
        accept="application/json,.json"
        class="border-dashed"
        :disabled="busy"
        @change="onBackupFile"
      />
    </label>
    <label>
      Importer l’ancien suivi (<code>suivi_japonais.json</code>)
      <input
        type="file"
        accept="application/json,.json"
        class="border-dashed"
        :disabled="busy"
        @change="onLegacyFile"
      />
    </label>
    <p v-if="fileStatus" role="status">{{ fileStatus }}</p>
    <p v-if="fileError" role="alert" class="text-error">{{ fileError }}</p>
  </HeaderScreen>
</template>
