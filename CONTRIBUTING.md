# Contributing

Thank you for your interest in Daraz Expense Tracker. Bug reports, fixes and improvements are welcome.

## Reporting a problem

Use the [issue forms](https://github.com/sandipshiwakoti/daraz-expense-tracker/issues/new/choose). Please **don't include personal information**: no order numbers, names, addresses, phone numbers or unedited screenshots of your orders. Issues are public.

Security issues should be reported privately: see [SECURITY.md](SECURITY.md).

## Development setup

Requirements: Node.js 20 or later.

```sh
npm install
npm run dev           # Chrome, with hot reload
npm run dev:firefox   # Firefox
```

Before opening a pull request:

```sh
npm run compile       # type-check
npm test              # all tests, including the security and release checks
npm run build && npm run build:firefox
```

CI runs the same checks on every pull request.

## Ground rules

These keep the extension trustworthy, and the tests enforce most of them:

- **Read-only.** The extension never submits forms or changes anything on Daraz.
- **Nothing leaves the device.** No network calls except the allowed Daraz order pages, through `lib/daraz/guard.ts`. No analytics, tracking or remote code.
- **Smallest permissions.** Don't add permissions or host access without discussing it in an issue first.
- **No personal data in the repository.** Test fixtures must be synthetic. Real saved pages go in `tests/fixtures/private/` (git-ignored and excluded from the sources zip).

If a change needs to relax one of these, explain why in the pull request.

## Daraz page changes

Daraz updates its pages from time to time. If orders stop being read correctly, the fix is usually in `lib/daraz/parser.ts` (rendered pages) or `lib/daraz/net.ts` (the data Daraz's page loads). Add a test with a **synthetic** page or payload that reproduces the problem; see "Testing the parser against real orders" in the README for how to check against your own pages locally without committing them.

## Style

- TypeScript, React function components, CSS with the tokens in `assets/tokens.css`.
- Comments explain why, not what.
- User-facing text: plain, professional English.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
