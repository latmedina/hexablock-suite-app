/**
 * Expected failure of a use case. `code` is an i18n key the UI can translate
 * (e.g. 'game.unknown', 'session.notFound', 'history.unsupported').
 * Aspects (logging, retry) can tell these apart from unexpected errors.
 */
export class ApplicationError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'ApplicationError';
  }
}
