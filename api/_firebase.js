import admin from 'firebase-admin';

function parseServiceAccount(raw, label) {
  let account;
  try {
    account = JSON.parse(raw);
  } catch (_) {
    throw new Error(label + ' harus berisi JSON service account Firebase yang valid.');
  }
  const normalized = {
    projectId: account?.project_id || account?.projectId,
    clientEmail: account?.client_email || account?.clientEmail,
    privateKey: account?.private_key || account?.privateKey
  };
  if (!normalized.projectId || !normalized.clientEmail || !normalized.privateKey) {
    throw new Error(label + ' tidak lengkap. Pastikan project_id, client_email, dan private_key tersedia.');
  }
  return normalized;
}

// FIREBASE_BACKEND is the single selector for Firestore document data.
// Neon remains a separate image-field store and is not a Firestore selector.
function selectedFirebaseConfig(backendOverride) {
  const requestedBackend = String(backendOverride || process.env.FIREBASE_BACKEND || 'primary').trim().toLowerCase();
  if (requestedBackend === 'manual') {
    const primary = selectedFirebaseConfig('primary');
    return { ...primary, backend:'manual' };
  }
  const backend = requestedBackend;

  if (backend === 'temporary') {
    const projectId = String(process.env.FIREBASE_TEMP_PROJECT_ID || '').trim();
    const raw = process.env.FIREBASE_TEMP_SERVICE_ACCOUNT_JSON;
    if (!projectId || !raw) {
      throw new Error('Firebase sementara belum siap. Lengkapi FIREBASE_TEMP_PROJECT_ID dan FIREBASE_TEMP_SERVICE_ACCOUNT_JSON di Vercel.');
    }
    const serviceAccount = parseServiceAccount(raw, 'FIREBASE_TEMP_SERVICE_ACCOUNT_JSON');
    if (serviceAccount.projectId !== projectId) {
      throw new Error('Project ID pada service account sementara tidak cocok dengan FIREBASE_TEMP_PROJECT_ID.');
    }
    return { backend, projectId, serviceAccount };
  }

  if (backend === 'auto') return { backend, projectId:null, serviceAccount:null };

  if (backend !== 'primary') {
    throw new Error('FIREBASE_BACKEND hanya boleh bernilai primary, temporary, atau auto.');
  }

  let serviceAccount = null;
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    serviceAccount = parseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT_JSON, 'FIREBASE_SERVICE_ACCOUNT_JSON');
  } else if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
    serviceAccount = {
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
    };
  }

  const projectId = String(process.env.FIREBASE_PROJECT_ID || serviceAccount?.projectId || '').trim();
  if (serviceAccount && projectId && serviceAccount.projectId !== projectId) {
    throw new Error('Project ID pada service account utama tidak cocok dengan FIREBASE_PROJECT_ID.');
  }

  return { backend, projectId, serviceAccount };
}

export function getFirebaseBackendInfo(backendOverride) {
  const config = selectedFirebaseConfig(backendOverride);
  return { backend: config.backend, projectId: config.projectId || null };
}

// Server-side read/write accessor for a named backend. The normal application
// must call getFirestore(), which follows the one FIREBASE_BACKEND selector.
// The named accessor is used only by the protected, read-only preflight audit.
export function getFirestoreForBackend(backendOverride) {
  const config = selectedFirebaseConfig(backendOverride);
  if (config.backend === 'auto') throw new Error('Gunakan resolveAutoBackend() untuk memilih backend pada mode auto.');
  if (config.backend === 'manual') throw new Error('Gunakan resolveManualBackend() untuk memilih backend pada mode manual.');
  const appName = 'muja-prime-' + config.backend + '-' + (config.projectId || 'default');
  let app = admin.apps.find(item => item.name === appName);

  if (!app) {
    const options = config.serviceAccount
      ? { credential: admin.credential.cert(config.serviceAccount), projectId: config.projectId || config.serviceAccount.projectId }
      : { credential: admin.credential.applicationDefault(), ...(config.projectId ? { projectId: config.projectId } : {}) };
    app = admin.initializeApp(options, appName);
  }

  return admin.firestore(app);
}

export function getFirestore() {
  const mode = String(process.env.FIREBASE_BACKEND || 'primary').trim().toLowerCase();
  if (mode === 'auto' || mode === 'manual') throw new Error('Mode ' + mode + ' harus memilih backend secara dinamis.');
  return getFirestoreForBackend();
}
