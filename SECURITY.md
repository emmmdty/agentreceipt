# Security & Privacy Policy

AgentReceipt is designed to be **100% local-first and offline**:

- It invokes `ccusage` read-only with `--offline` and `DO_NOT_TRACK=1`.
- It never uploads logs or requires API keys. By default, it does not record raw prompt text, code snippets, project paths, session IDs, or usernames.
- `--include-projects` and `--include-quotes` are explicit local opt-in flags that include only sanitized project short names or up to 5 scrubbed short snippets in the local report.
- Cross-machine `collect` / `merge` bundles are strictly numbers-only and exclude raw conversations, prompts, paths, and usernames.
- Generated local HTML reports inline all fonts, styles, scripts, and JSON data with zero external network requests.

## Reporting a vulnerability

If you discover a security or privacy issue (such as HTML/script injection via `--input`, shell argument handling, or data leakage under privacy toggles), please open a private security advisory on GitHub or report it via [GitHub Issues](https://github.com/emmmdty/agentreceipt/issues) without including personal data.
