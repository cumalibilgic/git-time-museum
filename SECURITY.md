# Security

## Reporting a problem

Please use **Security > Report a vulnerability** on the GitHub page of this
project instead of a public issue. Describe the version, the steps and the
effect. Only the latest version receives fixes.

## What is protected

Git Time Museum reads repositories that may contain anything, on a computer
whose browser visits other websites. These are the threats it was built for.

| Threat | Protection |
| --- | --- |
| Another device calls the server | It listens on `127.0.0.1` only. There is no option to change this. |
| A website calls the server through your browser | Requests need a loopback `Host` (against DNS rebinding) and a matching `Origin`. No CORS headers are sent. |
| Reading folders you did not choose | Nothing is readable by default. Only `--repo` and `--allow` grant access. Symbolic links and `..` are resolved before the check, including the `.git` directory and object alternates. |
| A repository that runs programs | Git starts without a shell and with an argument list. Hooks, file system monitors, external diffs, text conversion, pagers, signature programs and every transport are switched off. Inherited `GIT_*` variables are removed. |
| Requests to unexpected hosts | Only addresses of `github.com` repositories are accepted, and only `api.github.com` is contacted. Redirects to other hosts are refused. |
| A leaking token | `GITHUB_TOKEN` stays in the server process, is sent to `api.github.com` only and is never logged or sent to the browser. |
| Hostile names in commits and paths | They are drawn as text, never as HTML. A content security policy blocks foreign scripts, images and connections. |

The application only reads. It never changes a repository, fetches, or checks
out files.

## Limits of this protection

- Every program that runs under your user account can call the server while it
  is running, because there is no login. Such a program can usually read the
  same folders anyway.
- The branch names, paths, commit subjects, author names and dates of an opened
  repository are sent to your browser. File contents and e-mail addresses are not.
- Pictures and videos show repository names, file names and commit messages.
  Switch on **Hide all names** in the Share dialog before you publish them.
- `git` itself reads the repository. Keep it up to date.
- `npm run dev` starts the Vite development server. Use `npm start` for daily use.

## GitHub token

Public repositories work without a token. For a higher request limit create a
fine-grained token with read access to public repositories and no other
permission. A token that can read private repositories makes them available to
the museum on this computer.
