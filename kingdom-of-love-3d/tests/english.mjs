// Imported before anything of the game: the rules put their sentences together in the language of the browser, and Node has one too, that of the computer.
const empty = { getItem: () => null, setItem() {}, removeItem() {} };
for (const [name, value] of Object.entries({ navigator: { language: 'en' }, localStorage: empty, sessionStorage: empty })) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
