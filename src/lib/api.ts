import { getOptionalIdToken } from './firebase.ts';
import type { DemoPersonaKey } from '../types/nhfr.ts';

let activeDemoPersona: DemoPersonaKey | null = (sessionStorage.getItem('nhfr.role') as DemoPersonaKey | null) ?? 'dr_sharma';

export function getActiveDemoPersona(): DemoPersonaKey | null {
  return activeDemoPersona;
}

export function setActiveDemoPersona(persona: DemoPersonaKey | null) {
  if (persona) sessionStorage.setItem('nhfr.role', persona);
  else sessionStorage.removeItem('nhfr.role');
  activeDemoPersona = persona;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (activeDemoPersona) {
    headers.set('X-NHFR-Demo-Persona', activeDemoPersona);
  }
  const token = await getOptionalIdToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && data?.reason === 'SESSION_REQUIRED') {
    window.dispatchEvent(new Event('nhfr:session-required'));
  }
  if (!res.ok) {
    const err = new Error((data as { error?: string; reason?: string }).error || (data as { reason?: string }).reason || 'Request failed') as Error & {
      status?: number;
      reason?: string;
    };
    err.status = res.status;
    err.reason = (data as { reason?: string }).reason;
    throw err;
  }
  return data as T;
}

export async function compressPrescriptionImage(file: File): Promise<{
  base64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  sizeBytes: number;
}> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Only JPEG, PNG, or WebP prescription images are supported.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Prescription image must be 5 MB or smaller.');
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1600;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not initialize image processor.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      const estimatedBytes = Math.round((dataUrl.length * 3) / 4);
      resolve({
        base64: dataUrl,
        mimeType: 'image/jpeg',
        sizeBytes: estimatedBytes,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Unable to read the selected prescription image.'));
    };
    img.src = objectUrl;
  });
}
