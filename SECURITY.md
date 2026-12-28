# Security Policy

## Reporting

Do not publish credentials, access tokens, private conversation data, or exploitable vulnerabilities in public issues. Contact the repository owner privately.

## Operational rules

- Store API keys and access tokens as Cloudflare Worker secrets.
- Rotate any credential that is accidentally exposed.
- Keep the private API token out of URLs, logs, screenshots, and source control.
- Do not enable generated-code execution in the main Worker. Any future code execution must use an isolated sandbox with strict CPU, memory, filesystem, and network controls.
- Require explicit human approval before infrastructure mutations, publication, billing changes, or destructive operations.
