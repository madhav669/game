import { createMMKV } from 'react-native-mmkv';
import { createJSONStorage } from 'zustand/middleware';

const mmkvStorage = createMMKV({
  id: 'neon_bastion_meta_v1',
  encryptionKey: 'neon_bastion_secure_key_2024',
});

export const storage = createJSONStorage(() => ({
  getItem: (name) => {
    const value = mmkvStorage.getString(name);
    return value ? JSON.parse(value) : null;
  },
  setItem: (name, value) => {
    mmkvStorage.set(name, JSON.stringify(value));
  },
  removeItem: (name) => {
    mmkvStorage.remove(name);
  },
}));

export { mmkvStorage };