<script>
import { mapGetters } from 'vuex';
import Spinner from 'dashboard/components-next/spinner/Spinner.vue';

export default {
  components: {
    Spinner,
  },
  props: {
    emptyStateMessage: {
      type: String,
      default: '',
    },
  },
  computed: {
    ...mapGetters({
      uiFlags: 'notifications/getUIFlags',
    }),
    emptyMessage() {
      if (this.emptyStateMessage) {
        return this.emptyStateMessage;
      }
      return this.$t('INBOX.LIST.NOTE');
    },
  },
};
</script>

<template>
  <div
    class="relative items-center justify-center hidden w-full h-full overflow-hidden text-center bg-n-surface-1 lg:flex"
  >
    <div
      aria-hidden="true"
      class="absolute left-1/2 top-1/2 size-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(8,124,240,0.09),transparent_68%)]"
    />
    <div v-if="uiFlags.isFetching" class="flex justify-center my-4">
      <Spinner class="text-n-brand" />
    </div>
    <div v-else class="relative flex max-w-xl flex-col items-center gap-4 px-8">
      <div
        class="relative mb-2 grid size-28 place-items-center rounded-[2rem] bg-n-blue-3/70 text-n-brand shadow-[0_20px_60px_rgba(8,124,240,0.18)]"
      >
        <span class="i-lucide-inbox size-14" />
        <span
          class="absolute -right-8 top-0 grid h-11 w-16 place-items-center rounded-2xl rounded-bl-sm bg-n-brand text-white shadow-lg"
        >
          <span class="i-lucide-message-circle-more size-6" />
        </span>
      </div>
      <h2 class="text-3xl font-semibold tracking-tight text-[#082b52]">
        {{ $t('INBOX.LIST.NO_NOTIFICATIONS') }}
      </h2>
      <p class="max-w-md text-base leading-6 text-n-slate-10">
        {{ emptyMessage }}
      </p>
      <div class="mt-3 flex items-center gap-3">
        <RouterLink
          :to="{ name: 'home' }"
          class="flex h-11 items-center gap-2 rounded-xl bg-n-brand px-5 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(8,124,240,0.25)] transition hover:brightness-110"
        >
          <span class="i-lucide-messages-square size-5" />
          {{ $t('SIDEBAR.CONVERSATIONS') }}
        </RouterLink>
        <RouterLink
          :to="{ name: 'search' }"
          class="flex h-11 items-center gap-2 rounded-xl border border-n-weak bg-n-solid-1 px-5 text-sm font-semibold text-n-slate-12 transition hover:border-n-blue-7 hover:text-n-brand"
        >
          <span class="i-lucide-search size-5" />
          {{ $t('COMBOBOX.SEARCH_PLACEHOLDER') }}
        </RouterLink>
      </div>
      <div
        class="mt-5 flex w-full items-start gap-3 rounded-2xl border border-n-blue-4/60 bg-n-blue-2/50 p-4 text-start"
      >
        <span
          class="i-lucide-sparkles mt-0.5 size-5 flex-shrink-0 text-n-brand"
        />
        <p class="text-sm leading-5 text-n-slate-11">
          {{ $t('INBOX.LIST.NOTE') }}
        </p>
      </div>
    </div>
  </div>
</template>
