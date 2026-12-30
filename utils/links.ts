import * as WebBrowser from "expo-web-browser";

const open = (url: string) => () => {
  WebBrowser.openBrowserAsync(url).catch(() => {});
};

export const openPrivacyPolicy = open("https://vellapps.com/privacy/apps/podpocket");
export const openSupport = open("https://vellapps.com/support/podpocket");
