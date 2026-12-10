<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { KindCounts } from '../../application/session.ts'
import { subScreenState } from '../router.ts'
import AppTile from '../shared/AppTile.vue'
import TileChevron from '../shared/TileChevron.vue'
import KindLines from './KindLines.vue'

/**
 * A tile of home counting items by kind and opening their sheets: « Nouvelles cartes du jour »
 * (D128) and « Ma liste » (D131). `headingId` names the region.
 */
const props = defineProps<{
  title: string
  headingId: string
  route: 'newItems' | 'studyList'
  emptyText: string
  counts: KindCounts
}>()

const total = computed(() => Object.values(props.counts).reduce((sum, count) => sum + count, 0))

// Read when the tile shows, on home's history entry (D98).
const sheetsState = subScreenState()
</script>

<template>
  <section :aria-labelledby="headingId">
    <!-- Nothing to open without an item: the tile is then no link. -->
    <AppTile
      :as="total > 0 ? RouterLink : 'div'"
      :to="total > 0 ? { name: route, state: sheetsState } : undefined"
      class="flex items-center gap-3 text-ink no-underline"
    >
      <div class="flex-1">
        <h2 :id="headingId" class="text-lg font-bold">{{ title }}</h2>
        <template v-if="total > 0">
          <p class="text-score font-semibold text-accent">{{ total }}</p>
          <KindLines :counts="counts" />
        </template>
        <p v-else class="text-muted">{{ emptyText }}</p>
      </div>
      <TileChevron v-if="total > 0" />
    </AppTile>
  </section>
</template>
