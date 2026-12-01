import type { UploadedDocument } from '../../shared/types';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const IS_STATIC_HOST = import.meta.env.VITE_STATIC_HOST === 'true';

export function openQuoteEmail(to: string, subject: string, body: string): boolean {
  const recipient = to.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) return false;
  const url = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  window.location.href = url;
  return true;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  if (IS_STATIC_HOST) {
    const { handleStaticApiRequest } = await import('./staticStore');
    return handleStaticApiRequest<T>(path, options);
  }

  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'same-origin',
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : { error: await response.text() };

  if (!response.ok) {
    throw new ApiError(
      data?.error || `Erreur serveur (${response.status})`,
      response.status,
      data?.code
    );
  }

  return data as T;
}

export async function uploadFiles(
  files: FileList | File[],
  category: UploadedDocument['category']
): Promise<UploadedDocument[]> {
  if (IS_STATIC_HOST) {
    const { handleStaticUploads } = await import('./staticStore');
    return handleStaticUploads(files, category);
  }

  const formData = new FormData();
  Array.from(files).forEach((file) => {
    formData.append('files', file);
  });
  formData.append('category', category);

  const result = await apiRequest<{ files: UploadedDocument[] }>('/api/uploads', {
    method: 'POST',
    body: formData,
  });

  return result.files;
}
