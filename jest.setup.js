// The phone's storage isn't there in tests; use the library's in-memory stand-in everywhere.
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
