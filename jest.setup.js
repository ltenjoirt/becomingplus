// AsyncStorage has no JS implementation outside a React Native runtime, so any
// module that reaches it (lib/devClock → lib/dailyCycle → every daily feature)
// was untestable. This is the mock the package documents for exactly this.
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
