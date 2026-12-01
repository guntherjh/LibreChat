/** The Pendo web agent. The install snippet in `client/index.html` stubs `initialize` and
 * `identify` until the agent script loads; `clearSession` exists only once it has loaded. It is
 * absent entirely where the snippet never ran, such as in tests. */
type PendoValue = string | number | boolean | string[] | undefined;

interface PendoTransform {
  attr: 'search' | 'hash' | 'pathname' | 'hostname' | 'href' | 'protocol';
  action: 'AllowOnlyKeys' | 'ExcludeKeys' | 'AddTo' | 'Replace' | 'Clear' | 'ForceSecure';
  data?: (value: string, url: URL) => string | string[];
}

interface PendoOptions {
  visitor: { id: string } & Record<string, PendoValue>;
  account?: { id: string } & Record<string, PendoValue>;
  location?: { transforms: PendoTransform[] };
}

interface PendoAgent {
  initialize: (options: PendoOptions) => void;
  identify: (options: PendoOptions) => void;
  clearSession?: () => void;
}

// eslint-disable-next-line no-var -- the install snippet defines it as a property of `window`
declare var pendo: PendoAgent | undefined;
