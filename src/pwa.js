/* Service worker registration, controlled updates, installation and cache status. */

const listeners = [];
let registration = null;
let registrationPromise = null;
let waitingWorker = null;
let applyRequested = false;
let reloading = false;
let offlineReady = false;
let cacheChecked = false;
let checking = false;
let applying = false;
let lastCheckResult = null;
let lastCheckAt = null;
let lastAutoCheckAt = 0;
let installPrompt = null;
let installed = false;

export function isSupported() {
  return (
    'serviceWorker' in navigator &&
    (window.location.protocol === 'https:' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1')
  );
}

export function isIos() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
}

export function isStandalone() {
  return (
    navigator.standalone === true ||
    Boolean(
      window.matchMedia &&
        window.matchMedia('(display-mode: standalone)').matches
    )
  );
}

export function status() {
  return {
    supported: isSupported(),
    controlled: Boolean(
      navigator.serviceWorker && navigator.serviceWorker.controller
    ),
    online: navigator.onLine !== false,
    offlineReady: offlineReady,
    cacheChecked: cacheChecked,
    checking: checking,
    applying: applying,
    updateAvailable: Boolean(waitingWorker),
    lastCheckResult: lastCheckResult,
    lastCheckAt: lastCheckAt,
    installAvailable: Boolean(installPrompt),
    installed: installed || isStandalone(),
    isIos: isIos(),
  };
}

export function subscribe(listener) {
  listeners.push(listener);
  listener(status());
  return function unsubscribe() {
    const index = listeners.indexOf(listener);
    if (index !== -1) listeners.splice(index, 1);
  };
}

function emit() {
  const snapshot = status();
  listeners.slice().forEach(function (listener) {
    try {
      listener(snapshot);
    } catch {
      // Listener errors cannot break service-worker state handling.
    }
  });
}

function requestCacheStatus() {
  if (!('serviceWorker' in navigator)) return;
  const worker =
    navigator.serviceWorker.controller ||
    (registration && registration.active) ||
    (registration && registration.waiting);
  if (!worker) return;
  try {
    worker.postMessage({ type: 'CACHE_STATUS' });
  } catch {
    // Cache status is advisory; ignore postMessage failures.
  }
}

function register() {
  registrationPromise = navigator.serviceWorker
    .register('./sw.js', { scope: './' })
    .then(function (reg) {
      registration = reg;
      if (reg.waiting && navigator.serviceWorker.controller) {
        waitingWorker = reg.waiting;
      }
      reg.addEventListener('updatefound', function () {
        const worker = reg.installing;
        if (!worker) return;
        worker.addEventListener('statechange', function () {
          if (worker.state === 'installed') {
            if (navigator.serviceWorker.controller) {
              waitingWorker = worker;
              emit();
            } else {
              requestCacheStatus();
              emit();
            }
          } else if (worker.state === 'activated') {
            requestCacheStatus();
            emit();
          }
        });
      });
      if (navigator.serviceWorker.controller) {
        requestCacheStatus();
      } else {
        navigator.serviceWorker.ready.then(function () {
          requestCacheStatus();
        });
      }
      emit();
      return reg;
    })
    .catch(function () {
      cacheChecked = true;
      emit();
      return null;
    });
  return registrationPromise;
}

function settleUpdate(reg) {
  return new Promise(function (resolve) {
    let elapsed = 0;
    function check() {
      let result;
      if (reg.waiting && navigator.serviceWorker.controller) {
        waitingWorker = reg.waiting;
        result = 'available';
      } else if (reg.installing) {
        if (elapsed < 3000) {
          elapsed += 100;
          setTimeout(check, 100);
          return;
        }
        result = 'checking';
      } else {
        result = 'current';
      }
      checking = false;
      lastCheckResult = result;
      lastCheckAt = Date.now();
      emit();
      resolve({ status: result });
    }
    check();
  });
}

export function checkUpdates(manual) {
  if (manual) lastAutoCheckAt = Date.now();
  if (navigator.onLine === false) {
    const result = { status: 'offline' };
    lastCheckResult = 'offline';
    lastCheckAt = Date.now();
    emit();
    return Promise.resolve(result);
  }
  const ready = registration
    ? Promise.resolve(registration)
    : registrationPromise;
  if (!ready) {
    lastCheckResult = 'failed';
    lastCheckAt = Date.now();
    emit();
    return Promise.resolve({ status: 'failed' });
  }
  checking = true;
  emit();
  return ready.then(function (reg) {
    if (!reg) {
      checking = false;
      lastCheckResult = 'failed';
      lastCheckAt = Date.now();
      emit();
      return { status: 'failed' };
    }
    return reg.update().then(
      function () {
        return settleUpdate(reg);
      },
      function () {
        checking = false;
        lastCheckResult = 'failed';
        lastCheckAt = Date.now();
        emit();
        return { status: 'failed' };
      }
    );
  });
}

export function autoCheckUpdates() {
  const now = Date.now();
  if (now - lastAutoCheckAt < 60000) return;
  lastAutoCheckAt = now;
  checkUpdates(false);
}

export function applyUpdate() {
  const worker =
    waitingWorker || (registration && registration.waiting) || null;
  if (!worker) {
    return Promise.resolve({ status: 'none' });
  }
  waitingWorker = worker;
  applying = true;
  applyRequested = true;
  emit();
  worker.postMessage({ type: 'SKIP_WAITING' });
  return Promise.resolve({ status: 'applying' });
}

export function promptInstall() {
  if (!installPrompt) {
    return Promise.resolve({ status: 'unavailable' });
  }
  const prompt = installPrompt;
  installPrompt = null;
  emit();
  return prompt
    .prompt()
    .then(function () {
      return prompt.userChoice;
    })
    .then(function (choice) {
      emit();
      return {
        status:
          choice && choice.outcome === 'accepted' ? 'accepted' : 'dismissed',
      };
    })
    .catch(function () {
      emit();
      return { status: 'failed' };
    });
}

export function initPwa() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', function (event) {
      const data = event.data || {};
      if (data.type === 'CACHE_STATUS_RESULT') {
        offlineReady = Boolean(data.ready);
        cacheChecked = true;
        emit();
      }
    });
    navigator.serviceWorker.addEventListener(
      'controllerchange',
      function () {
        if (applyRequested && !reloading) {
          reloading = true;
          window.location.reload();
          return;
        }
        requestCacheStatus();
        emit();
      }
    );
  }

  window.addEventListener('online', function () {
    emit();
    autoCheckUpdates();
  });
  window.addEventListener('offline', emit);
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    installPrompt = event;
    emit();
  });
  window.addEventListener('appinstalled', function () {
    installed = true;
    installPrompt = null;
    emit();
  });
  window.addEventListener('resize', emit);
  if (window.matchMedia) {
    const query = window.matchMedia('(display-mode: standalone)');
    if (query.addEventListener) {
      query.addEventListener('change', emit);
    } else if (query.addListener) {
      query.addListener(emit);
    }
  }
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) {
      emit();
      autoCheckUpdates();
    }
  });

  if (!isSupported()) {
    cacheChecked = true;
    emit();
    return;
  }

  register().then(function () {
    autoCheckUpdates();
  });
  emit();
}
