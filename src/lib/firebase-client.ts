"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";

export function isFirebaseClientConfigured(): boolean {
  return Boolean(
    process.env["NEXT_PUBLIC_FIREBASE_API_KEY"]?.trim() &&
    process.env["NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN"]?.trim() &&
    process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"]?.trim(),
  );
}

export function getFirebaseClientAuth(): Auth | null {
  if (!isFirebaseClientConfigured()) return null;

  const appId = process.env["NEXT_PUBLIC_FIREBASE_APP_ID"]?.trim();
  const config = {
    apiKey: process.env["NEXT_PUBLIC_FIREBASE_API_KEY"]!.trim(),
    authDomain: process.env["NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN"]!.trim(),
    projectId: process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"]!.trim(),
    ...(appId ? { appId } : {}),
  };

  const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(config);
  const auth = getAuth(app);
  auth.languageCode = "vi";
  return auth;
}

export function normalizeVnPhoneE164(raw: string): string {
  const compact = raw.trim().replace(/[\s().-]+/g, "");
  const digits = compact.replace(/[^0-9]/g, "");
  if (compact.startsWith("+") && digits.length >= 9) return `+${digits}`;
  if (digits.startsWith("84") && digits.length >= 10) return `+${digits}`;
  if (digits.startsWith("0") && digits.length >= 9) return `+84${digits.slice(1)}`;
  return digits ? `+84${digits}` : compact;
}
