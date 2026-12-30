const { getPostHogExpoConfig } = require("posthog-react-native/metro");
const { withNativeWind } = require("nativewind/metro");
const path = require("path");

// Expo's default config, plus the ids that match an error report to its source maps.
const config = getPostHogExpoConfig(__dirname);

config.resolver.sourceExts.push("sql");


module.exports = withNativeWind(config, { input: "./global.css" });
