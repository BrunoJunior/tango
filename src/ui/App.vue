<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  answerQuestion,
  finishSession,
  resumeSession,
  settleLatestSession,
  startSession,
  type Claim,
  type ResumableSession,
  type SelfAssessment,
  type Session,
} from '../application/session.ts'
import { exportBackup, importBackup, type BackupFile } from '../application/backup.ts'
import { InvalidFileError } from '../application/imported-file.ts'
import { importLegacyProgress } from '../application/legacy-import.ts'
import CorrectionScreen from './CorrectionScreen.vue'
import QuestionScreen from './QuestionScreen.vue'

// No router: the screen follows from this state (see screen below).
const session = ref<Session | null>(null)
const index = ref(0)
/** Null while the question is asked; the first choice once the correction is shown. */
const claim = ref<Claim | null>(null)
/** The choice picked after "Pas sûr", once saved; null otherwise. */
const chosen = ref<string | null>(null)
const typedAnswer = ref('')
/** Score out of 20, set once the last answer of the session is saved. */
const score = ref<number | null>(null)
const busy = ref(false)
const error = ref<string | null>(null)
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

const current = computed(() => session.value?.items[index.value])
const screen = computed(() => {
  if (error.value !== null) return 'error'
  if (session.value === null) return 'home'
  if (current.value === undefined) return 'end'
  if (claim.value === null) return 'question'
  return claim.value === 'unsure' && chosen.value === null ? 'choices' : 'correction'
})

// The new screen puts a button where the one just tapped was: without this pause, the second
// tap of a double tap would answer the next question unseen (e.g. "Suivant" then "Je ne sais pas").
const SETTLE_MS = 350
const settling = ref(false)
let settleTimer: ReturnType<typeof setTimeout> | undefined
watch(screen, () => {
  clearTimeout(settleTimer)
  settling.value = true
  settleTimer = setTimeout(() => (settling.value = false), SETTLE_MS)
})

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
void refreshResumable()

async function start(): Promise<void> {
  fileStatus.value = null
  fileError.value = null
  await run('Impossible de charger les kanji et les mots.', async () => {
    const started = await startSession(new Date())
    nothingToReview.value = started.items.length === 0
    if (nothingToReview.value) return
    showSession(started, 0)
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
    else showSession(resumed, interrupted.position)
  })
}

function showSession(shown: Session, position: number): void {
  session.value = shown
  index.value = position
  score.value = null
  showQuestion()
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

async function onClaim(choice: Claim): Promise<void> {
  // "Je ne sais pas" already settles the answer path: save it before showing the correction.
  if (choice === 'dontKnow' && !(await save({ claim: 'dontKnow' }))) return
  claim.value = choice
}

async function onChoose(choice: string): Promise<void> {
  const wasRight = choice === current.value?.multipleChoice.answer
  if (await save({ claim: 'unsure', wasRight })) chosen.value = choice
}

async function onChecked(wasRight: boolean): Promise<void> {
  if (await save({ claim: 'know', wasRight })) next()
}

function next(): void {
  index.value += 1
  showQuestion()
}

function showQuestion(): void {
  claim.value = null
  chosen.value = null
  typedAnswer.value = ''
}

function save(assessment: SelfAssessment): Promise<boolean> {
  return run("Impossible d'enregistrer la réponse.", async () => {
    if (!session.value || !current.value) throw new Error('No question to answer')
    const now = new Date()
    await answerQuestion(
      {
        sessionId: session.value.id,
        cardKey: current.value.cardKey,
        assessment,
        typedAnswer: typedAnswer.value,
      },
      now,
    )
    // The session ends with its last answer, even if the app is closed on that correction (D75).
    if (index.value === session.value.items.length - 1) {
      score.value = await finishSession(session.value.id, now)
    }
  })
}

/** Runs an action with buttons disabled; on failure, shows the message instead of the quiz. */
async function run(failure: string, action: () => Promise<void>): Promise<boolean> {
  busy.value = true
  try {
    await action()
    return true
  } catch (cause) {
    console.error(cause)
    error.value = failure
    return false
  } finally {
    busy.value = false
  }
}

function goHome(): void {
  session.value = null
  error.value = null
  nothingToReview.value = false
  void refreshResumable()
}
</script>

<template>
  <header>
    <h1>Tango</h1>
  </header>
  <main :class="{ settling }">
    <template v-if="screen === 'home'">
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
          <input
            type="file"
            accept="application/json,.json"
            :disabled="busy"
            @change="onBackupFile"
          />
        </label>
        <label>
          Importer l’ancien suivi (<code>suivi_japonais.json</code>)
          <input
            type="file"
            accept="application/json,.json"
            :disabled="busy"
            @change="onLegacyFile"
          />
        </label>
        <p v-if="fileStatus" role="status">{{ fileStatus }}</p>
        <p v-if="fileError" role="alert">{{ fileError }}</p>
      </section>
    </template>
    <template v-else-if="(screen === 'question' || screen === 'choices') && session && current">
      <QuestionScreen
        v-model:typed-answer="typedAnswer"
        :item="current"
        :position="index + 1"
        :total="session.items.length"
        :busy="busy"
        :choices="screen === 'choices' ? current.multipleChoice.choices : null"
        @claim="onClaim"
        @choose="onChoose"
      />
    </template>
    <template v-else-if="screen === 'correction' && current && claim">
      <CorrectionScreen
        :item="current"
        :claim="claim"
        :typed-answer="typedAnswer"
        :chosen="chosen"
        :busy="busy"
        @checked="onChecked"
        @next="next"
      />
    </template>
    <template v-else-if="screen === 'end'">
      <p class="message">Session terminée.</p>
      <p v-if="score !== null" class="score">
        Note : {{ score.toLocaleString('fr-FR', { maximumFractionDigits: 1 }) }} / 20
      </p>
      <button type="button" class="primary" @click="goHome">Retour à l’accueil</button>
    </template>
    <template v-else-if="screen === 'error'">
      <p class="message" role="alert">{{ error }}</p>
      <button type="button" class="primary" @click="goHome">Retour à l’accueil</button>
    </template>
  </main>
  <footer>
    <small>
      Données kanji :
      <a href="https://www.edrdg.org/wiki/index.php/KANJIDIC_Project">KANJIDIC2</a> © EDRDG, utilisé
      conformément à la <a href="https://www.edrdg.org/edrdg/licence.html">licence de l’EDRDG</a>,
      sens français complétés par Tango, licence
      <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>
    </small>
  </footer>
</template>

<style>
:root {
  --accent: #1e3a5f;
  --border: #c5ccd6;
  --muted: #5b6573;
  color-scheme: light;
  color: #1a1a1a;
  background: #fff;
  font-family: system-ui, sans-serif;
  line-height: 1.4;
}

body {
  margin: 0;
}

#app {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  max-width: 32rem;
  margin: 0 auto;
  padding: 0 1rem;
  box-sizing: border-box;
}

