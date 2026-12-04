type PendoValue = string | number | boolean | null | undefined;

/** Only the attribute and action pairs the agent accepts; any other pair throws in `initialize`. */
type PendoTransform =
  | {
      attr: 'search';
      action: 'ExcludeKeys' | 'AllowOnlyKeys';
      data: string[] | ((search: string, url?: { pathname?: string }) => string[]);
    }
  | { attr: 'hash'; action: 'Clear' };

interface PendoOptions {
  visitor: { id: string } & Record<string, PendoValue>;
  account?: { id: string } & Record<string, PendoValue>;
  location?: { transforms: PendoTransform[] };
}

/** The agent loaded by the snippet in `index.html`; absent when the script is blocked. */
interface PendoAgent {
  initialize: (options: PendoOptions) => void;
  identify: (options: PendoOptions) => void;
  /** Not stubbed by the snippet, so it exists only once the agent has loaded. */
  clearSession?: () => void;
}

// eslint-disable-next-line no-var
declare var pendo: PendoAgent | undefined;
