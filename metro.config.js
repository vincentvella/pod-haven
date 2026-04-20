const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");
const path = require("path");

const config = getDefaultConfig(__dirname);

config.resolver.sourceExts.push("sql");

config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  axios: path.resolve(__dirname, "node_modules/axios/dist/browser/axios.cjs"),
};

module.exports = withNativeWind(config, { input: "./global.css" });
