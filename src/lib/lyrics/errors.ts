import type { ProviderName } from "../types";

export class ProviderError extends Error {
  provider: ProviderName | string;

  constructor(provider: ProviderName | string, message: string) {
    super(message);
    this.name = "ProviderError";
    this.provider = provider;
  }
}

export type ProviderErrorInfo = {
  provider: string;
  message: string;
};

export function toProviderErrorInfo(
  provider: string,
  error: unknown,
): ProviderErrorInfo {
  if (error instanceof ProviderError) {
    return { provider: error.provider, message: error.message };
  }
  if (error instanceof Error && error.message) {
    return { provider, message: error.message };
  }
  return { provider, message: "Unknown provider error" };
}
