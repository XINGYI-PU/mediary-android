import SQLiteStorage from 'expo-sqlite/kv-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {migrationStorage} from '@/domain/migration';
export const storage=migrationStorage(SQLiteStorage,AsyncStorage);
