// Type declaration only: this file emits no code and changes no behaviour.
//
// `getReactNativePersistence` is exported by Firebase Auth's React Native
// build, which Metro bundles for the app (lib/firebase.ts uses it to keep the
// signed-in session in AsyncStorage). The package's default type entry
// (`firebase/auth` → `@firebase/auth` index.d.ts) describes the web build,
// which doesn't declare it, so `tsc` reported TS2305 even though the app works.
//
// A tsconfig `paths` alias to the React Native typings would also fix the
// error, but Expo's bundler follows tsconfig paths, so it could redirect the
// real import. Augmenting the module's types is the type-only option.
import type { Persistence } from "firebase/auth";

declare module "firebase/auth" {
  /** The storage shape Firebase's React Native persistence expects (AsyncStorage). */
  interface ReactNativeAsyncStorage {
    setItem(key: string, value: string): Promise<void>;
    getItem(key: string): Promise<string | null>;
    removeItem(key: string): Promise<void>;
  }
  export function getReactNativePersistence(storage: ReactNativeAsyncStorage): Persistence;
}
