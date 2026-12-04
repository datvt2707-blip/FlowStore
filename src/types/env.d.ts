export {};

declare global {
  namespace NodeJS {
    interface ProcessEnv {
      readonly NEXT_PUBLIC_FIREBASE_API_KEY?: string;
      readonly NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?: string;
      readonly NEXT_PUBLIC_FIREBASE_PROJECT_ID?: string;
      readonly NEXT_PUBLIC_FIREBASE_APP_ID?: string;
      readonly NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?: string;
      readonly NEXT_PUBLIC_MAP_PROVIDER?: string;
      readonly NEXT_PUBLIC_SITE_URL?: string;
    }
  }
}
