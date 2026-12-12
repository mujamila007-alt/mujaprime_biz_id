import admin from 'firebase-admin';

function parseServiceAccount(raw, label) {
  let account;
  try {
    account = JSON.parse(raw);
  } catch (_) {
    throw new Error(label + ' harus berisi JSON service account Firebase yang valid.');
  }
  if (!account || !account.project_id || !account.client_email || !account.private_key) {
    throw new Error(label + ' tidak lengkap. Pastikan project_id, client_email, dan private_key tersedia.');
  }
  return account;
}

function selectedFirebaseConfig() {
  const backend = String(process.env.FIREBASE_BACKEND || 'primary').trim().toLowerCase();

  if (backend === 'temporary') {
    const projectId = String(process.env.FIREBASE_TEMP_PROJECT_ID || '').trim();
    const raw = process.env.FIREBASE_TEMP_SERVICE_ACCOUNT_JSON;
    if (!projectId || !raw) {
      throw new Error('Firebase sementara belum siap. Lengkapi FIREBASE_TEMP_PROJECT_ID dan FIREBASE_TEMP_SERVICE_ACCOUNT_JSON di Vercel.');
    }
    const serviceAccount = parseServiceAccount(raw, 'FIREBASE_TEMP_SERVICE_ACCOUNT_JSON');
    if (serviceAccount.project_id !== projectId) {
      throw new Error('Project ID pada service account sementara tidak cocok dengan FIREBASE_TEMP_PROJECT_ID.');
    }
    return { backend, projectId, serviceAccount };
  }

  if (backend !== 'primary') {
    throw new Error('FIREBASE_BACKEND hanya boleh bernilai primary atau temporary.');
  }

  let serviceAccount = null;
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    serviceAccount = parseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT_JSON, 'FIREBASE_SERVICE_ACCOUNT_JSON');
  } else if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
    serviceAccount = {
      project_id: process.env.FIREBASE_PROJECT_ID,
      client_email: process.env.FIREBASE_CLIENT_EMAIL,
      private_key: process.env.FIREBASE_PRIVATE_KEY.replace(/\\\\n/g, '\\n')
    };
  }

  const projectId = String(process.env.FIREBASE_PROJECT_ID || serviceAccount?.project_id || '').trim();
  if (serviceAccount && projectId && serviceAccount.project_id !== projectId) {
    throw new Error('Project ID pada service account utama tidak cocok dengan FIREBASE_PROJECT_ID.');
  }

  return { backend, projectId, serviceAccount };
}

export function getFirebaseBackendInfo() {
  const config = selectedFirebaseConfig();
  return { backend: config.backend, projectId: config.projectId || null };
}

export function getFirestore() {
  const config = selectedFirebaseConfig();
  const appName = 'muja-prime-' + config.backend + '-' + (config.projectId || 'default');
  let app = admin.apps.find(item => item.name === appName);

  if (!app) {
    const options = config.serviceAccount
      ? { credential: admin.credential.cert(config.serviceAccount), projectId: config.projectId || config.serviceAccount.project_id }
      : { credential: admin.credential.applicationDefault(), ...(config.projectId ? { projectId: config.projectId } : {}) };
    app = admin.initializeApp(options, appName);
  }

  return admin.firestore(app);
}
