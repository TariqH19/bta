import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "bta.sandbox.session";
export const storeSessionToken = (token: string) => SecureStore.setItemAsync(TOKEN_KEY, token, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
export const readSessionToken = () => SecureStore.getItemAsync(TOKEN_KEY);
export const clearSession = () => SecureStore.deleteItemAsync(TOKEN_KEY);
