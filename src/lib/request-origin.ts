export function isTrustedRequestOrigin(
  requestOrigin: string | null,
  baseURL: string | undefined,
) {
  if (!requestOrigin || !baseURL) {
    return false;
  }

  try {
    const parsedRequestOrigin = new URL(requestOrigin);
    const parsedBaseURL = new URL(baseURL);
    return (
      parsedRequestOrigin.origin === requestOrigin &&
      parsedRequestOrigin.origin === parsedBaseURL.origin
    );
  } catch {
    return false;
  }
}