[lang='ja'] {
  font-family:
    'Noto Sans CJK JP', 'Noto Sans JP', 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Yu Gothic',
    Meiryo, sans-serif;
}

h1 {
  margin: 1rem 0;
  font-size: 1.5rem;
  color: var(--accent);
}

main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

main.settling button {
  pointer-events: none;
}

footer {
  padding: 1rem 0;
  color: var(--muted);
  text-align: center;
}

button {
  min-height: 3.25rem;
  padding: 0.5rem 1rem;
  border: 2px solid var(--accent);
  border-radius: 0.5rem;
  background: #fff;
  color: var(--accent);
  font: inherit;
  font-size: 1.125rem;
  font-weight: 600;
}

button.primary {
  background: var(--accent);
  color: #fff;
}

button:disabled {
  opacity: 0.5;
}

input {
  display: block;
  width: 100%;
  box-sizing: border-box;
  min-height: 3rem;
  margin-top: 0.25rem;
  padding: 0.5rem 0.75rem;
  border: 2px solid var(--border);
  border-radius: 0.5rem;
  font: inherit;
  font-size: 1.125rem;
}

.progress {
  margin: 0;
  color: var(--muted);
  text-align: right;
}

.kanji {
  margin: 0;
  font-size: clamp(6rem, 40vw, 10rem);
  font-weight: 400;
  line-height: 1.2;
  text-align: center;
}

.word {
  margin: 0;
  font-size: clamp(2.5rem, 12vw, 4rem);
  font-weight: 400;
  line-height: 1.6;
  text-align: center;
}

.reading,
.category {
  margin: 0;
  text-align: center;
}

.reading {
  font-size: 1.5rem;
}

.category {
  color: var(--muted);
}

.actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
  margin-top: auto;
  padding-bottom: 0.5rem;
}

.actions > :only-child {
  grid-column: 1 / -1;
}

.actions.three {
  grid-template-columns: repeat(3, 1fr);
}

.choices {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-top: auto;
  padding-bottom: 0.5rem;
}

.choices button {
  font-weight: 500;
}

.verdict {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  text-align: center;
}

.verdict.right {
  color: #1b6e3a;
}

.verdict.wrong {
  color: #a3261b;
}

.correction {
  display: grid;
  grid-template-columns: max-content 1fr;
  align-items: baseline;
  gap: 0.5rem 1rem;
  margin: 0;
  font-size: 1.125rem;
}

.correction dt {
  color: var(--muted);
}

.correction dd {
  margin: 0;
}

/* A reading never splits across lines: う（まれる）, not う（まれ / る）. The line breaks after 、. */
.kanji-reading {
  white-space: nowrap;
}

.message {
  font-size: 1.25rem;
  text-align: center;
}

.score {
  margin: 0;
  font-size: 2rem;
  font-weight: 600;
  color: var(--accent);
  text-align: center;
}

.files {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-top: auto;
  padding-bottom: 0.5rem;
  color: var(--muted);
}

.files p {
  margin: 0;
}

.files input {
  border-style: dashed;
}

.notes h3,
.particle-note h3 {
  margin: 0;
  font-size: 1.125rem;
  color: var(--muted);
}

.particle-note p {
  margin: 0.25rem 0 0;
}

.notes ul,
.particle-note ul {
  margin: 0.25rem 0 0;
  padding-left: 1.25rem;
}
</style>
