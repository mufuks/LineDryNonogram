export interface IosInfoPlistOptions {
  appName?: string;
  admobAppId?: string;
}

export interface IosSigningOptions {
  teamId: string;
  profileUuid?: string;
  profileName?: string;
}

export interface IosPbxprojOptions {
  marketingVersion: string;
  buildNumber: number;
  signing?: IosSigningOptions;
}

export interface ConfigureIosProjectOptions {
  iosDir?: string;
  packageJsonPath?: string;
  privacyTemplatePath?: string;
  appName?: string;
  admobAppId?: string;
  signing?: IosSigningOptions;
}

export interface ConfigureIosProjectResult {
  marketingVersion: string;
  buildNumber: number;
  infoPlistPath: string;
  pbxprojPath: string;
  privacyDestPath: string;
}

export const GOOGLE_TEST_IOS_APP_ID: string;
export const GOOGLE_SKADNETWORK_IDS: string[];

export function computeIosBuildNumber(version: string): number;
export function patchInfoPlist(plistXml: string, options?: IosInfoPlistOptions): string;
export function patchPbxproj(pbxproj: string, options: IosPbxprojOptions): string;
export function configureIosProject(
  options?: ConfigureIosProjectOptions,
): ConfigureIosProjectResult;
