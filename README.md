# GLaDOS daily check-in

This Playwright workflow loads the real GLaDOS check-in page, waits for its own verification flow, clicks the page button once, and confirms that the page reports “Done for today”. It does not construct or reuse a check-in proof.

## Local runs through a proxy

If Chrome uses FlClash and Playwright times out opening GLaDOS, set `GLADOS_PROXY_SERVER` to the local HTTP proxy before running the script. These PowerShell commands install the dependencies and run the script through FlClash on port 7890.

```powershell
npm ci
npx playwright install chromium --only-shell
$env:GLADOS_PROXY_SERVER = 'http://127.0.0.1:7890'
npm run checkin
```

Set `GLADOS_COOKIES` in the local environment with the same format described below, or set `GLADOS_COOKIE` for one account. The address `127.0.0.1:7890` reaches FlClash only when the script runs on the same computer. A GitHub hosted runner uses its own network.

## Add to GitHub

1. Commit `checkin.mjs`, `package.json`, `package-lock.json`, `.gitignore`, `README.md`, and `.github/workflows/checkin.yml` to the default branch of a GitHub repository. Preserve the workflow path. Git ignores the local `node_modules/` folder.
2. In the repository, go to **Settings → Secrets and variables → Actions → New repository secret**. Name the secret `GLADOS_COOKIES` and paste one full GLaDOS request Cookie per line. Use a fresh session if the previous Cookie appeared in a chat or tool transcript.
3. Open **Actions → GLaDOS daily check-in → Run workflow**. In the job log, `Check-in completed.` means the script submitted and confirmed a check-in for that account. `Already checked in today.` means the page showed an existing check-in.

This example uses placeholder values.

```text
gld:accts=ACCOUNT_1; gld:accts.sig=SIGNATURE_1; gld:sess=SESSION_1; gld:sess.sig=SESSION_SIGNATURE_1
gld:accts=ACCOUNT_2; gld:accts.sig=SIGNATURE_2; gld:sess=SESSION_2; gld:sess.sig=SESSION_SIGNATURE_2
```

Keep the semicolons within each account's Cookie. The script signs in to each account in a separate browser session, in the order of the lines. The log reports the account number and result. If one account fails, the script continues with the other accounts and marks the run as failed at the end.

Existing single account setups can keep using `GLADOS_COOKIE`. When `GLADOS_COOKIES` has at least one nonblank line, the script uses that list.

Each run installs the packages from `package-lock.json` with `npm ci`, then installs the Playwright Chromium headless shell and the required Linux libraries. The workflow is scheduled for 16:10 UTC daily, which is 00:10 in China Standard Time.

## Verification and limits

The observed page requests a short-lived check-in challenge, loads Cloudflare Turnstile, and then posts a `proof` value. The script lets the page handle that flow. If the GitHub runner cannot complete the site’s verification, the workflow fails without retrying the check-in request.

The site may treat hosted runners as automated traffic. Its points data includes a `system:bot_penalty` transaction type, so a successful browser action is not a guarantee that the account will avoid a penalty. Check the first manual workflow run before relying on the daily schedule.

The original single account version completed a live check-in on Windows through FlClash. Run the updated workflow from the GitHub Actions tab to verify the configured accounts from the hosted runner.
