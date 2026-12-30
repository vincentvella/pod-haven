const getVariantInfo = () => {
  if (process.env.APP_VARIANT === "production") {
    return ["Podpocket", "com.vellapps.podpocket"];
  }

  if (process.env.APP_VARIANT === "preview") {
    return ["Podpocket (Preview)", "com.vellapps.podpocket.preview"];
  }

  return ["Podpocket (Development)", "com.vellapps.podpocket.dev"];
};

// The slug keeps the old name because the EAS project (projectId below) is registered under it.
const [appName, bundleId] = getVariantInfo();

// What the app sends off the device. Keep it the same as the App Privacy answers in store/app-store.md.
const collected = (type, linked, ...more) => ({
  NSPrivacyCollectedDataType: `NSPrivacyCollectedDataType${type}`,
  NSPrivacyCollectedDataTypeLinked: linked,
  NSPrivacyCollectedDataTypeTracking: false,
  NSPrivacyCollectedDataTypePurposes: ["AppFunctionality", ...more].map((p) => `NSPrivacyCollectedDataTypePurpose${p}`),
});

export default {
  expo: {
    name: appName,
    slug: "pod-haven",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/images/icon.png",
    scheme: "podpocket",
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
      privacyManifests: {
        NSPrivacyTracking: false,
        NSPrivacyCollectedDataTypes: [
          collected("EmailAddress", true),
          collected("UserID", true),
          collected("ProductInteraction", true, "Analytics"),
          collected("OtherUserContent", true),
          // expo-updates sends a random installation id, and the error when an update doesn't start;
          // services/analytics sends a random id of its own, and errors in the app's code
          collected("DeviceID", false, "Analytics"),
          collected("CrashData", false, "Analytics"),
        ],
      },
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/images/adaptive-icon.png",
        backgroundColor: "#1f4230",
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
      // Sends PostHog the source maps that make error reports readable. Fails the build without `bunx hog auth login`.
      ...(process.env.POSTHOG_UPLOAD === "1" ? ["posthog-react-native/expo"] : []),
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
