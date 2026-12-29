const getVariantInfo = () => {
  if (process.env.APP_VARIANT === "production") {
    return ["Podpocket", "com.vellapps.podhaven"];
  }

  if (process.env.APP_VARIANT === "preview") {
    return ["Podpocket (Preview)", "com.vellapps.podhaven.preview"];
  }

  return ["Podpocket (Development)", "com.vellapps.podhaven.dev"];
};

// The ids, slug and scheme keep the old name so existing installs upgrade in place.
const [appName, bundleId] = getVariantInfo();

export default {
  expo: {
    name: appName,
    slug: "pod-haven",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/images/icon.png",
    scheme: "pod-haven",
    userInterfaceStyle: "automatic",
    ios: {
      supportsTablet: true,
      icon: {
        light: "./assets/images/icon.png",
        dark: "./assets/images/icon-dark.png",
        tinted: "./assets/images/icon-tinted.png",
      },
      bundleIdentifier: bundleId,
      infoPlist: {
        UIBackgroundModes: ["audio"],
        ITSAppUsesNonExemptEncryption: false,
      },
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/images/adaptive-icon.png",
        backgroundColor: "#dfe8d6",
      },
      package: bundleId,
    },
    web: {
      bundler: "metro",
      output: "static",
      favicon: "./assets/images/favicon.png",
    },
    plugins: [
      "expo-router",
      [
        "expo-splash-screen",
        {
          image: "./assets/images/splash.png",
          imageWidth: 160,
          resizeMode: "contain",
          backgroundColor: "#f6f7f4",
          dark: { image: "./assets/images/splash-dark.png", backgroundColor: "#111311" },
        },
      ],
      "expo-font",
      "expo-image",
      "expo-web-browser",
      [
        "expo-widgets",
        {
          bundleIdentifier: `${bundleId}.widgets`,
          groupIdentifier: `group.${bundleId}`,
          widgets: [
            {
              name: "NowPlayingWidget",
              displayName: "Now Playing",
              description: "See what you're listening to",
              supportedFamilies: ["systemSmall", "systemMedium"],
            },
          ],
        },
      ],
    ],
    experiments: {
      typedRoutes: true,
    },
    extra: {
      eas: {
        projectId: "dc339c44-41d3-4ad9-9ab4-285e639bb99e",
      },
    },
    runtimeVersion: {
      policy: "appVersion",
    },
    updates: {
      url: "https://u.expo.dev/dc339c44-41d3-4ad9-9ab4-285e639bb99e",
    },
  },
};
