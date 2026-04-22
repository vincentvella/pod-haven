import { NativeModule, requireNativeModule } from "expo";

declare class GroupStorageModule extends NativeModule {
  downloadToGroup(url: string, filename: string): Promise<string>;
  groupPath(filename: string): Promise<string | null>;
}

export default requireNativeModule<GroupStorageModule>("GroupStorage");
