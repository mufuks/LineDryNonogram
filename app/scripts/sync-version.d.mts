export interface SyncVersionsOptions {
  checkOnly?: boolean;
  silent?: boolean;
  appRoot?: string;
  repoRoot?: string;
}

export interface SyncVersionsResult {
  version: string;
  versionCode: number;
  updated: string[];
  drifted: string[];
}

export function computeVersionCode(version: string): number;
export function syncVersions(options?: SyncVersionsOptions): SyncVersionsResult;
