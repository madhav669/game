import { MMKV } from 'react-native-mmkv';
import { createJSONStorage } from 'zustand/middleware';

const mmkv = new MMKV({
  id: 'neon_bastion_meta_v1',
  encryptionKey: 'neon_bastion_secure_key_2024',
});

export const storage = createJSONStorage(() => ({
  getItem: (name) => {
    const value = mmkv.getString(name);
    return value ? JSON.parse(value) : null;
  },
  setItem: (name, value) => {
    mmkv.set(name, JSON.stringify(value));
  },
  removeItem: (name) => {
    mmkv.delete(name);
  },
}));

export { mmkv };