import { readFileSync } from 'node:fs';
import { loadEnvironment } from './env.js';

const DEFAULT_VAULT_URL = 'http://127.0.0.1:8200';
const RAM_TOKEN_PATH = '/mnt/boveda_ram/g1.token';
const VAULT_PREFIX = 'vault:v1:';
const GROUP_ID = 'G1';

function vaultUrl() {
  const env = loadEnvironment();
  return (env.FLUYE_VAULT_URL || DEFAULT_VAULT_URL).trim().replace(/\/+$/, '');
}

function vaultToken() {
  const env = loadEnvironment();
  const fromEnv = typeof env.FLUYE_VAULT_TOKEN === 'string' ? env.FLUYE_VAULT_TOKEN.trim() : '';
  if (fromEnv) return fromEnv;
  try {
    return readFileSync(RAM_TOKEN_PATH, 'utf8').trim();
  } catch {
    return '';
  }
}

export async function encryptField(field, plaintext) {
  if (typeof plaintext !== 'string' || plaintext.length === 0) return plaintext;
  if (plaintext.startsWith(VAULT_PREFIX)) return plaintext;
  const token = vaultToken();
  if (!token) return plaintext;
  try {
    const response = await fetch(`${vaultUrl()}/api/encrypt`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Group-Id': GROUP_ID,
        'X-Vault-Token': token,
      },
      body: JSON.stringify({ field, plaintext }),
      signal: AbortSignal.timeout(2000),
    });
    if (!response.ok) return plaintext;
    const data = await response.json();
    if (typeof data?.token === 'string' && data.token.startsWith(VAULT_PREFIX)) {
      return data.token;
    }
    return plaintext;
  } catch {
    return plaintext;
  }
}

export async function decryptField(value) {
  if (typeof value !== 'string' || !value.startsWith(VAULT_PREFIX)) return value;
  const token = vaultToken();
  if (!token) return value;
  try {
    const response = await fetch(`${vaultUrl()}/api/decrypt`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Group-Id': GROUP_ID,
        'X-Vault-Token': token,
      },
      body: JSON.stringify({ token: value }),
      signal: AbortSignal.timeout(2000),
    });
    if (!response.ok) return value;
    const data = await response.json();
    if (typeof data?.plaintext === 'string') {
      return data.plaintext;
    }
    return value;
  } catch {
    return value;
  }
}

export async function checkVaultHealth() {
  try {
    const response = await fetch(`${vaultUrl()}/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(1500),
    });
    if (!response.ok) return { connected: false, pid: null, rssMB: null };
    const data = await response.json();
    return {
      connected: true,
      pid: data?.pid ?? null,
      rssMB: data?.rssMB ?? null,
    };
  } catch {
    return { connected: false, pid: null, rssMB: null };
  }
}
