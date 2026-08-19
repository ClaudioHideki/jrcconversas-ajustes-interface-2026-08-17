import { computed, ref, shallowRef } from 'vue';
import SipCredentialsAPI from 'dashboard/api/sipCredentials';
import { SipClient } from './SipClient';
import { normalizeSipDialNumber } from './phoneNumber';

const credential = ref(null);
const loading = ref(true);
const connecting = ref(false);
const status = ref('Desconectado');
const statusTone = ref('neutral');
const transport = ref('Desconectado');
const registration = ref('Não registrado');
const sessionState = ref('Sem chamada');
const destination = ref('');
const remoteNumber = ref('—');
const direction = ref('—');
const duration = ref('00:00');
const callId = ref('—');
const incoming = ref(false);
const sessionActive = ref(false);
const established = ref(false);
const muted = ref(false);
const held = ref(false);
const errorMessage = ref('');
const callEvents = ref([]);
const remoteStream = shallowRef(null);
const extensionEnabled = ref(true);

let durationTimer;
let callStartedAt;
let activeAccountId;
let initializationPromise;
let initializationVersion = 0;

const extensionStorageKey = accountId =>
  `jrc-softphone-extension:${accountId}:enabled`;

const readExtensionEnabled = accountId => {
  try {
    return (
      window.localStorage.getItem(extensionStorageKey(accountId)) !== 'false'
    );
  } catch {
    return true;
  }
};

const writeExtensionEnabled = (accountId, value) => {
  try {
    window.localStorage.setItem(extensionStorageKey(accountId), String(value));
  } catch {
    // localStorage can be unavailable in restricted browser contexts.
  }
};

const formatDuration = totalSeconds => {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
};

const stopTimer = () => {
  if (durationTimer) window.clearInterval(durationTimer);
  durationTimer = undefined;
  callStartedAt = undefined;
};

const startTimer = () => {
  stopTimer();
  duration.value = '00:00';
  callStartedAt = Date.now();
  durationTimer = window.setInterval(() => {
    duration.value = formatDuration(
      Math.floor((Date.now() - callStartedAt) / 1000)
    );
  }, 1000);
};

const client = new SipClient({
  onStatus: value => {
    status.value = value.label;
    statusTone.value = value.tone;
  },
  onTransport: value => {
    transport.value = value;
  },
  onRegister: value => {
    registration.value = value;
  },
  onIncoming: ({ remote }) => {
    incoming.value = true;
    sessionActive.value = true;
    remoteNumber.value = remote;
    direction.value = 'entrada';
  },
  onSession: summary => {
    sessionState.value = summary.state;
    sessionActive.value = summary.state !== 'Terminated';
    remoteNumber.value = summary.remote;
    direction.value = summary.direction;
    callId.value = summary.callId;
  },
  onEstablished: () => {
    incoming.value = false;
    established.value = true;
    startTimer();
  },
  onEnded: () => {
    incoming.value = false;
    sessionActive.value = false;
    established.value = false;
    muted.value = false;
    held.value = false;
    remoteStream.value = null;
    stopTimer();
  },
  onMute: value => {
    muted.value = value;
  },
  onHold: value => {
    held.value = value;
  },
  onRemoteStream: stream => {
    remoteStream.value = stream;
  },
  onError: message => {
    errorMessage.value = message;
  },
  onLog: event => {
    callEvents.value = [...callEvents.value.slice(-5), event];
  },
});

const configured = computed(
  () => credential.value?.configured && credential.value?.enabled !== false
);
const registered = computed(() => registration.value === 'Registered');
const hasCall = computed(() => sessionActive.value);
const statusClass = computed(
  () =>
    ({
      success: 'bg-n-teal-3 text-n-teal-11 border-n-teal-7',
      warning: 'bg-n-amber-3 text-n-amber-11 border-n-amber-7',
      error: 'bg-n-ruby-3 text-n-ruby-11 border-n-ruby-7',
      neutral: 'bg-n-alpha-2 text-n-slate-11 border-n-weak',
    })[statusTone.value]
);

