import { Capacitor } from '@capacitor/core';
import { CapacitorPasskey } from '@capgo/capacitor-passkey';
import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';

export async function isPasskeySupported(): Promise<boolean> {
  try {
    if (Capacitor.isNativePlatform()) {
      const result = await CapacitorPasskey.isSupported();
      return Boolean(result.available);
    }
    return browserSupportsWebAuthn();
  } catch {
    return false;
  }
}

export async function registerPasskey(
  options: PublicKeyCredentialCreationOptionsJSON,
): Promise<Record<string, unknown>> {
  if (Capacitor.isNativePlatform()) {
    const config = await CapacitorPasskey.getConfiguration().catch(() => null);
    const credential = await CapacitorPasskey.createCredential({
      origin: config?.origin,
      publicKey: options as never,
    });
    return credential as unknown as Record<string, unknown>;
  }
  const credential = await startRegistration({ optionsJSON: options });
  return credential as unknown as Record<string, unknown>;
}

export async function authenticateWithPasskey(
  options: PublicKeyCredentialRequestOptionsJSON,
): Promise<Record<string, unknown>> {
  if (Capacitor.isNativePlatform()) {
    const config = await CapacitorPasskey.getConfiguration().catch(() => null);
    const credential = await CapacitorPasskey.getCredential({
      origin: config?.origin,
      publicKey: options as never,
    });
    return credential as unknown as Record<string, unknown>;
  }
  const credential = await startAuthentication({ optionsJSON: options });
  return credential as unknown as Record<string, unknown>;
}

export function formatPasskeyError(err: unknown): string {
  if (err && typeof err === 'object') {
    const name = 'name' in err ? String(err.name) : '';
    const message = 'message' in err ? String(err.message) : '';
    if (name === 'NotAllowedError') {
      return 'Biometric prompt was cancelled or timed out.';
    }
    if (name === 'InvalidStateError') {
      return 'A passkey is already registered on this device.';
    }
    if (name === 'NotSupportedError') {
      return 'Biometric passkeys are not supported on this device.';
    }
    if (message) return message;
  }
  return 'Biometric verification failed. Please try again.';
}
