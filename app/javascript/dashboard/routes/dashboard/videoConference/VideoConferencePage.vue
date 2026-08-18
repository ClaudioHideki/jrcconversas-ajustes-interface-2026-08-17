<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import VideoConferenceSettingsAPI from 'dashboard/api/videoConferenceSettings';
import {
  isValidVideoConferenceUrl,
  openVideoConferencePopup,
} from 'dashboard/helper/videoConference';

const { t } = useI18n();

const isLoading = ref(true);
const moderatorUrl = ref(null);
const spectatorUrl = ref(null);
const moderatorPassword = ref(null);
const spectatorPassword = ref(null);
const fallbackMessage = ref(null);
const visiblePasswords = ref({ moderator: false, spectator: false });
const copiedField = ref(null);

const isConfigured = computed(() =>
  Boolean(moderatorUrl.value || spectatorUrl.value)
);
const hasModeratorUrl = computed(() =>
  isValidVideoConferenceUrl(moderatorUrl.value)
);
const hasSpectatorUrl = computed(() =>
  isValidVideoConferenceUrl(spectatorUrl.value)
);

const loadConfiguration = async () => {
  isLoading.value = true;
  fallbackMessage.value = null;
  try {
    const { data } = await VideoConferenceSettingsAPI.getMine();
    moderatorUrl.value = data.moderator_url || null;
    spectatorUrl.value = data.spectator_url || null;
    moderatorPassword.value = data.moderator_password || null;
    spectatorPassword.value = data.spectator_password || null;
  } catch {
    moderatorUrl.value = null;
    spectatorUrl.value = null;
    moderatorPassword.value = null;
    spectatorPassword.value = null;
  } finally {
    isLoading.value = false;
  }
};

const getFreshVideoConferenceSetting = async () => {
  const { data } = await VideoConferenceSettingsAPI.getFreshMine();
  return data;
};

const togglePassword = role => {
  visiblePasswords.value[role] = !visiblePasswords.value[role];
};

const setFallbackMessage = message => {
  fallbackMessage.value = message;
};

const copyWithTextareaFallback = value => {
  const textarea = document.createElement('textarea');
  textarea.value = value;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();

  try {
    return document.execCommand('copy');
  } finally {
    document.body.removeChild(textarea);
  }
};

const enterConference = role => {
  fallbackMessage.value = null;
  openVideoConferencePopup({
    getSetting: getFreshVideoConferenceSetting,
    preferredRole: role,
    onBlocked: () =>
      setFallbackMessage(t('VIDEO_CONFERENCE.POPUP_BLOCKED')),
    onUnavailable: () =>
      setFallbackMessage(t('VIDEO_CONFERENCE.UNAVAILABLE')),
    onInvalidUrl: () =>
      setFallbackMessage(t('VIDEO_CONFERENCE.INVALID_URL')),
    onError: () => setFallbackMessage(t('VIDEO_CONFERENCE.OPEN_ERROR')),
  });
};

const openNewTab = url => {
  fallbackMessage.value = null;

  if (!isValidVideoConferenceUrl(url)) {
    fallbackMessage.value = t('VIDEO_CONFERENCE.INVALID_URL');
    return;
  }

  const tab = window.open(url, '_blank', 'noopener,noreferrer');
  if (!tab) fallbackMessage.value = t('VIDEO_CONFERENCE.POPUP_BLOCKED');
};

const copyValue = async (field, value) => {
  if (!value) return;

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
    } else if (!copyWithTextareaFallback(value)) {
      throw new Error('copy_failed');
    }

    copiedField.value = field;
    window.setTimeout(() => {
      if (copiedField.value === field) copiedField.value = null;
    }, 2000);
  } catch {
    fallbackMessage.value = t('VIDEO_CONFERENCE.COPY_FAILED');
  }
};

onMounted(loadConfiguration);
</script>

