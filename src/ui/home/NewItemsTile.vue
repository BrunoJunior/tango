<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { KindCounts } from '../../application/session.ts'
import { subScreenState } from '../router.ts'
import AppTile from '../shared/AppTile.vue'
import TileChevron from '../shared/TileChevron.vue'
import KindLines from './KindLines.vue'

/** The « Nouvelles cartes du jour » tile of home, opening their sheets (D128). */
const props = defineProps<{ counts: KindCounts }>()

const total = computed(() => Object.values(props.counts).reduce((sum, count) => sum + count, 0))

// Read when the tile shows, on home's history entry (D98).
const newItemsState = subScreenState()
</script>

<template>
  <section aria-labelledby="new-items">
    <!-- Nothing to open without a new item: the tile is then no link. -->
    <AppTile
      :as="total > 0 ? RouterLink : 'div'"
      :to="total > 0 ? { name: 'newItems', state: newItemsState } : undefined"
      class="flex items-center gap-3 text-ink no-underline"
    >
      <div class="flex-1">
        <h2 id="new-items" class="text-lg font-bold">Nouvelles cartes du jour</h2>
        <template v-if="total > 0">
          <p class="text-score font-semibold text-accent">{{ total }}</p>
          <KindLines :counts="counts" />
        </template>
        <p v-else class="text-muted">Pas de nouveauté aujourd’hui, reviens demain !</p>
      </div>
      <TileChevron v-if="total > 0" />
    </AppTile>
  </section>
</template>