const run = async action => {
  errorMessage.value = '';
  try {
    return await action();
  } catch (error) {
    errorMessage.value = error?.message || 'Não foi possível concluir a ação.';
    return undefined;
  }
};

const connect = async () => {
  if (
    !configured.value ||
    !extensionEnabled.value ||
    connecting.value ||
    registered.value
  ) {
    return;
  }
  connecting.value = true;
  try {
    await run(() => client.connect(credential.value));
  } finally {
    connecting.value = false;
  }
};

const disconnect = () => run(() => client.disconnect());
const turnOnExtension = async () => {
  if (!activeAccountId) return undefined;
  extensionEnabled.value = true;
  writeExtensionEnabled(activeAccountId, true);
  return connect();
};

const turnOffExtension = async () => {
  if (!activeAccountId || hasCall.value) return undefined;
  extensionEnabled.value = false;
  writeExtensionEnabled(activeAccountId, false);
  await run(() => client.disconnect());
  status.value = 'Ramal desligado';
  statusTone.value = 'neutral';
  return undefined;
};

const call = () => {
  callEvents.value = [];
  return run(() => client.call(normalizeSipDialNumber(destination.value)));
};
const answer = () => run(() => client.answer());
const reject = () => run(() => client.reject());
const hangup = () => run(() => client.hangup());
const setMuted = value => run(() => client.setMuted(value));
const setHold = value => run(() => client.setHold(value));
const transferCall = (type, transferDestination) =>
  run(() => client.transfer(type, transferDestination));

const pressKey = tone => {
  if (established.value) return run(() => client.sendDtmf(tone));
  if (!hasCall.value) destination.value += tone;
  return undefined;
};

const initialize = accountId => {
  if (!accountId) return Promise.resolve();
  if (initializationPromise && activeAccountId === accountId) {
    return initializationPromise;
  }
  if (activeAccountId === accountId && registered.value) {
    return Promise.resolve();
  }

  initializationVersion += 1;
  const version = initializationVersion;
  initializationPromise = (async () => {
    if (activeAccountId && activeAccountId !== accountId) {
      await client.disconnect();
    }
    activeAccountId = accountId;
    extensionEnabled.value = readExtensionEnabled(accountId);
    loading.value = true;
    try {
      const { data } = await SipCredentialsAPI.getMine();
      if (version !== initializationVersion) return;
      credential.value = data;
      if (data.configured && data.enabled !== false && extensionEnabled.value) {
        await connect();
      } else if (data.configured && data.enabled !== false) {
        status.value = 'Ramal desligado';
        statusTone.value = 'neutral';
      }
    } catch (error) {
      if (version !== initializationVersion) return;
      credential.value = { configured: false };
      errorMessage.value =
        error?.message || 'Não foi possível carregar a configuração SIP.';
    } finally {
      if (version === initializationVersion) {
        loading.value = false;
        initializationPromise = undefined;
      }
    }
  })();

  return initializationPromise;
};

const shutdown = async () => {
  stopTimer();
  activeAccountId = undefined;
  initializationVersion += 1;
  initializationPromise = undefined;
  if (client.userAgent) await client.disconnect();
};

export const useSipWebphone = () => ({
  credential,
  loading,
  connecting,
  status,
  transport,
  registration,
  sessionState,
  destination,
  remoteNumber,
  direction,
  duration,
  callId,
  incoming,
  sessionActive,
  established,
  muted,
  held,
  errorMessage,
  callEvents,
  remoteStream,
  extensionEnabled,
  configured,
  registered,
  hasCall,
  statusClass,
  initialize,
  shutdown,
  connect,
  disconnect,
  turnOnExtension,
  turnOffExtension,
  call,
  answer,
  reject,
  hangup,
  setMuted,
  setHold,
  transferCall,
  pressKey,
});