<template>
  <section class="flex min-h-0 flex-1 flex-col overflow-hidden bg-n-surface-1">
    <div
      class="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-6"
    >
      <div
        class="w-full max-w-2xl rounded-2xl border border-n-weak bg-n-solid-1 p-8 shadow-sm"
      >
        <div class="mb-8">
          <p class="text-sm font-medium text-woot-600">
            {{ t('VIDEO_CONFERENCE.PRODUCT') }}
          </p>
          <h1 class="mt-1 text-2xl font-semibold text-n-slate-12">
            {{ t('VIDEO_CONFERENCE.TITLE') }}
          </h1>
          <p class="mt-2 text-sm text-n-slate-11">
            {{ t('VIDEO_CONFERENCE.DESCRIPTION') }}
          </p>
        </div>

        <p v-if="isLoading" class="text-sm text-n-slate-11">
          {{ t('VIDEO_CONFERENCE.LOADING') }}
        </p>

        <p
          v-if="fallbackMessage"
          class="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          data-testid="video-conference-message"
        >
          {{ fallbackMessage }}
        </p>

        <div
          v-if="!isLoading && isConfigured"
          class="grid gap-4 lg:grid-cols-2"
        >
          <article
            class="rounded-xl border border-woot-200 bg-woot-50 p-5 text-woot-900"
          >
            <h2 class="font-semibold">
              {{ t('VIDEO_CONFERENCE.ENTER_MODERATOR') }}
            </h2>
            <p class="mt-1 text-xs">
              {{ t('VIDEO_CONFERENCE.MODERATOR_DESCRIPTION') }}
            </p>

            <div class="mt-4 grid gap-3">
              <label class="grid gap-1.5">
                <span class="text-xs font-medium">
                  {{ t('VIDEO_CONFERENCE.ROOM_URL') }}
                </span>
                <span class="flex gap-2">
                  <input
                    :value="
                      moderatorUrl || t('VIDEO_CONFERENCE.URL_NOT_SET')
                    "
                    type="text"
                    readonly
                    class="h-10 min-w-0 flex-1 rounded-lg border border-woot-200 bg-white px-3 text-xs text-n-slate-12"
                    data-testid="moderator-url"
                  />
                  <button
                    type="button"
                    class="cursor-pointer rounded-lg border border-woot-200 bg-white px-3 text-xs font-medium hover:bg-woot-100 disabled:cursor-not-allowed disabled:opacity-60"
                    data-testid="copy-moderator-url"
                    :disabled="!hasModeratorUrl"
                    @click="copyValue('moderator-url', moderatorUrl)"
                  >
                    {{
                      copiedField === 'moderator-url'
                        ? t('VIDEO_CONFERENCE.URL_COPIED')
                        : t('VIDEO_CONFERENCE.COPY_URL')
                    }}
                  </button>
                </span>
              </label>

              <label class="grid gap-1.5">
                <span class="text-xs font-medium">
                  {{ t('VIDEO_CONFERENCE.ROOM_PASSWORD') }}
                </span>
                <span v-if="moderatorPassword" class="grid gap-2">
                  <input
                    :value="moderatorPassword"
                    :type="visiblePasswords.moderator ? 'text' : 'password'"
                    readonly
                    class="h-10 min-w-0 flex-1 rounded-lg border border-woot-200 bg-white px-3 text-xs text-n-slate-12"
                    data-testid="moderator-password"
                  />
                  <span class="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      class="cursor-pointer rounded-lg border border-woot-200 bg-white px-3 py-2 text-xs font-medium hover:bg-woot-100"
                      data-testid="toggle-moderator-password"
                      @click="togglePassword('moderator')"
                    >
                      {{
                        visiblePasswords.moderator
                          ? t('VIDEO_CONFERENCE.HIDE_PASSWORD')
                          : t('VIDEO_CONFERENCE.SHOW_PASSWORD')
                      }}
                    </button>
                    <button
                      type="button"
                      class="cursor-pointer rounded-lg border border-woot-200 bg-white px-3 py-2 text-xs font-medium hover:bg-woot-100"
                      data-testid="copy-moderator-password"
                      @click="
                        copyValue('moderator-password', moderatorPassword)
                      "
                    >
                      {{
                        copiedField === 'moderator-password'
                          ? t('VIDEO_CONFERENCE.PASSWORD_COPIED')
                          : t('VIDEO_CONFERENCE.COPY_PASSWORD')
                      }}
                    </button>
                  </span>
                </span>
                <span v-else class="text-xs text-n-slate-10">
                  {{ t('VIDEO_CONFERENCE.PASSWORD_NOT_SET') }}
                </span>
              </label>
            </div>

            <button
              type="button"
              class="mt-5 w-full cursor-pointer rounded-lg bg-woot-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-woot-600 disabled:cursor-not-allowed disabled:opacity-60"
              data-testid="enter-moderator"
              :disabled="!hasModeratorUrl"
              @click="enterConference('moderator')"
            >
              {{ t('VIDEO_CONFERENCE.ENTER_MODERATOR') }}
            </button>
            <button
              type="button"
              class="mt-2 w-full cursor-pointer rounded-lg border border-woot-200 bg-white px-4 py-2.5 text-sm font-semibold text-woot-700 hover:bg-woot-100 disabled:cursor-not-allowed disabled:opacity-60"
              data-testid="open-moderator-new-tab"
              :disabled="!hasModeratorUrl"
              @click="openNewTab(moderatorUrl)"
            >
              {{ t('VIDEO_CONFERENCE.OPEN_NEW_TAB') }}
            </button>
          </article>

          <article
            class="rounded-xl border border-n-weak bg-n-alpha-1 p-5 text-n-slate-12"
          >
            <h2 class="font-semibold">
              {{ t('VIDEO_CONFERENCE.ENTER_SPECTATOR') }}
            </h2>
            <p class="mt-1 text-xs text-n-slate-11">
              {{ t('VIDEO_CONFERENCE.SPECTATOR_DESCRIPTION') }}
            </p>

            <div class="mt-4 grid gap-3">
              <label class="grid gap-1.5">
                <span class="text-xs font-medium">
                  {{ t('VIDEO_CONFERENCE.ROOM_URL') }}
                </span>
                <span class="flex gap-2">
                  <input
                    :value="
                      spectatorUrl || t('VIDEO_CONFERENCE.URL_NOT_SET')
                    "
                    type="text"
                    readonly
                    class="h-10 min-w-0 flex-1 rounded-lg border border-n-weak bg-white px-3 text-xs text-n-slate-12"
                    data-testid="spectator-url"
                  />
                  <button
                    type="button"
                    class="cursor-pointer rounded-lg border border-n-weak bg-white px-3 text-xs font-medium hover:bg-n-alpha-2 disabled:cursor-not-allowed disabled:opacity-60"
                    data-testid="copy-spectator-url"
                    :disabled="!hasSpectatorUrl"
                    @click="copyValue('spectator-url', spectatorUrl)"
                  >
                    {{
                      copiedField === 'spectator-url'
                        ? t('VIDEO_CONFERENCE.URL_COPIED')
                        : t('VIDEO_CONFERENCE.COPY_URL')
                    }}
                  </button>
                </span>
              </label>

              <label class="grid gap-1.5">
                <span class="text-xs font-medium">
                  {{ t('VIDEO_CONFERENCE.ROOM_PASSWORD') }}
                </span>
                <span v-if="spectatorPassword" class="grid gap-2">
                  <input
                    :value="spectatorPassword"
                    :type="visiblePasswords.spectator ? 'text' : 'password'"
                    readonly
                    class="h-10 min-w-0 flex-1 rounded-lg border border-n-weak bg-white px-3 text-xs text-n-slate-12"
                    data-testid="spectator-password"
                  />
                  <span class="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      class="cursor-pointer rounded-lg border border-n-weak bg-white px-3 py-2 text-xs font-medium hover:bg-n-alpha-2"
                      data-testid="toggle-spectator-password"
                      @click="togglePassword('spectator')"
                    >
                      {{
                        visiblePasswords.spectator
                          ? t('VIDEO_CONFERENCE.HIDE_PASSWORD')
                          : t('VIDEO_CONFERENCE.SHOW_PASSWORD')
                      }}
                    </button>
                    <button
                      type="button"
                      class="cursor-pointer rounded-lg border border-n-weak bg-white px-3 py-2 text-xs font-medium hover:bg-n-alpha-2"
                      data-testid="copy-spectator-password"
                      @click="
                        copyValue('spectator-password', spectatorPassword)
                      "
                    >
                      {{
                        copiedField === 'spectator-password'
                          ? t('VIDEO_CONFERENCE.PASSWORD_COPIED')
                          : t('VIDEO_CONFERENCE.COPY_PASSWORD')
                      }}
                    </button>
                  </span>
                </span>
                <span v-else class="text-xs text-n-slate-10">
                  {{ t('VIDEO_CONFERENCE.PASSWORD_NOT_SET') }}
                </span>
              </label>
            </div>

            <button
              type="button"
              class="mt-5 w-full cursor-pointer rounded-lg border border-n-strong bg-n-solid-1 px-4 py-2.5 text-sm font-semibold hover:bg-n-alpha-2 disabled:cursor-not-allowed disabled:opacity-60"
              data-testid="enter-spectator"
              :disabled="!hasSpectatorUrl"
              @click="enterConference('spectator')"
            >
              {{ t('VIDEO_CONFERENCE.ENTER_SPECTATOR') }}
            </button>
            <button
              type="button"
              class="mt-2 w-full cursor-pointer rounded-lg border border-n-weak bg-n-solid-1 px-4 py-2.5 text-sm font-semibold hover:bg-n-alpha-2 disabled:cursor-not-allowed disabled:opacity-60"
              data-testid="open-spectator-new-tab"
              :disabled="!hasSpectatorUrl"
              @click="openNewTab(spectatorUrl)"
            >
              {{ t('VIDEO_CONFERENCE.OPEN_NEW_TAB') }}
            </button>
          </article>
        </div>

        <p
          v-else-if="!isLoading"
          class="rounded-lg bg-n-alpha-1 px-4 py-3 text-sm text-n-slate-11"
        >
          {{ t('VIDEO_CONFERENCE.UNAVAILABLE') }}
        </p>
      </div>
    </div>
  </section>
</template>
