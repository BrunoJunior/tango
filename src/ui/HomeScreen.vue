<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  resumeSession,
  settleLatestSession,
  startSession,
  type ResumableSession,
  type Session,
} from '../application/session.ts'
import { exportBackup, importBackup, type BackupFile } from '../application/backup.ts'
import { InvalidFileError } from '../application/imported-file.ts'
import { importLegacyProgress } from '../application/legacy-import.ts'
import { useSession } from './use-session.ts'

const router = useRouter()
const { busy, run, showSession } = useSession()
/** Set when Commencer finds nothing due and no new item left today: no empty session starts. */
const nothingToReview = ref(false)
/** Outcome of the last export or import, on the home screen. */
const fileStatus = ref<string | null>(null)
const fileError = ref<string | null>(null)
/**
 * The interrupted session the home screen offers to resume instead of starting one, read each time
 * home shows; undefined until read, so that Commencer is never tapped while one is resumable (D79).
 */
const resumable = ref<ResumableSession | null | undefined>(undefined)

/** Never blocks the home screen: on failure, no resume is offered. */
async function refreshResumable(): Promise<void> {
  resumable.value = undefined
  try {
    resumable.value = await settleLatestSession(new Date())
  } catch (cause) {
    console.error(cause)
    resumable.value = null
  }
}
// Home shows again each time it is routed to: after a session, an import or another screen.
void refreshResumable()

async function start(): Promise<void> {
  fileStatus.value = null
  fileError.value = null
  await run('Impossible de charger les kanji et les mots.', async () => {
    const started = await startSession(new Date())
    nothingToReview.value = started.items.length === 0
    if (nothingToReview.value) return
    openSession(started, 0)
  })
}

async function resume(): Promise<void> {
  fileStatus.value = null
  fileError.value = null
  nothingToReview.value = false
  await run('Impossible de reprendre la session.', async () => {
    // Read again: home may have stayed open past 4 a.m., or another tab may have answered (D79).
    const interrupted = await settleLatestSession(new Date())
    const resumed = interrupted && (await resumeSession(interrupted))
    // Gone, or abandoned as it could not be rebuilt: Commencer takes its place (D79).
    if (!interrupted || !resumed) resumable.value = null
    else openSession(resumed, interrupted.position)
  })
}

/** A push: Android back on the session comes back here (D82). */
function openSession(shown: Session, position: number): void {
  showSession(shown, position)
  void router.push({ name: 'session' })
}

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
      return (
        restored &&
        `Sauvegarde restaurée : ${count(restored.cards.length, 'carte')}, ` +
          `${count(restored.reviews.length, 'révision')}, ${count(restored.notes.length, 'note')} ` +
          `et ${count(restored.sessions.length, 'session')}.`
      )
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
      // The sessions were replaced: the one offered may be gone.
      await refreshResumable()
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

/** Runs a home-screen file action with buttons disabled; on failure, shows the message there. */
async function runFileAction(failure: string, action: () => Promise<void>): Promise<void> {
  fileStatus.value = null
  fileError.value = null
  nothingToReview.value = false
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
  <p v-if="nothingToReview" class="message" role="status">
    Rien à réviser : aucune révision due et plus de nouveauté pour aujourd’hui. Reviens demain !
  </p>
  <button v-if="resumable" type="button" class="primary" :disabled="busy" @click="resume">
    Reprendre la session ({{ resumable.position + 1 }} / {{ resumable.questions.length }})
  </button>
  <button
    v-else-if="resumable === null"
    type="button"
    class="primary"
    :disabled="busy"
    @click="start"
  >
    Commencer
  </button>
  <section class="files">
    <button type="button" :disabled="busy" @click="onExport">Exporter une sauvegarde</button>
    <label>
      Restaurer une sauvegarde
      <input type="file" accept="application/json,.json" :disabled="busy" @change="onBackupFile" />
    </label>
    <label>
      Importer l’ancien suivi (<code>suivi_japonais.json</code>)
      <input type="file" accept="application/json,.json" :disabled="busy" @change="onLegacyFile" />
    </label>
    <p v-if="fileStatus" role="status">{{ fileStatus }}</p>
    <p v-if="fileError" role="alert">{{ fileError }}</p>
  </section>
</template>
