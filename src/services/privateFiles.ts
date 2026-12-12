import { getBytes, ref, uploadBytes, type FirebaseStorage } from 'firebase/storage';

const MAX_BYTES = 25 * 1024 * 1024;
const TYPES = new Map([
  ['jpg', 'image/jpeg'], ['jpeg', 'image/jpeg'], ['png', 'image/png'],
  ['gif', 'image/gif'], ['webp', 'image/webp'], ['heic', 'image/heic'],
  ['heif', 'image/heif'], ['pdf', 'application/pdf'],
]);

function fileType(path: string) {
  return TYPES.get(path.slice(path.lastIndexOf('.') + 1).toLowerCase());
}

export function uploadMetadata(file: File) {
  const contentType = fileType(file.name);
  const actual = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
  if (!file.name.includes('.') || !contentType || (actual && actual !== contentType)) {
    throw new Error('Choose a photo or PDF with a matching file extension.');
  }
  if (!file.size || file.size >= MAX_BYTES) throw new Error('Choose a nonempty file smaller than 25 MB.');
  return { contentType, cacheControl: 'private, no-store' };
}

export async function uploadReceipt(
  storage: FirebaseStorage, tenant: string | null | undefined, uid: string | undefined, file: File,
) {
  if (!tenant || !uid) throw new Error('Choose a company before attaching a receipt.');
  const metadata = uploadMetadata(file);
  const name = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `tenants/${tenant}/expenses/receipts/${crypto.randomUUID()}_${name}`;
  await uploadBytes(ref(storage, path), file, { ...metadata, customMetadata: { ownerUid: uid } });
  return path;
}

type FileKind = 'receipt' | 'document';

// Never navigate to stored URLs. Only extract paths from our own bucket and
// discard every query parameter, including historical Firebase download tokens.
export function privateFilePath(
  storage: FirebaseStorage, tenant: string | null | undefined, saved: string, kind: FileKind,
): string | null {
  if (!tenant || !saved || typeof saved !== 'string') return null;
  let path = saved;
  if (!saved.startsWith('tenants/')) {
    try {
      const bucket = storage.app.options.storageBucket;
      const url = new URL(saved);
      if (!bucket || url.username || url.password) return null;
      if (url.protocol === 'gs:' && url.host === bucket) {
        path = decodeURIComponent(url.pathname.slice(1));
      } else {
        const localDemo = bucket.startsWith('demo-') && url.protocol === 'http:'
          && ['127.0.0.1', 'localhost'].includes(url.hostname);
        const prefix = `/v0/b/${bucket}/o/`;
        if ((!localDemo && url.origin !== 'https://firebasestorage.googleapis.com')
          || !url.pathname.startsWith(prefix)) return null;
        path = decodeURIComponent(url.pathname.slice(prefix.length));
      }
    } catch {
      return null;
    }
  }
  const parts = path.split('/');
  if (parts[0] !== 'tenants' || parts[1] !== tenant || /[?#\\]/.test(path)
    || parts.some(segment => !segment || segment === '.' || segment === '..')) return null;
  const receipt = parts.length === 5 && parts[2] === 'expenses' && parts[3] === 'receipts';
  const document = parts.length === 6 && ['plannedLoads', 'loads', 'invoices', 'settlements', 'trucks'].includes(parts[2]);
  return (kind === 'receipt' ? receipt : document) ? path : null;
}

export async function readPrivateFile(
  storage: FirebaseStorage, tenant: string | null | undefined, saved: string, kind: FileKind,
) {
  const path = privateFilePath(storage, tenant, saved, kind);
  if (!path) throw new Error('This file is unavailable for the selected company.');
  const bytes = await getBytes(ref(storage, path), MAX_BYTES);
  // Never render active content or trust MIME metadata on an older object.
  return new Blob([bytes], { type: fileType(path) || 'application/octet-stream' });
}

export async function viewPrivateFile(
  storage: FirebaseStorage, tenant: string | null | undefined, saved: string, kind: FileKind,
) {
  // Start the tab during the click so the asynchronous read cannot trigger a popup block.
  const tab = window.open('about:blank', '_blank');
  if (!tab) throw new Error('Allow a new tab to view this file.');
  tab.opener = null;
  try {
    const blob = await readPrivateFile(storage, tenant, saved, kind);
    const localUrl = URL.createObjectURL(blob);
    window.setTimeout(() => URL.revokeObjectURL(localUrl), 60_000);
    tab.location.replace(localUrl);
  } catch {
    tab.close();
    throw new Error('This file could not be opened. Check your access and try again.');
  }
}
