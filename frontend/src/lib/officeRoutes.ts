export function isOfficePresentation(pathname = window.location.pathname): boolean {
  return /^\/office(?:$|\/(?:panel|activities|sessions)(?:\/|$))/.test(pathname)
}
