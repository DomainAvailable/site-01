# Shared files

Private files that open only with a signed link. They live in the `stabylfiles` storage account, apart from the website.

## How it works

- Each recipient gets a private container with a random name, a copy of the files, and one read-only link per file.
- The end date sits in a stored access policy on the container, not in the link. Extending it keeps the same link working. Removing it ends every link of that recipient and no one else's.
- Azure records each time a link is opened, for 90 days.

A link is a key: anyone it is forwarded to can open the file until it ends or is revoked. Never put a link or a recipient's name in this repository, a pull request or an issue.

## Commands

Run from the repository root in PowerShell 7, signed in to Azure (`az login`). The script reads the account key when it runs and stores nothing.

```
./scripts/shared-files.ps1 new -Recipient "Name" -File "C:\path\one.pdf","C:\path\two.pdf"
./scripts/shared-files.ps1 list
./scripts/shared-files.ps1 links -Recipient "Name"
./scripts/shared-files.ps1 opened
./scripts/shared-files.ps1 extend -Recipient "Name" -Days 30
./scripts/shared-files.ps1 update -File "C:\path\one.pdf"
./scripts/shared-files.ps1 revoke -Recipient "Name"
```

- `new` lasts 60 days unless `-Days` says otherwise.
- `update` replaces the file with the same name for every recipient who has it. Links stay the same. Keep the file name the same between versions.
- `revoke` can take up to 30 seconds to act. The files stay in place, and `extend` turns the same links back on.
- `opened` counts requests, and a PDF viewer can make several for one reading. Entries can take some minutes to arrive.

Share PDFs. The script refuses Office files, which can carry speaker notes, comments and edit history.

## If the account key leaks

Rotate it: `az storage account keys renew --subscription <id> -g rg-web-stabyl-prod -n stabylfiles --key primary`, then the same with `secondary`. Every link stops working. Run `links` for each recipient and send the new ones.
